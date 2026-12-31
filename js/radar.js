(function (root) {
  'use strict';

  var MIN_ZOOM = 4;
  var MAX_ZOOM = 10;
  var MAX_RADAR_ZOOM = 7;
  var TILE_SIZE = 256;
  var MAX_BASE_TILES = 64;
  var MAX_RADAR_TILES = 240;
  var ALLOWED_RADAR_HOSTS = ['tilecache.rainviewer.com'];
  var RADAR_PATH_RE = /^\/v2\/radar\/[A-Za-z0-9_\/-]+$/;

  var state = {
    city: null,
    viewLat: 0,
    viewLon: 0,
    isDark: true,
    zoom: 6,
    frames: [],
    pastCount: 0,
    host: 'https://tilecache.rainviewer.com',
    frameIdx: 0,
    playing: false,
    playTimer: 0,
    fetchAbort: null,
    isOpen: false,
    bound: false,
    rafId: 0,
    radarLastFrameKey: '',
    radarLastLoaded: 0,
    radarLastTotal: 0,
    radarErrorCount: 0,
    radarHadTileError: false
  };

  var baseTileCache = new Map();
  var radarTileCache = new Map();
  var pointers = new Map();
  var dragState = {
    active: false,
    startX: 0,
    startY: 0,
    startTileX: 0,
    startTileY: 0,
    pinchDist: 0,
    pinchZoomed: false,
    wheelLockUntil: 0
  };

  function sanitizeRadarHost(rawHost) {
    if (typeof rawHost !== 'string' || !rawHost.trim()) return 'https://tilecache.rainviewer.com';
    try {
      var u = new URL(rawHost.trim());
      if (u.protocol === 'https:' && ALLOWED_RADAR_HOSTS.indexOf(u.hostname) !== -1) {
        return u.origin;
      }
    } catch (e) {
      // ignore invalid URL
    }
    return 'https://tilecache.rainviewer.com';
  }

  function $(id) {
    return document.getElementById(id);
  }

  function latLonToTile(lat, lon, zoom) {
    var z = Math.max(0, Math.min(18, Math.round(Number(zoom) || 6)));
    var n = Math.pow(2, z);
    var safeLat = Math.max(-85.0511, Math.min(85.0511, Number(lat) || 0));
    var safeLon = Number(lon) || 0;
    var latRad = (safeLat * Math.PI) / 180;
    var x = ((safeLon + 180) / 360) * n;
    var y = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
    return { x: x, y: y, z: z };
  }

  function tileToLatLon(x, y, z) {
    var zoom = Math.max(0, Math.min(18, Math.round(Number(z) || 6)));
    var nTiles = Math.pow(2, zoom);
    var lon = (Number(x) / nTiles) * 360 - 180;
    var n = Math.PI - (2 * Math.PI * Number(y)) / nTiles;
    var lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
    return { lat: lat, lon: lon };
  }

  function formatFrameTime(unixSec, utcOffsetSec, isForecast) {
    if (typeof unixSec !== 'number' || !Number.isFinite(unixSec)) return '—';
    var offset = (typeof utcOffsetSec === 'number' && Number.isFinite(utcOffsetSec))
      ? utcOffsetSec * 1000
      : (-new Date().getTimezoneOffset() * 60000);
    var d = new Date(unixSec * 1000 + offset);
    var hh = String(d.getUTCHours()).padStart(2, '0');
    var mm = String(d.getUTCMinutes()).padStart(2, '0');
    return hh + ':' + mm + (isForecast ? ' (прогноз)' : '');
  }

  function setStatus(text) {
    var el = $('radar-status');
    if (el) el.textContent = text || '';
  }

  function syncControls() {
    var zoomIn = $('radar-zoom-in');
    var zoomOut = $('radar-zoom-out');
    var playBtn = $('radar-play-btn');
    var slider = $('radar-slider');
    var timeLbl = $('radar-time-label');

    if (zoomIn) zoomIn.disabled = state.zoom >= MAX_ZOOM;
    if (zoomOut) zoomOut.disabled = state.zoom <= MIN_ZOOM;

    var hasFrames = state.frames.length > 0;
    if (playBtn) {
      playBtn.disabled = !hasFrames;
      playBtn.textContent = state.playing ? 'Пауза' : 'Старт';
    }
    if (slider) {
      slider.disabled = !hasFrames;
      slider.min = '0';
      slider.max = String(Math.max(0, state.frames.length - 1));
      slider.value = String(Math.max(0, Math.min(Math.max(0, state.frames.length - 1), state.frameIdx)));
    }
    if (timeLbl) {
      if (!hasFrames) {
        timeLbl.textContent = '—';
      } else {
        var f = state.frames[state.frameIdx];
        var isFcst = state.frameIdx >= state.pastCount;
        var offset = state.city && typeof state.city.utcOffsetSec === 'number' ? state.city.utcOffsetSec : null;
        timeLbl.textContent = f ? formatFrameTime(f.time, offset, isFcst) : '—';
      }
    }
  }

  function loadTile(url, isRadar, preloadOnly) {
    var cache = isRadar ? radarTileCache : baseTileCache;
    var maxLimit = isRadar ? MAX_RADAR_TILES : MAX_BASE_TILES;
    var existing = cache.get(url);
    if (existing) {
      if (existing.error && (Date.now() - (existing.errorAt || 0) > 30000)) {
        cache.delete(url);
      } else {
        cache.delete(url);
        cache.set(url, existing);
        if (!preloadOnly && !existing.loaded && !existing.error) {
          existing.needsDraw = true;
        }
        return existing;
      }
    }

    if (cache.size >= maxLimit) {
      var oldestKey = cache.keys().next().value;
      if (oldestKey !== undefined) cache.delete(oldestKey);
    }

    var img = new Image();
    img.referrerPolicy = 'no-referrer';
    var entry = { img: img, loaded: false, error: false, errorAt: 0, needsDraw: !preloadOnly };
    img.addEventListener('load', function () {
      entry.loaded = true;
      if (entry.needsDraw) {
        entry.needsDraw = false;
        scheduleDraw();
      }
    });
    img.addEventListener('error', function () {
      entry.error = true;
      entry.errorAt = Date.now();
      if (isRadar && entry.needsDraw) {
        entry.needsDraw = false;
        state.radarErrorCount++;
        if (state.isOpen && state.frames.length && state.radarLastLoaded === 0 && state.radarErrorCount >= Math.max(1, state.radarLastTotal)) {
          state.radarHadTileError = true;
          setStatus('Слой осадков временно недоступен. Показана базовая карта.');
        }
      }
    });
    img.src = url;
    cache.set(url, entry);
    return entry;
  }

  function draw() {
    state.rafId = 0;
    if (!state.isOpen || !state.city) return;
    var canvas = $('radar-canvas');
    if (!canvas) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.floor(rect.width) || 512;
    var h = Math.floor(rect.height) || 360;
    if (w < 40 || h < 40) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Base surface
    ctx.fillStyle = state.isDark ? '#0f172a' : '#e2e8f0';
    ctx.fillRect(0, 0, w, h);

    var viewLat = typeof state.viewLat === 'number' && Number.isFinite(state.viewLat) ? state.viewLat : state.city.lat;
    var viewLon = typeof state.viewLon === 'number' && Number.isFinite(state.viewLon) ? state.viewLon : state.city.lon;
    var tileCoord = latLonToTile(viewLat, viewLon, state.zoom);
    var centerX = Math.floor(tileCoord.x);
    var centerY = Math.floor(tileCoord.y);
    var offsetX = (tileCoord.x - centerX) * TILE_SIZE;
    var offsetY = (tileCoord.y - centerY) * TILE_SIZE;
    var maxTiles = Math.pow(2, state.zoom);

    var minOx = Math.floor((offsetX - w / 2) / TILE_SIZE);
    var maxOx = Math.floor((offsetX + w / 2) / TILE_SIZE);
    var minOy = Math.floor((offsetY - h / 2) / TILE_SIZE);
    var maxOy = Math.floor((offsetY + h / 2) / TILE_SIZE);

    // Subtle grid fallback in case base tiles are still loading or offline
    ctx.strokeStyle = state.isDark ? 'rgba(148, 163, 184, 0.10)' : 'rgba(15, 23, 42, 0.08)';
    ctx.lineWidth = 1;
    for (var gx = minOx; gx <= maxOx + 1; gx++) {
      var lx = Math.round(w / 2 - offsetX + gx * TILE_SIZE);
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, h);
      ctx.stroke();
    }
    for (var gy = minOy; gy <= maxOy + 1; gy++) {
      var ly = Math.round(h / 2 - offsetY + gy * TILE_SIZE);
      ctx.beginPath();
      ctx.moveTo(0, ly);
      ctx.lineTo(w, ly);
      ctx.stroke();
    }

    // Dynamic OSM base map tiles covering the viewport
    var drawnTileRects = [];
    for (var ox = minOx; ox <= maxOx; ox++) {
      for (var oy = minOy; oy <= maxOy; oy++) {
        var ty = centerY + oy;
        if (ty < 0 || ty >= maxTiles) continue;
        var tx = ((centerX + ox) % maxTiles + maxTiles) % maxTiles;
        var px = Math.round(w / 2 - offsetX + ox * TILE_SIZE);
        var py = Math.round(h / 2 - offsetY + oy * TILE_SIZE);
        if (px + TILE_SIZE < 0 || py + TILE_SIZE < 0 || px > w || py > h) continue;

        var osmUrl = 'https://tile.openstreetmap.org/' + state.zoom + '/' + tx + '/' + ty + '.png';
        var osmEntry = loadTile(osmUrl, false, false);
        if (osmEntry.loaded && !osmEntry.error) {
          ctx.drawImage(osmEntry.img, px, py, TILE_SIZE, TILE_SIZE);
        }
        drawnTileRects.push({ tx: tx, ty: ty, px: px, py: py });
      }
    }

    if (state.isDark) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
      ctx.fillRect(0, 0, w, h);
    }

    // RainViewer radar layer (RainViewer caps native tiles at MAX_RADAR_ZOOM)
    var frame = state.frames[state.frameIdx];
    if (frame && frame.path && RADAR_PATH_RE.test(frame.path)) {
      var rz = Math.min(state.zoom, MAX_RADAR_ZOOM);
      var frameKey = frame.path + '@' + rz;
      if (state.radarLastFrameKey !== frameKey) {
        state.radarLastFrameKey = frameKey;
        state.radarErrorCount = 0;
      }
      var rvLoaded = 0;
      var rvFailed = 0;
      var rvTotal = drawnTileRects.length;
      var seenRvUrls = Object.create(null);
      var rvUniqueTotal = 0;
      ctx.save();
      ctx.globalAlpha = 0.80;
      if (state.zoom <= MAX_RADAR_ZOOM) {
        for (var i = 0; i < drawnTileRects.length; i++) {
          var tr = drawnTileRects[i];
          var rvUrl = state.host + frame.path + '/' + TILE_SIZE + '/' + state.zoom + '/' + tr.tx + '/' + tr.ty + '/2/1_1.png';
          if (!seenRvUrls[rvUrl]) {
            seenRvUrls[rvUrl] = true;
            rvUniqueTotal++;
          }
          var rvEntry = loadTile(rvUrl, true, false);
          if (rvEntry.loaded && !rvEntry.error) {
            rvLoaded++;
            ctx.drawImage(rvEntry.img, tr.px, tr.py, TILE_SIZE, TILE_SIZE);
          } else if (rvEntry.error) {
            rvFailed++;
          }
        }
      } else {
        var scale = Math.pow(2, state.zoom - rz);
        var sw = TILE_SIZE / scale;
        for (var i = 0; i < drawnTileRects.length; i++) {
          var tr = drawnTileRects[i];
          var ptx = Math.floor(tr.tx / scale);
          var pty = Math.floor(tr.ty / scale);
          var sx = (tr.tx % scale) * sw;
          var sy = (tr.ty % scale) * sw;
          var rvUrl = state.host + frame.path + '/' + TILE_SIZE + '/' + rz + '/' + ptx + '/' + pty + '/2/1_1.png';
          if (!seenRvUrls[rvUrl]) {
            seenRvUrls[rvUrl] = true;
            rvUniqueTotal++;
          }
          var rvEntry = loadTile(rvUrl, true, false);
          if (rvEntry.loaded && !rvEntry.error) {
            rvLoaded++;
            ctx.drawImage(rvEntry.img, sx, sy, sw, sw, tr.px, tr.py, TILE_SIZE, TILE_SIZE);
          } else if (rvEntry.error) {
            rvFailed++;
          }
        }
      }
      ctx.restore();

      state.radarLastLoaded = rvLoaded;
      state.radarLastTotal = rvUniqueTotal;
      if (rvLoaded > 0) {
        state.radarErrorCount = 0;
        if (state.radarHadTileError) {
          state.radarHadTileError = false;
          setStatus('Радар осадков RainViewer · ' + state.frames.length + ' кадров');
        }
      } else if ((rvTotal > 0 && rvFailed >= rvTotal) || (rvFailed > 0 && rvLoaded === 0)) {
        state.radarHadTileError = true;
        setStatus('Слой осадков временно недоступен. Показана базовая карта.');
      }
    }

    // Preload next radar frame tiles for smooth animation (deduplicated parent tiles on z > MAX_RADAR_ZOOM)
    if (state.frames.length > 1) {
      var nextFrame = state.frames[(state.frameIdx + 1) % state.frames.length];
      if (nextFrame && typeof nextFrame.path === 'string' && RADAR_PATH_RE.test(nextFrame.path)) {
        var nextRz = Math.min(state.zoom, MAX_RADAR_ZOOM);
        var nextScale = Math.pow(2, state.zoom - nextRz);
        var preloadedUrls = Object.create(null);
        for (var p = 0; p < drawnTileRects.length; p++) {
          var ptr = drawnTileRects[p];
          var nextTx = nextScale > 1 ? Math.floor(ptr.tx / nextScale) : ptr.tx;
          var nextTy = nextScale > 1 ? Math.floor(ptr.ty / nextScale) : ptr.ty;
          var nextRvUrl = state.host + nextFrame.path + '/' + TILE_SIZE + '/' + nextRz + '/' + nextTx + '/' + nextTy + '/2/1_1.png';
          if (!preloadedUrls[nextRvUrl]) {
            preloadedUrls[nextRvUrl] = true;
            loadTile(nextRvUrl, true, true);
          }
        }
      }
    }

    // Anchored city pin projected relative to viewport center
    var cityTile = latLonToTile(state.city.lat, state.city.lon, state.zoom);
    var dxTiles = cityTile.x - tileCoord.x;
    if (dxTiles > maxTiles / 2) dxTiles -= maxTiles;
    if (dxTiles < -maxTiles / 2) dxTiles += maxTiles;
    var pinX = w / 2 + dxTiles * TILE_SIZE;
    var pinY = h / 2 + (cityTile.y - tileCoord.y) * TILE_SIZE;

    if (pinX >= -80 && pinX <= w + 80 && pinY >= -80 && pinY <= h + 80) {
      ctx.beginPath();
      ctx.arc(pinX, pinY, 12, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(pinX, pinY, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#0ea5e9';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      var label = state.city.name || 'Выбранная точка';
      ctx.font = '700 11.5px system-ui, -apple-system, sans-serif';
      var tw = Math.min(w - 32, ctx.measureText(label).width);
      var pw = tw + 14;
      var ph = 20;
      var lxPill = Math.max(8, Math.min(w - pw - 8, pinX - pw / 2));
      var lyPill = Math.max(8, Math.min(h - ph - 26, pinY - 34));
      ctx.fillStyle = state.isDark ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(lxPill, lyPill, pw, ph, 999);
      } else {
        ctx.rect(lxPill, lyPill, pw, ph);
      }
      ctx.fill();
      ctx.strokeStyle = state.isDark ? 'rgba(56, 189, 248, 0.45)' : 'rgba(2, 132, 199, 0.45)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = state.isDark ? '#f1f5f9' : '#0f172a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, lxPill + pw / 2, lyPill + ph / 2, pw - 10);
    }

    // Attribution badge inside canvas
    var attr = '© OpenStreetMap · RainViewer (z' + state.zoom + ')';
    ctx.font = '600 10px system-ui, -apple-system, sans-serif';
    var aw = ctx.measureText(attr).width + 10;
    ctx.fillStyle = state.isDark ? 'rgba(2, 6, 23, 0.72)' : 'rgba(255, 255, 255, 0.78)';
    ctx.fillRect(w - aw - 6, h - 20, aw, 15);
    ctx.fillStyle = state.isDark ? '#cbd5e1' : '#334155';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.fillText(attr, w - 11, h - 12);
  }

  function scheduleDraw() {
    if (!state.isOpen) return;
    if (state.rafId) return;
    state.rafId = requestAnimationFrame(draw);
  }

  function resetView() {
    if (!state.city) return;
    state.viewLat = state.city.lat;
    state.viewLon = state.city.lon;
    state.zoom = 6;
    syncControls();
    scheduleDraw();
  }

  function stopPlayback() {
    if (state.playTimer) {
      clearInterval(state.playTimer);
      state.playTimer = 0;
    }
    state.playing = false;
  }

  function startPlayback() {
    stopPlayback();
    if (!state.frames.length || !state.isOpen) {
      syncControls();
      return;
    }
    state.playing = true;
    syncControls();
    state.playTimer = setInterval(function () {
      if (!state.isOpen || !state.frames.length) {
        stopPlayback();
        return;
      }
      state.frameIdx = (state.frameIdx + 1) % state.frames.length;
      syncControls();
      scheduleDraw();
    }, 650);
  }

  function bindCanvasInteractions() {
    var canvas = $('radar-canvas');
    if (!canvas) return;

    canvas.addEventListener('pointerdown', function (e) {
      if (!state.isOpen || !state.city) return;
      if (typeof canvas.setPointerCapture === 'function') {
        try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      }
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 1) {
        var st = latLonToTile(state.viewLat, state.viewLon, state.zoom);
        dragState.active = true;
        dragState.startX = e.clientX;
        dragState.startY = e.clientY;
        dragState.startTileX = st.x;
        dragState.startTileY = st.y;
        canvas.classList.add('is-dragging');
      } else if (pointers.size === 2) {
        dragState.active = false;
        canvas.classList.remove('is-dragging');
        var pts = Array.from(pointers.values());
        dragState.pinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        dragState.pinchZoomed = false;
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) {
        var pts = Array.from(pointers.values());
        var dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        if (dragState.pinchDist > 10 && !dragState.pinchZoomed) {
          var scale = dist / dragState.pinchDist;
          if (scale > 1.28 && state.zoom < MAX_ZOOM) {
            state.zoom++;
            dragState.pinchZoomed = true;
            dragState.pinchDist = dist;
            syncControls();
            scheduleDraw();
          } else if (scale < 0.78 && state.zoom > MIN_ZOOM) {
            state.zoom--;
            dragState.pinchZoomed = true;
            dragState.pinchDist = dist;
            syncControls();
            scheduleDraw();
          }
        }
      } else if (pointers.size === 1 && dragState.active) {
        var dx = e.clientX - dragState.startX;
        var dy = e.clientY - dragState.startY;
        var maxTiles = Math.pow(2, state.zoom);
        var nextTx = ((dragState.startTileX - dx / TILE_SIZE) % maxTiles + maxTiles) % maxTiles;
        var nextTy = Math.max(0.25, Math.min(maxTiles - 0.25, dragState.startTileY - dy / TILE_SIZE));
        var nextGeo = tileToLatLon(nextTx, nextTy, state.zoom);
        state.viewLat = Math.max(-85, Math.min(85, nextGeo.lat));
        state.viewLon = nextGeo.lon;
        scheduleDraw();
      }
    });

    function endPointer(e) {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) {
        dragState.pinchDist = 0;
        dragState.pinchZoomed = false;
      }
      if (pointers.size === 0) {
        dragState.active = false;
        canvas.classList.remove('is-dragging');
      } else if (pointers.size === 1) {
        dragState.active = false;
        canvas.classList.remove('is-dragging');
      }
    }

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('lostpointercapture', endPointer);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var now = Date.now();
      if (now < dragState.wheelLockUntil || e.deltaY === 0) return;
      if (e.deltaY < 0 && state.zoom < MAX_ZOOM) {
        state.zoom++;
        dragState.wheelLockUntil = now + 140;
        syncControls();
        scheduleDraw();
      } else if (e.deltaY > 0 && state.zoom > MIN_ZOOM) {
        state.zoom--;
        dragState.wheelLockUntil = now + 140;
        syncControls();
        scheduleDraw();
      }
    }, { passive: false });

    canvas.addEventListener('dblclick', function () {
      resetView();
    });
  }

  function bindControls() {
    if (state.bound) return;
    state.bound = true;

    var centerBtn = $('radar-center-btn');
    var zoomIn = $('radar-zoom-in');
    var zoomOut = $('radar-zoom-out');
    var playBtn = $('radar-play-btn');
    var slider = $('radar-slider');

    if (centerBtn) {
      centerBtn.addEventListener('click', function () {
        resetView();
      });
    }
    if (zoomIn) {
      zoomIn.addEventListener('click', function () {
        if (state.zoom < MAX_ZOOM) {
          state.zoom++;
          syncControls();
          scheduleDraw();
        }
      });
    }
    if (zoomOut) {
      zoomOut.addEventListener('click', function () {
        if (state.zoom > MIN_ZOOM) {
          state.zoom--;
          syncControls();
          scheduleDraw();
        }
      });
    }
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        if (!state.frames.length) return;
        if (state.playing) {
          stopPlayback();
          syncControls();
        } else {
          startPlayback();
        }
      });
    }
    if (slider) {
      slider.addEventListener('input', function () {
        stopPlayback();
        state.frameIdx = Math.max(0, Math.min(Math.max(0, state.frames.length - 1), Number(slider.value) || 0));
        syncControls();
        scheduleDraw();
      });
    }

    bindCanvasInteractions();
  }

  async function fetchRadarFrames() {
    if (state.fetchAbort) state.fetchAbort.abort();
    var controller = new AbortController();
    state.fetchAbort = controller;
    var timer = setTimeout(function () {
      controller.abort();
    }, 8000);

    setStatus('Загружаем кадры осадков RainViewer…');

    try {
      var res = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
        signal: controller.signal,
        credentials: 'omit'
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var data = await res.json();
      if (!state.isOpen) return;

      var past = (data && data.radar && Array.isArray(data.radar.past)) ? data.radar.past : [];
      var nowcast = (data && data.radar && Array.isArray(data.radar.nowcast)) ? data.radar.nowcast : [];
      var allFrames = past.concat(nowcast).filter(function (f) {
        return f && typeof f.path === 'string' && RADAR_PATH_RE.test(f.path) && typeof f.time === 'number';
      });

      state.host = sanitizeRadarHost(data && data.host);
      state.pastCount = past.length;
      state.frames = allFrames;
      state.frameIdx = past.length > 0 ? (past.length - 1) : 0;

      if (!allFrames.length) {
        setStatus('Нет активных кадров осадков. Показана базовая карта.');
        stopPlayback();
        syncControls();
        scheduleDraw();
        return;
      }

      setStatus('Радар осадков RainViewer · ' + allFrames.length + ' кадров');
      startPlayback();
      scheduleDraw();
    } catch (err) {
      if (err && err.name === 'AbortError' && !state.isOpen) return;
      state.frames = [];
      state.pastCount = 0;
      state.frameIdx = 0;
      stopPlayback();
      syncControls();
      setStatus('Радар осадков недоступен (офлайн или ошибка сети). Показана базовая карта.');
      scheduleDraw();
    } finally {
      clearTimeout(timer);
    }
  }

  function open(city, isDark) {
    if (!city || typeof city.lat !== 'number' || typeof city.lon !== 'number') return;
    bindControls();
    state.city = city;
    state.viewLat = city.lat;
    state.viewLon = city.lon;
    state.isDark = Boolean(isDark);
    state.zoom = 6;
    state.frames = [];
    state.pastCount = 0;
    state.frameIdx = 0;
    state.isOpen = true;
    state.radarLastFrameKey = '';
    state.radarLastLoaded = 0;
    state.radarLastTotal = 0;
    state.radarErrorCount = 0;
    state.radarHadTileError = false;
    stopPlayback();
    syncControls();
    scheduleDraw();
    fetchRadarFrames();
  }

  function close() {
    state.isOpen = false;
    stopPlayback();
    pointers.clear();
    dragState.active = false;
    var canvas = $('radar-canvas');
    if (canvas) canvas.classList.remove('is-dragging');
    if (state.fetchAbort) {
      state.fetchAbort.abort();
      state.fetchAbort = null;
    }
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
  }

  function setTheme(isDark) {
    state.isDark = Boolean(isDark);
    if (state.isOpen) scheduleDraw();
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Radar = {
    open: open,
    close: close,
    setTheme: setTheme,
    latLonToTile: latLonToTile,
    tileToLatLon: tileToLatLon
  };
})(window);
