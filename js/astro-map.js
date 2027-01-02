(function () {
  'use strict';

  window.SkyCast = window.SkyCast || {};

  var DEG = Math.PI / 180;
  var RAD = 180 / Math.PI;
  var TWO_PI = Math.PI * 2;
  var SVG_NS = 'http://www.w3.org/2000/svg';

  var DAY_TEX_URL = './assets/astro/earth-day.jpg';
  var NIGHT_TEX_URL = './assets/astro/earth-night.jpg';
  var MOON_TEX_URL = './assets/astro/moon.jpg';

  var ZOOM_MIN = 0.6;
  var ZOOM_MAX = 3.2;
  var SYS_ZOOM_MIN = 0.65;
  var SYS_ZOOM_MAX = 2.4;

  // Zero-allocation fallback color scalars for proceduralLandColor()
  var fbR = 0, fbG = 0, fbB = 0;

  var state = {
    domBuilt: false,
    isOpen: false,
    mode: 'globe',
    showGrid: true,
    isPlaying: false,
    timeOffsetMin: 0,
    baseNowMs: Date.now(),
    city: {
      lat: 55.7558,
      lon: 37.6173,
      cityName: 'Москва',
      utcOffsetSec: 10800
    },
    lastTrigger: null,
    savedThemeColor: null,

    // Globe camera
    viewLon: 37.6173,
    viewLat: 28,
    zoom: 1.0,
    velLon: 0,
    velLat: 0,
    targetLon: null,
    targetLat: null,

    // System camera
    sysYaw: 0.42,
    sysPitch: 0.56,
    sysZoom: 1.0,
    sysVelYaw: 0,
    sysVelPitch: 0,

    // Pointer / pinch state
    pointers: Object.create(null),
    isDragging: false,
    pinchStartDist: 0,
    pinchStartZoom: 1,
    lastPointerX: 0,
    lastPointerY: 0,
    lastDragTs: 0,
    lastFrameTs: 0,
    rafId: 0,
    resizeRafId: 0,
    settleTimer: 0,
    resizeObserver: null,
    width: 640,
    height: 480,
    dpr: 1,

    // Textures
    texturesLoading: false,
    dayTex: null,
    nightTex: null,
    moonTex: null,
    dayFailed: false,
    nightFailed: false,
    moonFailed: false,

    // Offscreen sphere renderer
    sphereCanvas: null,
    sphereCtx: null,
    sphereImgData: null,
    sphereSize: 0,

    // Offscreen mini Earth renderer for System mode
    miniCanvas: null,
    miniCtx: null,
    miniImgData: null,
    miniSize: 0,

    // Offscreen Moon renderer
    moonCanvas: null,
    moonCtx: null,
    moonImgData: null,
    moonSize: 0,
    moonCacheKey: '',

    // Offscreen Sun renderer & cache key
    sunCanvas: null,
    sunCtx: null,
    sunImgData: null,
    sunSize: 0,
    sunCacheKey: '',

    // Cached info bar strings to skip redundant DOM writes
    lastInfoTexts: {
      subsolar: '',
      time: '',
      moon: '',
      season: ''
    },

    // Deterministic stars
    stars: null
  };

  var els = {};

  function getMath() {
    return window.SkyCast && window.SkyCast.AstroMath;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function normalizeLon180(deg) {
    var r = ((deg + 180) % 360 + 360) % 360 - 180;
    return r === -180 ? 180 : r;
  }

  function prefersReducedMotion() {
    return Boolean(
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  function createSvgIcon(paths, size) {
    var s = size || 16;
    var svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('width', String(s));
    svg.setAttribute('height', String(s));
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2.1');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    for (var i = 0; i < paths.length; i++) {
      var spec = paths[i];
      var node = document.createElementNS(SVG_NS, spec.tag);
      var keys = Object.keys(spec.attrs);
      for (var k = 0; k < keys.length; k++) {
        node.setAttribute(keys[k], spec.attrs[keys[k]]);
      }
      svg.appendChild(node);
    }
    return svg;
  }

  function makeToolBtn(id, title, iconSpec) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = id;
    btn.className = 'astro-tool-btn';
    btn.setAttribute('aria-label', title);
    btn.title = title;
    if (iconSpec) {
      btn.appendChild(createSvgIcon(iconSpec, 15));
    }
    return btn;
  }

  function makeInfoItem(id, label) {
    var item = document.createElement('div');
    item.className = 'astro-info-item';
    var lbl = document.createElement('span');
    lbl.className = 'astro-info-label';
    lbl.textContent = label;
    var val = document.createElement('span');
    val.id = id;
    val.className = 'astro-info-value';
    val.textContent = '—';
    item.appendChild(lbl);
    item.appendChild(val);
    return item;
  }

  function buildModalDom() {
    if (state.domBuilt) return;
    state.domBuilt = true;

    var backdrop = document.createElement('div');
    backdrop.id = 'astro-modal';
    backdrop.className = 'astro-modal-backdrop hidden';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-labelledby', 'astro-modal-title');

    var card = document.createElement('div');
    card.className = 'astro-modal-card';

    // Header
    var header = document.createElement('div');
    header.className = 'astro-header';

    var titleGroup = document.createElement('div');
    titleGroup.className = 'astro-title-group';

    var title = document.createElement('h2');
    title.id = 'astro-modal-title';
    title.className = 'astro-title';
    title.textContent = 'Астрономическая карта';

    var modeTabs = document.createElement('div');
    modeTabs.className = 'astro-mode-tabs';
    modeTabs.setAttribute('role', 'tablist');
    modeTabs.setAttribute('aria-label', 'Режим астрономической карты');

    var globeBtn = document.createElement('button');
    globeBtn.type = 'button';
    globeBtn.id = 'astro-mode-globe';
    globeBtn.className = 'astro-mode-btn is-active';
    globeBtn.setAttribute('role', 'tab');
    globeBtn.setAttribute('aria-selected', 'true');
    globeBtn.textContent = 'Глобус';

    var sysBtn = document.createElement('button');
    sysBtn.type = 'button';
    sysBtn.id = 'astro-mode-system';
    sysBtn.className = 'astro-mode-btn';
    sysBtn.setAttribute('role', 'tab');
    sysBtn.setAttribute('aria-selected', 'false');
    sysBtn.textContent = 'Система';

    modeTabs.appendChild(globeBtn);
    modeTabs.appendChild(sysBtn);
    els.modeTabs = modeTabs;
    titleGroup.appendChild(title);
    titleGroup.appendChild(modeTabs);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.id = 'astro-modal-close';
    closeBtn.className = 'astro-close-btn';
    closeBtn.setAttribute('aria-label', 'Закрыть астрономическую карту');
    closeBtn.title = 'Закрыть (Esc)';
    closeBtn.appendChild(createSvgIcon([
      { tag: 'line', attrs: { x1: '18', y1: '6', x2: '6', y2: '18' } },
      { tag: 'line', attrs: { x1: '6', y1: '6', x2: '18', y2: '18' } }
    ], 18));

    header.appendChild(titleGroup);
    header.appendChild(closeBtn);

    // Stage
    var stage = document.createElement('div');
    stage.className = 'astro-stage';

    var canvas = document.createElement('canvas');
    canvas.id = 'astro-canvas';
    canvas.className = 'astro-canvas';
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'Интерактивная 3D-карта Земли, терминатора дня и ночи, Солнца и Луны');

    var texBadge = document.createElement('div');
    texBadge.id = 'astro-texture-badge';
    texBadge.className = 'astro-texture-badge hidden';
    texBadge.textContent = 'Загрузка карт Земли…';

    var toolbar = document.createElement('div');
    toolbar.className = 'astro-toolbar';

    var focusCityBtn = makeToolBtn(
      'astro-focus-city',
      'Навести на выбранный город',
      [
        { tag: 'path', attrs: { d: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z' } },
        { tag: 'circle', attrs: { cx: '12', cy: '10', r: '2.6' } }
      ]
    );
    var focusSunBtn = makeToolBtn(
      'astro-focus-sun',
      'Показать подсолнечную точку (день)',
      [
        { tag: 'circle', attrs: { cx: '12', cy: '12', r: '4' } },
        { tag: 'line', attrs: { x1: '12', y1: '2', x2: '12', y2: '5' } },
        { tag: 'line', attrs: { x1: '12', y1: '19', x2: '12', y2: '22' } },
        { tag: 'line', attrs: { x1: '2', y1: '12', x2: '5', y2: '12' } },
        { tag: 'line', attrs: { x1: '19', y1: '12', x2: '22', y2: '12' } }
      ]
    );
    var focusNightBtn = makeToolBtn(
      'astro-focus-night',
      'Показать ночную сторону (огни городов)',
      [
        { tag: 'path', attrs: { d: 'M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z' } }
      ]
    );
    var gridToggleBtn = makeToolBtn(
      'astro-grid-toggle',
      'Показать или скрыть сетку координат',
      [
        { tag: 'circle', attrs: { cx: '12', cy: '12', r: '9' } },
        { tag: 'line', attrs: { x1: '3', y1: '12', x2: '21', y2: '12' } },
        { tag: 'path', attrs: { d: 'M12 3a14 14 0 0 1 0 18' } },
        { tag: 'path', attrs: { d: 'M12 3a14 14 0 0 0 0 18' } }
      ]
    );
    gridToggleBtn.classList.add('is-active');
    gridToggleBtn.setAttribute('aria-pressed', 'true');

    var zoomInBtn = makeToolBtn(
      'astro-zoom-in',
      'Приблизить',
      [
        { tag: 'line', attrs: { x1: '12', y1: '5', x2: '12', y2: '19' } },
        { tag: 'line', attrs: { x1: '5', y1: '12', x2: '19', y2: '12' } }
      ]
    );
    var zoomOutBtn = makeToolBtn(
      'astro-zoom-out',
      'Отдалить',
      [
        { tag: 'line', attrs: { x1: '5', y1: '12', x2: '19', y2: '12' } }
      ]
    );

    toolbar.appendChild(focusCityBtn);
    toolbar.appendChild(focusSunBtn);
    toolbar.appendChild(focusNightBtn);
    toolbar.appendChild(gridToggleBtn);
    toolbar.appendChild(zoomInBtn);
    toolbar.appendChild(zoomOutBtn);

    var hintPill = document.createElement('div');
    hintPill.className = 'astro-hint-pill';
    hintPill.textContent = 'Перетаскивайте для вращения · Колёсико / щипок — зум';

    stage.appendChild(canvas);
    stage.appendChild(texBadge);
    stage.appendChild(toolbar);
    stage.appendChild(hintPill);

    // Bottom dock
    var dock = document.createElement('div');
    dock.className = 'astro-dock';

    var timeRow = document.createElement('div');
    timeRow.className = 'astro-time-row';

    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.id = 'astro-play-btn';
    playBtn.className = 'astro-play-btn';
    playBtn.setAttribute('aria-pressed', 'false');
    playBtn.setAttribute('aria-label', 'Запустить анимацию времени');
    playBtn.title = 'Пуск / Пауза';

    var sliderWrap = document.createElement('div');
    sliderWrap.className = 'astro-slider-wrap';

    var slider = document.createElement('input');
    slider.type = 'range';
    slider.id = 'astro-time-slider';
    slider.className = 'astro-time-slider';
    slider.min = '-1440';
    slider.max = '1440';
    slider.step = '15';
    slider.value = '0';
    slider.setAttribute('aria-label', 'Сдвиг времени от −24 до +24 часов');

    var ticks = document.createElement('div');
    ticks.className = 'astro-slider-ticks';
    ticks.setAttribute('aria-hidden', 'true');
    ['−24 ч', '−12 ч', 'Сейчас', '+12 ч', '+24 ч'].forEach(function (t) {
      var s = document.createElement('span');
      s.textContent = t;
      ticks.appendChild(s);
    });
    sliderWrap.appendChild(slider);
    sliderWrap.appendChild(ticks);

    var resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.id = 'astro-time-reset';
    resetBtn.className = 'astro-reset-btn';
    resetBtn.textContent = 'Сейчас';
    resetBtn.title = 'Вернуться к текущему времени';

    timeRow.appendChild(playBtn);
    timeRow.appendChild(sliderWrap);
    timeRow.appendChild(resetBtn);

    var infoGrid = document.createElement('div');
    infoGrid.className = 'astro-info-grid';
    infoGrid.appendChild(makeInfoItem('astro-info-subsolar', 'Полдень (Солнце в зените)'));
    infoGrid.appendChild(makeInfoItem('astro-info-time', 'Время (UTC / Город)'));
    infoGrid.appendChild(makeInfoItem('astro-info-moon', 'Луна'));
    infoGrid.appendChild(makeInfoItem('astro-info-season', 'Орбита и сезон'));

    dock.appendChild(timeRow);
    dock.appendChild(infoGrid);

    // Attribution footer
    var footer = document.createElement('div');
    footer.className = 'astro-footer';
    var footLeft = document.createElement('span');
    footLeft.className = 'astro-footer-text';
    footLeft.textContent = 'Текстуры: NASA Blue/Black Marble & LRO Moon (public domain)';
    var footRight = document.createElement('span');
    footRight.className = 'astro-footer-text';
    footRight.textContent = 'Ось Земли: 23.44°';
    footer.appendChild(footLeft);
    footer.appendChild(footRight);

    card.appendChild(header);
    card.appendChild(stage);
    card.appendChild(dock);
    card.appendChild(footer);
    backdrop.appendChild(card);
    document.body.appendChild(backdrop);

    els = {
      modal: backdrop,
      stage: stage,
      canvas: canvas,
      closeBtn: closeBtn,
      modeTabs: modeTabs,
      globeBtn: globeBtn,
      sysBtn: sysBtn,
      focusCityBtn: focusCityBtn,
      focusSunBtn: focusSunBtn,
      focusNightBtn: focusNightBtn,
      gridToggleBtn: gridToggleBtn,
      zoomInBtn: zoomInBtn,
      zoomOutBtn: zoomOutBtn,
      playBtn: playBtn,
      slider: slider,
      resetBtn: resetBtn,
      texBadge: texBadge,
      infoSubsolar: document.getElementById('astro-info-subsolar'),
      infoTime: document.getElementById('astro-info-time'),
      infoMoon: document.getElementById('astro-info-moon'),
      infoSeason: document.getElementById('astro-info-season')
    };

    syncPlayButton();
    bindEvents();
  }

  function syncPlayButton() {
    if (!els.playBtn) return;
    els.playBtn.replaceChildren();
    els.playBtn.classList.toggle('is-playing', state.isPlaying);
    els.playBtn.setAttribute('aria-pressed', state.isPlaying ? 'true' : 'false');
    els.playBtn.setAttribute('aria-label', state.isPlaying ? 'Пауза анимации времени' : 'Запустить анимацию времени');
    if (state.isPlaying) {
      els.playBtn.appendChild(createSvgIcon([
        { tag: 'rect', attrs: { x: '6', y: '5', width: '4', height: '14', rx: '1', fill: 'currentColor' } },
        { tag: 'rect', attrs: { x: '14', y: '5', width: '4', height: '14', rx: '1', fill: 'currentColor' } }
      ], 14));
    } else {
      els.playBtn.appendChild(createSvgIcon([
        { tag: 'polygon', attrs: { points: '7 4 19 12 7 20 7 4', fill: 'currentColor' } }
      ], 14));
    }
  }

  function syncModeButtons() {
    if (!els.globeBtn || !els.sysBtn) return;
    var isGlobe = state.mode === 'globe';
    els.globeBtn.classList.toggle('is-active', isGlobe);
    els.globeBtn.setAttribute('aria-selected', isGlobe ? 'true' : 'false');
    els.sysBtn.classList.toggle('is-active', !isGlobe);
    els.sysBtn.setAttribute('aria-selected', !isGlobe ? 'true' : 'false');

    els.focusCityBtn.classList.toggle('hidden', !isGlobe);
    els.focusSunBtn.classList.toggle('hidden', !isGlobe);
    els.focusNightBtn.classList.toggle('hidden', !isGlobe);
    els.gridToggleBtn.classList.toggle('hidden', !isGlobe);
  }

  function generateStars() {
    if (state.stars) return state.stars;
    var seed = 42197;
    function rand() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    var list = [];
    var tints = [
      'rgba(255,255,255,',
      'rgba(219,234,254,',
      'rgba(254,243,199,',
      'rgba(186,230,253,'
    ];
    for (var i = 0; i < 230; i++) {
      var bright = rand();
      list.push({
        x: rand(),
        y: rand(),
        r: bright > 0.92 ? 1.85 : (bright > 0.72 ? 1.25 : 0.75),
        a: 0.28 + rand() * 0.65,
        p: 0.3 + rand() * 0.7,
        tint: tints[Math.floor(rand() * tints.length)]
      });
    }
    state.stars = list;
    return list;
  }

  function readTexturePixels(img) {
    var w = img.naturalWidth || img.width || 1024;
    var h = img.naturalHeight || img.height || 512;
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    var ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    var data = ctx.getImageData(0, 0, w, h).data;
    return { width: w, height: h, data: data };
  }

  function ensureTexturesLoaded() {
    if (state.texturesLoading || (state.dayTex && state.nightTex && state.moonTex)) return;
    if (state.dayFailed && state.nightFailed && state.moonFailed) return;
    state.texturesLoading = true;
    var pending = 0;

    function updateBadge() {
      if (!els.texBadge) return;
      var ready = Boolean(state.dayTex || state.nightTex);
      if (pending > 0 && !ready) {
        els.texBadge.textContent = 'Загрузка карт Земли…';
        els.texBadge.classList.remove('hidden');
      } else if (state.dayFailed && state.nightFailed) {
        els.texBadge.textContent = 'Офлайн-режим: схематический глобус';
        els.texBadge.classList.remove('hidden');
      } else {
        els.texBadge.classList.add('hidden');
      }
    }

    function done() {
      pending--;
      if (pending <= 0) state.texturesLoading = false;
      updateBadge();
      if (state.isOpen) renderFrame(true);
    }

    if (!state.dayTex && !state.dayFailed) {
      pending++;
      var imgDay = new Image();
      imgDay.decoding = 'async';
      imgDay.onload = function () {
        try {
          state.dayTex = readTexturePixels(imgDay);
        } catch (e) {
          state.dayFailed = true;
        }
        done();
      };
      imgDay.onerror = function () {
        state.dayFailed = true;
        done();
      };
      imgDay.src = DAY_TEX_URL;
    }

    if (!state.nightTex && !state.nightFailed) {
      pending++;
      var imgNight = new Image();
      imgNight.decoding = 'async';
      imgNight.onload = function () {
        try {
          state.nightTex = readTexturePixels(imgNight);
        } catch (e) {
          state.nightFailed = true;
        }
        done();
      };
      imgNight.onerror = function () {
        state.nightFailed = true;
        done();
      };
      imgNight.src = NIGHT_TEX_URL;
    }

    if (!state.moonTex && !state.moonFailed) {
      pending++;
      var imgMoon = new Image();
      imgMoon.decoding = 'async';
      imgMoon.onload = function () {
        try {
          state.moonTex = readTexturePixels(imgMoon);
        } catch (e) {
          state.moonFailed = true;
        }
        done();
      };
      imgMoon.onerror = function () {
        state.moonFailed = true;
        done();
      };
      imgMoon.src = MOON_TEX_URL;
    }

    if (pending === 0) state.texturesLoading = false;
    updateBadge();
  }

  function resizeCanvas() {
    if (!els.stage || !els.canvas) return;
    var rect = els.stage.getBoundingClientRect();
    var w = Math.max(1, Math.round(rect.width));
    var h = Math.max(1, Math.round(rect.height));
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (w !== state.width || h !== state.height || dpr !== state.dpr ||
        els.canvas.width !== Math.round(w * dpr) || els.canvas.height !== Math.round(h * dpr)) {
      state.width = w;
      state.height = h;
      state.dpr = dpr;
      els.canvas.width = Math.round(w * dpr);
      els.canvas.height = Math.round(h * dpr);
    }
  }

  function currentSimUtcMs() {
    return state.baseNowMs + state.timeOffsetMin * 60000;
  }

  function formatCoord(val, pos, neg) {
    var abs = Math.abs(val);
    return abs.toFixed(1) + '° ' + (val >= 0 ? pos : neg);
  }

  function formatClock(ms, offsetSec) {
    var d = new Date(ms + offsetSec * 1000);
    var hh = String(d.getUTCHours()).padStart(2, '0');
    var mm = String(d.getUTCMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    var rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  function updateInfoBar(simMs, subsolar, sublunar, orbit) {
    if (!els.infoSubsolar) return;
    var subText = formatCoord(subsolar.latDeg, 'с.ш.', 'ю.ш.') + ' · ' + formatCoord(subsolar.lonDeg, 'в.д.', 'з.д.');
    if (subText !== state.lastInfoTexts.subsolar) {
      state.lastInfoTexts.subsolar = subText;
      els.infoSubsolar.textContent = subText;
    }
    var utcStr = formatClock(simMs, 0);
    var cityStr = formatClock(simMs, state.city.utcOffsetSec || 0);
    var offLabel = Math.abs(state.timeOffsetMin) >= 1
      ? (' (' + (state.timeOffsetMin > 0 ? '+' : '−') + Math.round(Math.abs(state.timeOffsetMin) / 60 * 10) / 10 + ' ч)')
      : '';
    var timeText = utcStr + ' UTC · ' + cityStr + offLabel;
    if (timeText !== state.lastInfoTexts.time) {
      state.lastInfoTexts.time = timeText;
      els.infoTime.textContent = timeText;
    }
    var moonText = sublunar.shortRu + ' ' + sublunar.illumination + '%';
    if (moonText !== state.lastInfoTexts.moon) {
      state.lastInfoTexts.moon = moonText;
      els.infoMoon.textContent = moonText;
    }
    var seasonPart = orbit.seasonShortRu || orbit.seasonLabelRu || '';
    var periPart = orbit.perihelionShortRu || orbit.perihelionNote || '';
    var seasonText = periPart ? (seasonPart + ' · ' + periPart) : seasonPart;
    if (seasonText !== state.lastInfoTexts.season) {
      state.lastInfoTexts.season = seasonText;
      els.infoSeason.textContent = seasonText;
    }
  }

  function drawStarfield(ctx, w, h, parallaxX, parallaxY) {
    var stars = generateStars();

    // Diagonal Milky Way soft glow
    ctx.save();
    ctx.translate(w * 0.5, h * 0.5);
    ctx.rotate(-0.48);
    var mw = ctx.createLinearGradient(0, -h * 0.28, 0, h * 0.28);
    mw.addColorStop(0, 'rgba(56, 189, 248, 0)');
    mw.addColorStop(0.5, 'rgba(148, 163, 255, 0.08)');
    mw.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = mw;
    ctx.fillRect(-w, -h * 0.28, w * 2, h * 0.56);
    ctx.restore();

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var sx = ((s.x + parallaxX / Math.max(w, 1)) % 1 + 1) % 1 * w;
      var sy = ((s.y * h + parallaxY * s.p) % h + h) % h;
      ctx.fillStyle = s.tint + s.a.toFixed(2) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, s.r, 0, TWO_PI);
      ctx.fill();
    }
  }

  // Convert (lat, lon) to unit vector in Earth-centered frame (X=lon 0, Y=lon 90E, Z=North)
  function latLonToVec(latDeg, lonDeg) {
    var lat = latDeg * DEG;
    var lon = lonDeg * DEG;
    var cl = Math.cos(lat);
    return {
      x: cl * Math.cos(lon),
      y: cl * Math.sin(lon),
      z: Math.sin(lat)
    };
  }

  // Project Earth-centered unit vector into camera basis (right, up, forward=toward viewer)
  function makeCameraBasis(viewLatDeg, viewLonDeg) {
    var phi = viewLatDeg * DEG;
    var lam = viewLonDeg * DEG;
    var cp = Math.cos(phi);
    var sp = Math.sin(phi);
    var cl = Math.cos(lam);
    var sl = Math.sin(lam);
    return {
      // Forward points from center toward camera
      fx: cp * cl, fy: cp * sl, fz: sp,
      // Right points East on screen
      rx: -sl, ry: cl, rz: 0,
      // Up points North on screen
      ux: -sp * cl, uy: -sp * sl, uz: cp
    };
  }

  function projectVec(v, basis, cx, cy, r) {
    var x = v.x * basis.rx + v.y * basis.ry + v.z * basis.rz;
    var y = v.x * basis.ux + v.y * basis.uy + v.z * basis.uz;
    var z = v.x * basis.fx + v.y * basis.fy + v.z * basis.fz;
    return { x: cx + x * r, y: cy - y * r, z: z };
  }

  // Procedural land mask fallback when NASA textures are loading/unavailable (zero allocation)
  function proceduralLandColor(latDeg, lonDeg) {
    var n =
      Math.sin(latDeg * 0.09 + 0.5) * Math.cos(lonDeg * 0.05 - 0.3) +
      0.5 * Math.sin(latDeg * 0.17 - lonDeg * 0.11) +
      0.3 * Math.cos(latDeg * 0.25 + lonDeg * 0.2);
    if (Math.abs(latDeg) > 74) {
      fbR = 218; fbG = 232; fbB = 245;
    } else if (n > 0.32) {
      fbR = 52; fbG = 118; fbB = 86;
    } else {
      fbR = 18; fbG = 62; fbB = 128;
    }
  }

  var SPHERE_NORM_RECT = { x0: 0, y0: 0, x1: 1, y1: 1 };

  function renderEarthSphere(radiusPx, basis, sunVec, isInteractive, useMini, normRect) {
    var dpr = Math.min(state.dpr || 1, 2);
    var scale = isInteractive ? Math.max(0.5, dpr * 0.36) : dpr;
    var maxD = isInteractive ? 560 : 1200;
    var d;
    var targetCanvas;
    var targetCtx;
    var img;

    if (useMini) {
      d = Math.max(40, Math.min(144, Math.round(radiusPx * 2 * dpr)));
      if (!state.miniCanvas) {
        state.miniCanvas = document.createElement('canvas');
        state.miniCtx = state.miniCanvas.getContext('2d');
      }
      if (state.miniSize !== d || !state.miniImgData) {
        state.miniSize = d;
        state.miniCanvas.width = d;
        state.miniCanvas.height = d;
        state.miniImgData = state.miniCtx.createImageData(d, d);
      }
      targetCanvas = state.miniCanvas;
      targetCtx = state.miniCtx;
      img = state.miniImgData;
    // Cap at 1200px when settled for crisp 4096×2048 texture detail; 560px while dragging/playing
    } else {
      d = Math.max(96, Math.min(maxD, Math.round(radiusPx * 2 * scale)));
      if (!state.sphereCanvas) {
        state.sphereCanvas = document.createElement('canvas');
        state.sphereCtx = state.sphereCanvas.getContext('2d');
      }
      if (state.sphereSize !== d || !state.sphereImgData) {
        state.sphereSize = d;
        state.sphereCanvas.width = d;
        state.sphereCanvas.height = d;
        state.sphereImgData = state.sphereCtx.createImageData(d, d);
      }
      targetCanvas = state.sphereCanvas;
      targetCtx = state.sphereCtx;
      img = state.sphereImgData;
    }

    var pxMin = 0;
    var pyMin = 0;
    var pxMax = d - 1;
    var pyMax = d - 1;
    if (normRect && !useMini) {
      pxMin = Math.max(0, Math.min(d - 1, Math.floor(normRect.x0 * d) - 1));
      pyMin = Math.max(0, Math.min(d - 1, Math.floor(normRect.y0 * d) - 1));
      pxMax = Math.max(0, Math.min(d - 1, Math.ceil(normRect.x1 * d)));
      pyMax = Math.max(0, Math.min(d - 1, Math.ceil(normRect.y1 * d)));
      if (pxMax < pxMin || pyMax < pyMin) {
        return null;
      }
    }

    var out = img.data;
    var half = d * 0.5;
    var invR = 1 / half;
    var useBilinear = !isInteractive;

    var rx = basis.rx, ry = basis.ry, rz = basis.rz;
    var ux = basis.ux, uy = basis.uy, uz = basis.uz;
    var fx = basis.fx, fy = basis.fy, fz = basis.fz;
    var sx = sunVec.x, sy = sunVec.y, sz = sunVec.z;

    var dayTex = state.dayTex;
    var nightTex = state.nightTex;
    var dayW = dayTex ? dayTex.width : 0;
    var dayH = dayTex ? dayTex.height : 0;
    var dayHm1 = dayH - 1;
    var dayD = dayTex ? dayTex.data : null;
    var nightW = nightTex ? nightTex.width : 0;
    var nightH = nightTex ? nightTex.height : 0;
    var nightHm1 = nightH - 1;
    var nightD = nightTex ? nightTex.data : null;

    var pi = Math.PI;
    var halfPi = Math.PI * 0.5;
    var invTwoPi = 1 / (Math.PI * 2);
    var invPi = 1 / Math.PI;

    // Pre-declared scalar locals for zero-allocation bilinear / nearest-neighbor sampling
    var gx, gy, ix0, iy0, ix1, iy1, fxT, fyT, omFx, omFy, w00, w10, w01, w11;
    var row0, row1, i00, i10, i01, i11;

    for (var py = pyMin; py <= pyMax; py++) {
      var ny = (half - py - 0.5) * invR;
      var ny2 = ny * ny;
      var rowOff = py * d * 4;

      for (var px = pxMin; px <= pxMax; px++) {
        var nx = (px + 0.5 - half) * invR;
        var r2 = nx * nx + ny2;
        var idx = rowOff + px * 4;

        if (r2 > 1.0) {
          out[idx + 3] = 0;
          continue;
        }

        var nz = Math.sqrt(1.0 - r2);
        // Smooth edge antialiasing
        var edgeAlpha = r2 > 0.985 ? Math.round((1.0 - (r2 - 0.985) / 0.015) * 255) : 255;

        // World unit normal vector
        var wx = nx * rx + ny * ux + nz * fx;
        var wy = nx * ry + ny * uy + nz * fy;
        var wz = nx * rz + ny * uz + nz * fz;

        var cosSun = wx * sx + wy * sy + wz * sz;
        var latRad = Math.asin(wz < -1 ? -1 : (wz > 1 ? 1 : wz));
        var lonRad = Math.atan2(wy, wx);

        var u = (lonRad + pi) * invTwoPi;
        var v = (halfPi - latRad) * invPi;

        var dr, dg, db;
        if (dayD) {
          if (useBilinear) {
            gx = u * dayW - 0.5;
            gy = v * dayH - 0.5;
            if (gy < 0) gy = 0;
            else if (gy > dayHm1) gy = dayHm1;
            ix0 = Math.floor(gx);
            iy0 = gy | 0;
            fxT = gx - ix0;
            fyT = gy - iy0;
            if (ix0 < 0) ix0 += dayW;
            else if (ix0 >= dayW) ix0 -= dayW;
            ix1 = ix0 + 1;
            if (ix1 >= dayW) ix1 = 0;
            iy1 = iy0 + 1;
            if (iy1 > dayHm1) iy1 = dayHm1;
            omFx = 1 - fxT;
            omFy = 1 - fyT;
            w00 = omFx * omFy;
            w10 = fxT * omFy;
            w01 = omFx * fyT;
            w11 = fxT * fyT;
            row0 = iy0 * dayW;
            row1 = iy1 * dayW;
            i00 = (row0 + ix0) * 4;
            i10 = (row0 + ix1) * 4;
            i01 = (row1 + ix0) * 4;
            i11 = (row1 + ix1) * 4;
            dr = dayD[i00] * w00 + dayD[i10] * w10 + dayD[i01] * w01 + dayD[i11] * w11;
            dg = dayD[i00 + 1] * w00 + dayD[i10 + 1] * w10 + dayD[i01 + 1] * w01 + dayD[i11 + 1] * w11;
            db = dayD[i00 + 2] * w00 + dayD[i10 + 2] * w10 + dayD[i01 + 2] * w01 + dayD[i11 + 2] * w11;
          } else {
            ix0 = (u * dayW) | 0;
            if (ix0 >= dayW) ix0 -= dayW;
            else if (ix0 < 0) ix0 += dayW;
            iy0 = (v * dayH) | 0;
            if (iy0 > dayHm1) iy0 = dayHm1;
            else if (iy0 < 0) iy0 = 0;
            i00 = (iy0 * dayW + ix0) * 4;
            dr = dayD[i00];
            dg = dayD[i00 + 1];
            db = dayD[i00 + 2];
          }
        } else {
          proceduralLandColor(latRad * RAD, lonRad * RAD);
          dr = fbR;
          dg = fbG;
          db = fbB;
        }

        // Skip nightTex sampling on pure bright day side (cosSun > 0.12 uses dayR/dayG/dayB exclusively)
        var nightR = 0, nightG = 0, nightB = 0;
        if (cosSun <= 0.12) {
          var nr, ng, nb;
          if (nightD) {
            if (useBilinear) {
              gx = u * nightW - 0.5;
              gy = v * nightH - 0.5;
              if (gy < 0) gy = 0;
              else if (gy > nightHm1) gy = nightHm1;
              ix0 = Math.floor(gx);
              iy0 = gy | 0;
              fxT = gx - ix0;
              fyT = gy - iy0;
              if (ix0 < 0) ix0 += nightW;
              else if (ix0 >= nightW) ix0 -= nightW;
              ix1 = ix0 + 1;
              if (ix1 >= nightW) ix1 = 0;
              iy1 = iy0 + 1;
              if (iy1 > nightHm1) iy1 = nightHm1;
              omFx = 1 - fxT;
              omFy = 1 - fyT;
              w00 = omFx * omFy;
              w10 = fxT * omFy;
              w01 = omFx * fyT;
              w11 = fxT * fyT;
              row0 = iy0 * nightW;
              row1 = iy1 * nightW;
              i00 = (row0 + ix0) * 4;
              i10 = (row0 + ix1) * 4;
              i01 = (row1 + ix0) * 4;
              i11 = (row1 + ix1) * 4;
              nr = nightD[i00] * w00 + nightD[i10] * w10 + nightD[i01] * w01 + nightD[i11] * w11;
              ng = nightD[i00 + 1] * w00 + nightD[i10 + 1] * w10 + nightD[i01 + 1] * w01 + nightD[i11 + 1] * w11;
              nb = nightD[i00 + 2] * w00 + nightD[i10 + 2] * w10 + nightD[i01 + 2] * w01 + nightD[i11 + 2] * w11;
            } else {
              ix0 = (u * nightW) | 0;
              if (ix0 >= nightW) ix0 -= nightW;
              else if (ix0 < 0) ix0 += nightW;
              iy0 = (v * nightH) | 0;
              if (iy0 > nightHm1) iy0 = nightHm1;
              else if (iy0 < 0) iy0 = 0;
              i00 = (iy0 * nightW + ix0) * 4;
              nr = nightD[i00];
              ng = nightD[i00 + 1];
              nb = nightD[i00 + 2];
            }
          } else {
            nr = dr * 0.12;
            ng = dg * 0.14;
            nb = db * 0.22;
          }

          // Enhance warm golden city lights on the night side, while neutralizing cyan cast on polar ice/snow
          var isWarmCityLight = nr > 38 && nr >= nb * 1.08 && ng >= nb * 0.8;
          if (!isWarmCityLight && nb > nr + 10) {
            var iceLum = nr * 0.34 + ng * 0.38 + nb * 0.28;
            nr = nr * 0.35 + iceLum * 0.56;
            ng = ng * 0.35 + iceLum * 0.6;
            nb = nb * 0.35 + iceLum * 0.7;
          }
          var isDaySnow = dr > 145 && dg > 145 && db > 145;
          if (isDaySnow && !isWarmCityLight) {
            var snowN = (nr + ng + nb) / 3;
            nr = snowN * 0.55;
            ng = snowN * 0.58;
            nb = snowN * 0.66;
          }
          var cityGlow = isWarmCityLight ? ((nr * 0.65 + ng * 0.35) / 255) : 0;
          var nightBoost = cityGlow > 0.08 ? 1.85 : 1.0;
          nightR = dr * 0.04 + 4 + nr * nightBoost;
          nightG = dg * 0.05 + 8 + ng * (nightBoost * 0.92);
          nightB = db * 0.1 + 20 + nb * 0.82;
        }

        // Day Lambert lighting + subtle ocean specular sheen
        var lambert = 0.22 + 0.92 * Math.max(0, cosSun);
        var dayR = dr * lambert;
        var dayG = dg * lambert;
        var dayB = db * lambert;

        // Crisp subtle specular highlight over ocean-like blue pixels
        if (cosSun > 0.08 && db > dr + 18 && db > dg + 6) {
          var hx = sx + fx;
          var hy = sy + fy;
          var hz = sz + fz;
          var hLen = Math.sqrt(hx * hx + hy * hy + hz * hz) || 1;
          var ndh = (wx * hx + wy * hy + wz * hz) / hLen;
          if (ndh > 0.88) {
            var spec = (ndh - 0.88) * 3.2;
            var sAmt = spec * spec * 115;
            dayR += sAmt;
            dayG += sAmt * 1.05;
            dayB += sAmt * 1.15;
          }
        }

        var fr, fg, fbOut;
        if (cosSun > 0.12) {
          fr = dayR;
          fg = dayG;
          fbOut = dayB;
        } else if (cosSun < -0.12) {
          fr = nightR;
          fg = nightG;
          fbOut = nightB;
        } else {
          // Smooth twilight terminator blend with warm amber-coral atmospheric rim tint
          var t = (cosSun + 0.12) / 0.24;
          var smooth = t * t * (3 - 2 * t);
          var twiBand = 1 - Math.abs(t * 2 - 1);
          var twi = twiBand * twiBand;
          fr = nightR + (dayR - nightR) * smooth + twi * 58;
          fg = nightG + (dayG - nightG) * smooth + twi * 22;
          fbOut = nightB + (dayB - nightB) * smooth + twi * 10;
        }

        // Subtle atmospheric blue Fresnel limb scattering
        var fres = 1 - nz;
        var fPow = fres * fres * fres;
        var atmoFactor = cosSun > -0.25 ? (0.35 + 0.65 * clamp((cosSun + 0.25) / 0.9, 0, 1)) : 0.18;
        fr += fPow * 42 * atmoFactor;
        fg += fPow * 115 * atmoFactor;
        fbOut += fPow * 210 * atmoFactor;

        out[idx] = fr > 255 ? 255 : (fr < 0 ? 0 : fr);
        out[idx + 1] = fg > 255 ? 255 : (fg < 0 ? 0 : fg);
        out[idx + 2] = fbOut > 255 ? 255 : (fbOut < 0 ? 0 : fbOut);
        out[idx + 3] = edgeAlpha;
      }
    }

    targetCtx.putImageData(img, 0, 0, pxMin, pyMin, pxMax - pxMin + 1, pyMax - pyMin + 1);
    return targetCanvas;
  }

  var GRID_CURVES = null;
  var EMPTY_DASH = [];

  function getGridCurves() {
    if (GRID_CURVES) return GRID_CURVES;
    var curves = [];
    // Meridians every 30 deg
    for (var lon = -180; lon < 180; lon += 30) {
      var mArr = new Float32Array(45 * 3);
      var mi = 0;
      for (var lat = -88; lat <= 88; lat += 4) {
        var mv = latLonToVec(lat, lon);
        mArr[mi++] = mv.x;
        mArr[mi++] = mv.y;
        mArr[mi++] = mv.z;
      }
      var isPrime = (lon === 0);
      curves.push({
        pts: mArr,
        stroke: isPrime ? 'rgba(186,230,253,0.34)' : 'rgba(186,230,253,0.16)',
        width: isPrime ? 1.15 : 0.75,
        dashed: EMPTY_DASH
      });
    }
    // Parallels every 30 deg
    for (var pLat = -60; pLat <= 60; pLat += 30) {
      var pArr = new Float32Array(73 * 3);
      var pi = 0;
      for (var pLon = -180; pLon <= 180; pLon += 5) {
        var pv = latLonToVec(pLat, pLon);
        pArr[pi++] = pv.x;
        pArr[pi++] = pv.y;
        pArr[pi++] = pv.z;
      }
      var isEq = (pLat === 0);
      curves.push({
        pts: pArr,
        stroke: isEq ? 'rgba(125,211,252,0.52)' : 'rgba(186,230,253,0.18)',
        width: isEq ? 1.35 : 0.75,
        dashed: EMPTY_DASH
      });
    }
    // Polar circles (+66.5 / -66.5)
    var polarLats = [66.5, -66.5];
    var polarDash = [4, 4];
    for (var k = 0; k < polarLats.length; k++) {
      var cArr = new Float32Array(61 * 3);
      var ci = 0;
      for (var l = -180; l <= 180; l += 6) {
        var cv = latLonToVec(polarLats[k], l);
        cArr[ci++] = cv.x;
        cArr[ci++] = cv.y;
        cArr[ci++] = cv.z;
      }
      curves.push({
        pts: cArr,
        stroke: 'rgba(167,139,250,0.42)',
        width: 1.0,
        dashed: polarDash
      });
    }
    GRID_CURVES = curves;
    return curves;
  }

  function drawGridOverlay(ctx, cx, cy, r, basis) {
    var curves = getGridCurves();
    var rx = basis.rx, ry = basis.ry, rz = basis.rz;
    var ux = basis.ux, uy = basis.uy, uz = basis.uz;
    var fx = basis.fx, fy = basis.fy, fz = basis.fz;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.clip();

    for (var c = 0; c < curves.length; c++) {
      var curve = curves[c];
      var pts = curve.pts;
      ctx.beginPath();
      var penDown = false;
      for (var i = 0; i < pts.length; i += 3) {
        var vx = pts[i];
        var vy = pts[i + 1];
        var vz = pts[i + 2];
        var pz = vx * fx + vy * fy + vz * fz;
        if (pz >= 0) {
          var px = cx + (vx * rx + vy * ry + vz * rz) * r;
          var py = cy - (vx * ux + vy * uy + vz * uz) * r;
          if (!penDown) {
            ctx.moveTo(px, py);
            penDown = true;
          } else {
            ctx.lineTo(px, py);
          }
        } else {
          penDown = false;
        }
      }
      ctx.strokeStyle = curve.stroke;
      ctx.lineWidth = curve.width;
      ctx.setLineDash(curve.dashed);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawSunSphere3D(ctx, sx, sy, sr, rotX, rotY, isBehind) {
    var rad = Math.max(5, Math.round(sr));
    var safeRotX = Number.isFinite(rotX) ? rotX : 0;
    var safeRotY = Number.isFinite(rotY) ? rotY : 0;
    ctx.save();
    ctx.translate(sx, sy);

    // Volumetric solar corona halo
    var haloR = rad * (isBehind ? 2.4 : 2.75);
    var sg = ctx.createRadialGradient(0, 0, rad * 0.35, 0, 0, haloR);
    sg.addColorStop(0, isBehind ? 'rgba(254, 240, 138, 0.78)' : 'rgba(254, 240, 138, 0.96)');
    sg.addColorStop(0.28, isBehind ? 'rgba(251, 191, 36, 0.42)' : 'rgba(251, 191, 36, 0.62)');
    sg.addColorStop(0.62, isBehind ? 'rgba(245, 158, 11, 0.12)' : 'rgba(245, 158, 11, 0.2)');
    sg.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, TWO_PI);
    ctx.fill();

    // True 3D granulated solar photosphere with Eddington limb darkening
    var d = Math.max(20, Math.min(96, Math.round(rad * 2 * Math.min(2, state.dpr || 1))));
    if (!state.sunCanvas) {
      state.sunCanvas = document.createElement('canvas');
      state.sunCtx = state.sunCanvas.getContext('2d');
    }
    if (state.sunSize !== d || !state.sunImgData) {
      state.sunSize = d;
      state.sunCanvas.width = d;
      state.sunCanvas.height = d;
      state.sunImgData = state.sunCtx.createImageData(d, d);
      state.sunCacheKey = '';
    }

    var qRotX = Math.round(safeRotX / 0.005);
    var qRotY = Math.round(safeRotY / 0.005);
    var cacheKey = d + '|' + qRotX + '|' + qRotY + '|' + (isBehind ? 1 : 0);

    if (state.sunCacheKey !== cacheKey) {
      state.sunCacheKey = cacheKey;
      var img = state.sunImgData;
      var out = img.data;
      var half = d * 0.5;
      var invR = 1 / half;
      var crx = Math.cos(qRotX * 0.005), srx = Math.sin(qRotX * 0.005);
      var cry = Math.cos(qRotY * 0.005), sry = Math.sin(qRotY * 0.005);

      for (var py = 0; py < d; py++) {
        var ny = (half - py - 0.5) * invR;
        var ny2 = ny * ny;
        var rowOff = py * d * 4;
        for (var px = 0; px < d; px++) {
          var nx = (px + 0.5 - half) * invR;
          var r2 = nx * nx + ny2;
          var idx = rowOff + px * 4;
          if (r2 > 1.0) {
            out[idx + 3] = 0;
            continue;
          }
          var nz = Math.sqrt(1.0 - r2);
          var edgeAlpha = r2 > 0.92 ? Math.round((1.0 - (r2 - 0.92) / 0.08) * 255) : 255;

          // Rotate surface normal for subtle plasma continuity on camera orbit
          var rx1 = nx * cry + nz * sry;
          var rz1 = -nx * sry + nz * cry;
          var ry1 = ny * crx - rz1 * srx;
          var rz2 = ny * srx + rz1 * crx;

          // Subtle isotropic solar photosphere granulation (no artificial stripes or drifting spot)
          var g1 = Math.sin(rx1 * 11.3 + ry1 * 7.1 + rz2 * 5.7) * Math.cos(ry1 * 10.7 - rx1 * 6.3);
          var g2 = Math.sin(rx1 * 19.7 - rz2 * 13.3 + ry1 * 11.9) * 0.45;
          var gran = 0.5 + 0.5 * ((g1 + g2) / 1.45);

          // Smooth Eddington limb darkening law
          var limb = 0.42 + 0.58 * Math.pow(nz, 0.54);

          var heat = limb * (0.94 + 0.08 * gran);
          var rr = Math.min(255, Math.round(255 * Math.min(1, heat * 1.22)));
          var gg = Math.min(255, Math.round(240 * Math.pow(Math.max(0, heat), 1.25)));
          var bb = Math.min(255, Math.round(158 * Math.pow(Math.max(0, heat), 2.55)));
          out[idx] = rr;
          out[idx + 1] = gg;
          out[idx + 2] = bb;
          out[idx + 3] = isBehind ? Math.round(edgeAlpha * 0.88) : edgeAlpha;
        }
      }

      state.sunCtx.putImageData(img, 0, 0);
    }

    ctx.drawImage(state.sunCanvas, -rad, -rad, rad * 2, rad * 2);
    ctx.restore();
  }

  function drawMoonDisc3D(ctx, mx, my, mr, lightCamX, lightCamY, lightCamZ, moonBasis) {
    var rad = Math.max(4, Math.round(mr));
    var lLen = Math.hypot(lightCamX, lightCamY, lightCamZ) || 1;
    var lx = lightCamX / lLen;
    var ly = lightCamY / lLen;
    var lz = lightCamZ / lLen;

    ctx.save();
    ctx.translate(mx, my);

    // Subtle moonlight halo
    var halo = ctx.createRadialGradient(0, 0, rad * 0.8, 0, 0, rad * 2.1);
    halo.addColorStop(0, 'rgba(226, 232, 240, 0.22)');
    halo.addColorStop(1, 'rgba(226, 232, 240, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 2.1, 0, TWO_PI);
    ctx.fill();

    // True 3D Lambert-lit NASA Moon sphere using reused offscreen canvas (tidally locked near side)
    var d = Math.max(16, Math.min(80, Math.round(rad * 2 * Math.min(2, state.dpr || 1))));
    if (!state.moonCanvas) {
      state.moonCanvas = document.createElement('canvas');
      state.moonCtx = state.moonCanvas.getContext('2d');
    }
    if (state.moonSize !== d || !state.moonImgData) {
      state.moonSize = d;
      state.moonCanvas.width = d;
      state.moonCanvas.height = d;
      state.moonImgData = state.moonCtx.createImageData(d, d);
      state.moonCacheKey = '';
    }

    var mTex = state.moonTex;
    var mD = mTex ? mTex.data : null;
    var hasBasis = Boolean(moonBasis);
    var brx = hasBasis ? moonBasis.rx : 1, bry = hasBasis ? moonBasis.ry : 0, brz = hasBasis ? moonBasis.rz : 0;
    var bux = hasBasis ? moonBasis.ux : 0, buy = hasBasis ? moonBasis.uy : 1, buz = hasBasis ? moonBasis.uz : 0;
    var bfx = hasBasis ? moonBasis.fx : 0, bfy = hasBasis ? moonBasis.fy : 0, bfz = hasBasis ? moonBasis.fz : 1;

    var basisKey = hasBasis
      ? (Math.round(brx * 200) + ',' + Math.round(bry * 200) + ',' + Math.round(brz * 200) + ',' +
         Math.round(bux * 200) + ',' + Math.round(buy * 200) + ',' + Math.round(buz * 200) + ',' +
         Math.round(bfx * 200) + ',' + Math.round(bfy * 200) + ',' + Math.round(bfz * 200))
      : 'id';
    var cacheKey = d + '|' + Math.round(lx * 200) + ',' + Math.round(ly * 200) + ',' + Math.round(lz * 200) + '|' + basisKey + '|' + (mD ? 1 : 0);

    if (state.moonCacheKey !== cacheKey) {
      state.moonCacheKey = cacheKey;
      var img = state.moonImgData;
      var out = img.data;
      var half = d * 0.5;
      var invR = 1 / half;
      var mW = mTex ? mTex.width : 0;
      var mH = mTex ? mTex.height : 0;
      var invTwoPi = 1 / TWO_PI;
      var invPi = 1 / Math.PI;
      var halfPi = Math.PI * 0.5;

      for (var py = 0; py < d; py++) {
        var ny = (half - py - 0.5) * invR;
        var ny2 = ny * ny;
        var rowOff = py * d * 4;
        for (var px = 0; px < d; px++) {
          var nx = (px + 0.5 - half) * invR;
          var r2 = nx * nx + ny2;
          var idx = rowOff + px * 4;
          if (r2 > 1.0) {
            out[idx + 3] = 0;
            continue;
          }
          var nz = Math.sqrt(1.0 - r2);
          var edgeAlpha = r2 > 0.92 ? Math.round((1.0 - (r2 - 0.92) / 0.08) * 255) : 255;
          var ndotl = nx * lx + ny * ly + nz * lz;

          var albedo = 0.85;
          if (mD) {
            var wx = nx * brx + ny * bux + nz * bfx;
            var wy = nx * bry + ny * buy + nz * bfy;
            var wz = nx * brz + ny * buz + nz * bfz;
            var lat = Math.asin(Math.max(-1, Math.min(1, wz)));
            var lon = Math.atan2(wy, wx);
            var u = (lon + Math.PI) * invTwoPi;
            var v = (halfPi - lat) * invPi;
            var gx = u * mW - 0.5;
            var gy = v * mH - 0.5;
            var mHm1 = mH - 1;
            if (gy < 0) gy = 0;
            else if (gy > mHm1) gy = mHm1;
            var ix0 = Math.floor(gx);
            var iy0 = gy | 0;
            var fxT = gx - ix0;
            var fyT = gy - iy0;
            if (ix0 < 0) ix0 += mW;
            else if (ix0 >= mW) ix0 -= mW;
            var ix1 = ix0 + 1;
            if (ix1 >= mW) ix1 = 0;
            var iy1 = iy0 + 1;
            if (iy1 > mHm1) iy1 = mHm1;
            var omFx = 1 - fxT;
            var omFy = 1 - fyT;
            var w00 = omFx * omFy;
            var w10 = fxT * omFy;
            var w01 = omFx * fyT;
            var w11 = fxT * fyT;
            var row0 = iy0 * mW;
            var row1 = iy1 * mW;
            var i00 = (row0 + ix0) * 4;
            var i10 = (row0 + ix1) * 4;
            var i01 = (row1 + ix0) * 4;
            var i11 = (row1 + ix1) * 4;
            var mrVal = mD[i00] * w00 + mD[i10] * w10 + mD[i01] * w01 + mD[i11] * w11;
            var mgVal = mD[i00 + 1] * w00 + mD[i10 + 1] * w10 + mD[i01 + 1] * w01 + mD[i11 + 1] * w11;
            var mbVal = mD[i00 + 2] * w00 + mD[i10 + 2] * w10 + mD[i01 + 2] * w01 + mD[i11 + 2] * w11;
            albedo = (mrVal * 0.299 + mgVal * 0.587 + mbVal * 0.114) / 255;
            // Boost lunar maria contrast subtly for readability at small sizes
            albedo = Math.max(0.18, Math.min(1.0, (albedo - 0.48) * 1.38 + 0.64));
          } else {
            albedo = 0.86 + 0.1 * Math.sin(nx * 5.2 + ny * 3.1) * Math.cos(ny * 6.4 - nz * 2.5);
          }

          // Soft Lambert terminator shading with subtle earthshine on dark side
          var lit = ndotl > 0 ? Math.min(1, Math.pow(ndotl, 0.72) * 1.15) : 0;
          var shade = 0.12 + 0.98 * lit;
          var lum = albedo * shade;
          out[idx] = Math.min(255, Math.round(14 + 236 * lum));
          out[idx + 1] = Math.min(255, Math.round(18 + 232 * lum));
          out[idx + 2] = Math.min(255, Math.round(28 + 220 * lum));
          out[idx + 3] = edgeAlpha;
        }
      }

      state.moonCtx.putImageData(img, 0, 0);
    }
    ctx.drawImage(state.moonCanvas, -rad, -rad, rad * 2, rad * 2);

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.16)';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, TWO_PI);
    ctx.stroke();

    ctx.restore();
  }

  function renderGlobeMode(ctx, w, h, subsolar, sublunar, isInteractive) {
    var cx = w * 0.5;
    var cy = h * 0.5;
    var baseR = Math.min(w, h) * 0.34;
    var r = baseR * state.zoom;

    // Exact 360° seamless starfield wrap (0 jump across ±180° antimeridian)
    var starLonOffset = (state.viewLon / 360) * Math.max(w, 1);
    var starLatOffset = state.viewLat * 1.2;
    drawStarfield(ctx, w, h, -starLonOffset, starLatOffset);

    var basis = makeCameraBasis(state.viewLat, state.viewLon);
    var sunVec = latLonToVec(subsolar.latDeg, subsolar.lonDeg);
    var moonVec = latLonToVec(sublunar.latDeg, sublunar.lonDeg);

    // Dashed lunar orbit ring (real great-circle inclination so it never collapses flat to the equator)
    var lunarOrbitR = r * 1.32;
    var lunarIncDeg = Math.max(18.3, Math.min(28.6, Math.abs(sublunar.latDeg) < 18.3 ? 23.4 : Math.abs(sublunar.latDeg)));
    var tanLunarInc = Math.tan(lunarIncDeg * DEG);
    var nodeOffset = Math.acos(clamp(Math.tan(sublunar.latDeg * DEG) / tanLunarInc, -1, 1));
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 5]);
    for (var la = -180; la <= 180; la += 6) {
      var dLon = (la - sublunar.lonDeg) * DEG + nodeOffset;
      var orbitLatDeg = Math.atan(tanLunarInc * Math.cos(dLon)) * RAD;
      var lv = latLonToVec(orbitLatDeg, la);
      var lp = projectVec(lv, basis, cx, cy, lunarOrbitR);
      if (la === -180) ctx.moveTo(lp.x, lp.y);
      else ctx.lineTo(lp.x, lp.y);
    }
    ctx.stroke();
    ctx.restore();

    // Sun & Moon positions in projected 3D space (Sun fades smoothly out when zoomed in close)
    var sunOrbitR = Math.min(Math.max(r * 2.1, lunarOrbitR * 1.48), Math.min(w, h) * 0.45);
    var sunAlpha = state.zoom >= 0.95 ? 0 : clamp((0.95 - state.zoom) / 0.18, 0, 1);
    var sunProj = projectVec(sunVec, basis, cx, cy, sunOrbitR);
    var moonProj = projectVec(moonVec, basis, cx, cy, lunarOrbitR);

    // True 3D camera-space parallel Sun direction for physically consistent Moon shading
    var sunCamX = sunVec.x * basis.rx + sunVec.y * basis.ry + sunVec.z * basis.rz;
    var sunCamY = sunVec.x * basis.ux + sunVec.y * basis.uy + sunVec.z * basis.uz;
    var sunCamZ = sunVec.x * basis.fx + sunVec.y * basis.fy + sunVec.z * basis.fz;

    // Tidal-lock basis: Moon near side (lon 0° in moon.jpg) always faces Earth center
    var mFx = -moonVec.x, mFy = -moonVec.y, mFz = -moonVec.z;
    var mUpX = 0, mUpY = 0, mUpZ = 1;
    var mRx = mUpY * mFz - mUpZ * mFy;
    var mRy = mUpZ * mFx - mUpX * mFz;
    var mRz = mUpX * mFy - mUpY * mFx;
    var mRLen = Math.hypot(mRx, mRy, mRz) || 1;
    mRx /= mRLen; mRy /= mRLen; mRz /= mRLen;
    var mUx = mFy * mRz - mFz * mRy;
    var mUy = mFz * mRx - mFx * mRz;
    var mUz = mFx * mRy - mFy * mRx;
    var moonBasis = {
      rx: basis.rx * mFx + basis.ry * mFy + basis.rz * mFz,
      ry: basis.rx * mRx + basis.ry * mRy + basis.rz * mRz,
      rz: basis.rx * mUx + basis.ry * mUy + basis.rz * mUz,
      ux: basis.ux * mFx + basis.uy * mFy + basis.uz * mFz,
      uy: basis.ux * mRx + basis.uy * mRy + basis.uz * mRz,
      uz: basis.ux * mUx + basis.uy * mUy + basis.uz * mUz,
      fx: basis.fx * mFx + basis.fy * mFy + basis.fz * mFz,
      fy: basis.fx * mRx + basis.fy * mRy + basis.fz * mRz,
      fz: basis.fx * mUx + basis.fy * mUy + basis.fz * mUz
    };

    function drawSunOrb(isBehind) {
      var bx = sunProj.x;
      var by = sunProj.y;
      var distFromCenter = Math.hypot(bx - cx, by - cy);

      if (distFromCenter > r * 1.08) {
        ctx.save();
        var ux = (bx - cx) / distFromCenter;
        var uy = (by - cy) / distFromCenter;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(cx + ux * (r * 1.08), cy + uy * (r * 1.08));
        ctx.strokeStyle = isBehind ? 'rgba(253, 224, 71, 0.16)' : 'rgba(253, 224, 71, 0.34)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      drawSunSphere3D(ctx, bx, by, isBehind ? clamp(r * 0.09, 8, 12) : clamp(r * 0.11, 9, 15), state.viewLat * DEG, state.viewLon * DEG, isBehind);
    }

    // Draw Sun/Moon behind Earth if z < 0 (Sun is always farther than Moon, so Sun draws first)
    if (sunProj.z < 0 && sunAlpha > 0.02) {
      ctx.save();
      ctx.globalAlpha = sunAlpha;
      drawSunOrb(true);
      ctx.restore();
    }
    if (moonProj.z < 0) {
      drawMoonDisc3D(ctx, moonProj.x, moonProj.y, clamp(r * 0.085, 7, 13), sunCamX, sunCamY, sunCamZ, moonBasis);
    }

    // Outer atmospheric blue glow halo
    var glowR = r * 1.18;
    var atmo = ctx.createRadialGradient(cx, cy, r * 0.92, cx, cy, glowR);
    atmo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
    atmo.addColorStop(0.55, 'rgba(14, 165, 233, 0.12)');
    atmo.addColorStop(1, 'rgba(14, 165, 233, 0)');
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, TWO_PI);
    ctx.fill();

    // Render Earth 3D orthographic sphere (culled to visible viewport with 2px safety margin)
    var sphLeft = cx - r;
    var sphTop = cy - r;
    var sphSize = r * 2;
    var padCss = 2;
    var visX0 = Math.max(sphLeft, -padCss);
    var visY0 = Math.max(sphTop, -padCss);
    var visX1 = Math.min(sphLeft + sphSize, w + padCss);
    var visY1 = Math.min(sphTop + sphSize, h + padCss);
    if (visX1 > visX0 && visY1 > visY0 && sphSize > 0) {
      SPHERE_NORM_RECT.x0 = clamp((visX0 - sphLeft) / sphSize, 0, 1);
      SPHERE_NORM_RECT.y0 = clamp((visY0 - sphTop) / sphSize, 0, 1);
      SPHERE_NORM_RECT.x1 = clamp((visX1 - sphLeft) / sphSize, 0, 1);
      SPHERE_NORM_RECT.y1 = clamp((visY1 - sphTop) / sphSize, 0, 1);
      var sphere = renderEarthSphere(r, basis, sunVec, isInteractive, false, SPHERE_NORM_RECT);
      if (sphere) {
        ctx.drawImage(sphere, sphLeft, sphTop, sphSize, sphSize);
      }
    }

    // Optional coordinate grid overlay
    if (state.showGrid) {
      drawGridOverlay(ctx, cx, cy, r, basis);
    }

    // Crisp rim outline
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.stroke();

    // Selected city marker
    var cityVec = latLonToVec(state.city.lat, state.city.lon);
    var cityProj = projectVec(cityVec, basis, cx, cy, r);
    if (cityProj.z >= 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cityProj.x, cityProj.y, 9, 0, TWO_PI);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(cityProj.x, cityProj.y, 4.5, 0, TWO_PI);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      var labelText = state.city.cityName || 'Город';
      ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      var tw = ctx.measureText(labelText).width;
      var lx = cityProj.x + 11;
      var ly = cityProj.y - 4;
      if (lx + tw + 12 > w) lx = cityProj.x - tw - 16;

      ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      roundRectPath(ctx, lx - 4, ly - 12, tw + 10, 19, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.fillText(labelText, lx + 1, ly + 1);
      ctx.restore();
    }

    // Subsolar marker on front hemisphere
    var subProj = projectVec(sunVec, basis, cx, cy, r);
    if (subProj.z >= 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(subProj.x, subProj.y, 7, 0, TWO_PI);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(subProj.x, subProj.y, 3.2, 0, TWO_PI);
      ctx.fillStyle = '#fde047';
      ctx.fill();
      ctx.restore();
    }

    // Draw Sun in front of Earth if z >= 0 and zoomed out enough; keep it behind Moon visually (Sun is 400x farther than Moon)
    var mrFront = clamp(r * 0.085, 7, 13);
    if (sunProj.z >= 0 && sunAlpha > 0.02) {
      var overlapsBackMoon = moonProj.z < 0 && Math.hypot(sunProj.x - moonProj.x, sunProj.y - moonProj.y) < mrFront + 24;
      ctx.save();
      ctx.globalAlpha = overlapsBackMoon ? sunAlpha * 0.72 : sunAlpha;
      drawSunOrb(false);
      ctx.restore();
    }

    // Draw Moon in front if z >= 0 (shaded smoothly by true 3D Sun direction)
    if (moonProj.z >= 0) {
      drawMoonDisc3D(ctx, moonProj.x, moonProj.y, mrFront, sunCamX, sunCamY, sunCamZ, moonBasis);
      ctx.save();
      ctx.font = '600 10px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.textAlign = 'center';
      ctx.fillText('Луна ' + sublunar.illumination + '%', moonProj.x, moonProj.y + mrFront + 12);
      ctx.restore();
    }
  }

  function renderSystemMode(ctx, w, h, subsolar, sublunar, orbit) {
    drawStarfield(ctx, w, h, -state.sysYaw * 48, state.sysPitch * 36);

    var cx = w * 0.5;
    var cy = w < 560 ? h * 0.55 : h * 0.52;
    var scale = Math.min(w, h) * (w < 560 ? 0.32 : 0.34) * state.sysZoom;
    var tilt = clamp(state.sysPitch, 0.18, 1.15);

    function projectOrbit(angleRad, rad) {
      var a = angleRad - state.sysYaw;
      var ox = Math.cos(a) * rad;
      var oz = -Math.sin(a) * rad;
      return {
        x: cx + ox,
        y: cy + oz * Math.sin(tilt),
        z: oz * Math.cos(tilt)
      };
    }

    // Orbit ellipse
    ctx.save();
    ctx.beginPath();
    for (var i = 0; i <= 120; i++) {
      var pt = projectOrbit((i / 120) * TWO_PI, scale);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.34)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Equinox & solstice markers (Earth heliocentric longitude = Sun + 180)
    var seasons = [
      { deg: 180, label: '20 мар' },
      { deg: 270, label: '21 июн' },
      { deg: 0, label: '22 сен' },
      { deg: 90, label: '21 дек' }
    ];
    ctx.save();
    ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.textAlign = 'center';
    for (var si = 0; si < seasons.length; si++) {
      var sp = projectOrbit(seasons[si].deg * DEG, scale);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 3.2, 0, TWO_PI);
      ctx.fillStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.fill();
      var lp = projectOrbit(seasons[si].deg * DEG, scale + 22);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.86)';
      ctx.fillText(seasons[si].label, lp.x, lp.y + 4);
    }
    ctx.restore();

    var earthPos = projectOrbit(orbit.earthOrbitAngleRad, scale);

    function drawSunAtCenter() {
      var sunR = clamp(scale * 0.16, 18, 34);
      drawSunSphere3D(ctx, cx, cy, sunR, tilt, state.sysYaw, false);
    }

    function drawEarthSystem() {
      var earthR = clamp(scale * 0.115, 16, 30);

      // Sun-Earth vector line
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(earthPos.x, earthPos.y);
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // Lunar orbit around Earth
      var moonOrbitR = earthR * 2.05;
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(earthPos.x, earthPos.y, moonOrbitR, moonOrbitR * Math.sin(tilt), 0, 0, TWO_PI);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // Moon position relative to Earth (prograde counterclockwise from ecliptic north)
      var moonAng = orbit.earthOrbitAngleRad + Math.PI + sublunar.phaseFrac * TWO_PI - state.sysYaw;
      var mx = earthPos.x + Math.cos(moonAng) * moonOrbitR;
      var moonOz = -Math.sin(moonAng) * moonOrbitR;
      var my = earthPos.y + moonOz * Math.sin(tilt);
      var moonZ = moonOz * Math.cos(tilt);

      // 3D heliocentric camera basis (X=22 Sep, Z=21 Jun, Y=ecliptic north)
      var sinYaw = Math.sin(state.sysYaw);
      var cosYaw = Math.cos(state.sysYaw);
      var sinTilt = Math.sin(tilt);
      var cosTilt = Math.cos(tilt);

      var camRx = cosYaw, camRy = 0, camRz = -sinYaw;
      var camUx = -sinYaw * sinTilt, camUy = cosTilt, camUz = -cosYaw * sinTilt;
      var camFx = sinYaw * cosTilt, camFy = sinTilt, camFz = cosYaw * cosTilt;

      // Polar-Star-fixed Earth north-pole axis in ecliptic coords (tilted 23.439 deg toward June solstice sun dir -Z)
      var obliq = orbit.axialTiltDeg * DEG;
      var zbx = 0;
      var zby = Math.cos(obliq);
      var zbz = -Math.sin(obliq);

      // Real 3D unit vector from Earth toward the Sun (consistent with oz = -Math.sin(a) * rad)
      var sunEx = -Math.cos(orbit.earthOrbitAngleRad);
      var sunEy = 0;
      var sunEz = Math.sin(orbit.earthOrbitAngleRad);

      // Moon lighting direction from heliocentric Earth->Sun vector projected to camera space
      var sCamX = sunEx * camRx + sunEy * camRy + sunEz * camRz;
      var sCamY = sunEx * camUx + sunEy * camUy + sunEz * camUz;
      var sCamZ = sunEx * camFx + sunEy * camFy + sunEz * camFz;

      // Tidal-lock basis in camera space so moon.jpg near side (lon 0°) stays facing Earth
      var sysMoonFx = -(mx - earthPos.x);
      var sysMoonFy = (my - earthPos.y);
      var sysMoonFz = -moonZ;
      var sysMoonFLen = Math.hypot(sysMoonFx, sysMoonFy, sysMoonFz) || 1;
      sysMoonFx /= sysMoonFLen;
      sysMoonFy /= sysMoonFLen;
      sysMoonFz /= sysMoonFLen;
      var sysUpX = camRy;
      var sysUpY = camUy;
      var sysUpZ = camFy;
      var sysMoonRx = sysUpY * sysMoonFz - sysUpZ * sysMoonFy;
      var sysMoonRy = sysUpZ * sysMoonFx - sysUpX * sysMoonFz;
      var sysMoonRz = sysUpX * sysMoonFy - sysUpY * sysMoonFx;
      var sysMoonRLen = Math.hypot(sysMoonRx, sysMoonRy, sysMoonRz) || 1;
      sysMoonRx /= sysMoonRLen;
      sysMoonRy /= sysMoonRLen;
      sysMoonRz /= sysMoonRLen;
      var sysMoonUx = sysMoonFy * sysMoonRz - sysMoonFz * sysMoonRy;
      var sysMoonUy = sysMoonFz * sysMoonRx - sysMoonFx * sysMoonRz;
      var sysMoonUz = sysMoonFx * sysMoonRy - sysMoonFy * sysMoonRx;
      var sysMoonBasis = {
        rx: sysMoonFx, ry: sysMoonRx, rz: sysMoonUx,
        ux: sysMoonFy, uy: sysMoonRy, uz: sysMoonUy,
        fx: sysMoonFz, fy: sysMoonRz, fz: sysMoonUz
      };

      function drawMoonInSystem() {
        drawMoonDisc3D(ctx, mx, my, clamp(earthR * 0.24, 4.5, 7), sCamX, sCamY, sCamZ, sysMoonBasis);
      }

      if (moonZ < 0) drawMoonInSystem();

      // Project axis into screen space (screenRight, screenUp, depth toward viewer)
      var axRx = zbx * camRx + zby * camRy + zbz * camRz;
      var axUy = zbx * camUx + zby * camUy + zbz * camUz;
      var axFz = zbx * camFx + zby * camFy + zbz * camFz;
      var axLen = earthR * 1.52;
      var axScreenX = axRx * axLen;
      var axScreenY = -axUy * axLen;

      ctx.save();
      ctx.translate(earthPos.x, earthPos.y);

      // Atmospheric halo
      var halo = ctx.createRadialGradient(0, 0, earthR * 0.85, 0, 0, earthR * 1.42);
      halo.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, earthR * 1.42, 0, TWO_PI);
      ctx.fill();

      // Back half of fixed 3D polar axis rod (behind globe)
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.62)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (axFz >= 0) {
        ctx.moveTo(-axScreenX, -axScreenY);
        ctx.lineTo(0, 0);
      } else {
        ctx.moveTo(axScreenX, axScreenY);
        ctx.lineTo(0, 0);
      }
      ctx.stroke();

      // Real 3D textured Earth globe using Earth body frame aligned with subsolar longitude
      if (state.dayTex) {
        var sDotZ = sunEx * zbx + sunEy * zby + sunEz * zbz;
        var seqX = sunEx - sDotZ * zbx;
        var seqY = sunEy - sDotZ * zby;
        var seqZ = sunEz - sDotZ * zbz;
        var seqLen = Math.hypot(seqX, seqY, seqZ) || 1;
        seqX /= seqLen;
        seqY /= seqLen;
        seqZ /= seqLen;

        // East on equator: E_eq = Z_body x S_eq
        var eeqX = zby * seqZ - zbz * seqY;
        var eeqY = zbz * seqX - zbx * seqZ;
        var eeqZ = zbx * seqY - zby * seqX;

        var lonS = subsolar.lonDeg * DEG;
        var cLon = Math.cos(lonS);
        var sLon = Math.sin(lonS);

        // Body X (lon 0) and Y (lon 90E)
        var xbx = cLon * seqX - sLon * eeqX;
        var xby = cLon * seqY - sLon * eeqY;
        var xbz = cLon * seqZ - sLon * eeqZ;
        var ybx = sLon * seqX + cLon * eeqX;
        var yby = sLon * seqY + cLon * eeqY;
        var ybz = sLon * seqZ + cLon * eeqZ;

        var sysBasis = {
          rx: camRx * xbx + camRy * xby + camRz * xbz,
          ry: camRx * ybx + camRy * yby + camRz * ybz,
          rz: camRx * zbx + camRy * zby + camRz * zbz,
          ux: camUx * xbx + camUy * xby + camUz * xbz,
          uy: camUx * ybx + camUy * yby + camUz * ybz,
          uz: camUx * zbx + camUy * zby + camUz * zbz,
          fx: camFx * xbx + camFy * xby + camFz * xbz,
          fy: camFx * ybx + camFy * yby + camFz * ybz,
          fz: camFx * zbx + camFy * zby + camFz * zbz
        };
        var sysSunVec = latLonToVec(subsolar.latDeg, subsolar.lonDeg);
        var miniSphere = renderEarthSphere(earthR, sysBasis, sysSunVec, false, true);
        ctx.drawImage(miniSphere, -earthR, -earthR, earthR * 2, earthR * 2);
      } else {
        // Fallback 3D shaded sphere while NASA textures load/offline
        var sunDirX = cx - earthPos.x;
        var sunDirY = cy - earthPos.y;
        var litAng = Math.atan2(sunDirY, sunDirX);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(0, 0, earthR, 0, TWO_PI);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(0, 0, earthR, 0, TWO_PI);
        ctx.clip();
        ctx.rotate(litAng);
        var eg = ctx.createLinearGradient(earthR, 0, -earthR * 0.2, 0);
        eg.addColorStop(0, '#38bdf8');
        eg.addColorStop(0.55, '#0284c7');
        eg.addColorStop(1, '#10b981');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(0, 0, earthR, -Math.PI * 0.5, Math.PI * 0.5, false);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Subtle globe rim
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, earthR, 0, TWO_PI);
      ctx.stroke();

      // Front half of fixed 3D polar axis rod (starts cleanly at the pole surface, never piercing continents)
      var poleX = axRx * earthR;
      var poleY = -axUy * earthR;
      var sign = axFz >= 0 ? 1 : -1;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sign * poleX, sign * poleY);
      ctx.lineTo(sign * axScreenX, sign * axScreenY);
      ctx.stroke();

      // Subtle pole emergence dot on the surface
      ctx.fillStyle = sign > 0 ? '#bae6fd' : 'rgba(203, 213, 225, 0.72)';
      ctx.beginPath();
      ctx.arc(sign * poleX, sign * poleY, 1.8, 0, TWO_PI);
      ctx.fill();

      // North Pole marker dot
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(axScreenX, axScreenY, 2.3, 0, TWO_PI);
      ctx.fill();

      ctx.font = '600 11px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.textAlign = 'center';
      ctx.fillText('Земля · 23.44°', 0, earthR + 24);
      ctx.restore();

      if (moonZ >= 0) drawMoonInSystem();
    }

    // Painter's depth order
    if (earthPos.z < 0) {
      drawEarthSystem();
      drawSunAtCenter();
    } else {
      drawSunAtCenter();
      drawEarthSystem();
    }
  }

  function renderFrame(forceHighRes) {
    if (!state.isOpen || !els.canvas) return;
    resizeCanvas();
    var math = getMath();
    if (!math) return;

    var ctx = els.canvas.getContext('2d');
    var w = state.width;
    var h = state.height;
    ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var simMs = currentSimUtcMs();
    var subsolar = math.getSubsolarPoint(simMs);
    var sublunar = math.getSublunarPoint(simMs);
    var orbit = math.getSunEarthOrbitState(simMs);

    updateInfoBar(simMs, subsolar, sublunar, orbit);

    var isInteractive = !forceHighRes && (
      state.isDragging ||
      state.isPlaying ||
      Math.abs(state.velLon) > 0.05 ||
      Math.abs(state.velLat) > 0.05 ||
      state.targetLon !== null
    );

    if (state.mode === 'globe') {
      renderGlobeMode(ctx, w, h, subsolar, sublunar, isInteractive);
    } else {
      renderSystemMode(ctx, w, h, subsolar, sublunar, orbit);
    }
  }

  function stopRaf() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.lastFrameTs = 0;
  }

  function scheduleSettleRender() {
    if (state.settleTimer) clearTimeout(state.settleTimer);
    state.settleTimer = setTimeout(function () {
      state.settleTimer = 0;
      if (state.isOpen) renderFrame(true);
    }, 120);
  }

  function ensureRaf() {
    if (!state.isOpen || state.rafId) return;
    state.lastFrameTs = performance.now();
    state.rafId = requestAnimationFrame(tick);
  }

  function shortestLonDelta(fromDeg, toDeg) {
    return normalizeLon180(toDeg - fromDeg);
  }

  function tick(now) {
    state.rafId = 0;
    if (!state.isOpen) return;

    var dt = Math.min(0.05, Math.max(0.001, (now - (state.lastFrameTs || now)) / 1000));
    state.lastFrameTs = now;
    var reduced = prefersReducedMotion();
    var keepGoing = false;

    // Playback (+30 min/sec)
    if (state.isPlaying) {
      state.timeOffsetMin += dt * 30;
      if (state.timeOffsetMin > 1440) state.timeOffsetMin = -1440;
      if (els.slider) els.slider.value = String(Math.round(state.timeOffsetMin));
      keepGoing = true;
    }

    // Smooth camera focus tween
    if (state.mode === 'globe' && state.targetLon !== null && state.targetLat !== null) {
      var dLon = shortestLonDelta(state.viewLon, state.targetLon);
      var dLat = state.targetLat - state.viewLat;
      if (reduced || (Math.abs(dLon) < 0.25 && Math.abs(dLat) < 0.25)) {
        state.viewLon = state.targetLon;
        state.viewLat = state.targetLat;
        state.targetLon = null;
        state.targetLat = null;
      } else {
        var ease = 1 - Math.exp(-8 * dt);
        state.viewLon = normalizeLon180(state.viewLon + dLon * ease);
        state.viewLat = clamp(state.viewLat + dLat * ease, -82, 82);
        keepGoing = true;
      }
    }

    // Drag inertia
    if (!state.isDragging && !reduced) {
      if (state.mode === 'globe') {
        if (Math.abs(state.velLon) > 0.08 || Math.abs(state.velLat) > 0.08) {
          state.viewLon = normalizeLon180(state.viewLon + state.velLon * dt);
          state.viewLat = clamp(state.viewLat + state.velLat * dt, -82, 82);
          var damp = Math.exp(-5.2 * dt);
          state.velLon *= damp;
          state.velLat *= damp;
          keepGoing = true;
        } else {
          state.velLon = 0;
          state.velLat = 0;
        }
      } else {
        if (Math.abs(state.sysVelYaw) > 0.004 || Math.abs(state.sysVelPitch) > 0.004) {
          state.sysYaw += state.sysVelYaw * dt;
          state.sysPitch = clamp(state.sysPitch + state.sysVelPitch * dt, 0.18, 1.15);
          var sd = Math.exp(-5.2 * dt);
          state.sysVelYaw *= sd;
          state.sysVelPitch *= sd;
          keepGoing = true;
        } else {
          state.sysVelYaw = 0;
          state.sysVelPitch = 0;
        }
      }
    }

    renderFrame(!keepGoing);

    if (keepGoing) {
      state.rafId = requestAnimationFrame(tick);
    } else {
      state.lastFrameTs = 0;
    }
  }

  function focusCamera(lonDeg, latDeg) {
    state.velLon = 0;
    state.velLat = 0;
    if (prefersReducedMotion()) {
      state.viewLon = normalizeLon180(lonDeg);
      state.viewLat = clamp(latDeg, -82, 82);
      state.targetLon = null;
      state.targetLat = null;
      renderFrame(true);
    } else {
      state.targetLon = normalizeLon180(lonDeg);
      state.targetLat = clamp(latDeg, -82, 82);
      ensureRaf();
    }
  }

  function adjustZoom(factor) {
    if (state.mode === 'globe') {
      state.zoom = clamp(state.zoom * factor, ZOOM_MIN, ZOOM_MAX);
    } else {
      state.sysZoom = clamp(state.sysZoom * factor, SYS_ZOOM_MIN, SYS_ZOOM_MAX);
    }
    renderFrame(false);
    scheduleSettleRender();
  }

  function activePointerIds() {
    return Object.keys(state.pointers);
  }

  function trapModalTab(e) {
    if (!els.modal) return;
    var focusable = Array.prototype.slice.call(
      els.modal.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) {
      return el.offsetParent !== null;
    });
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function handleKeyDown(e) {
    if (!state.isOpen) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      trapModalTab(e);
    }
  }

  function bindEvents() {
    els.closeBtn.addEventListener('click', close);
    els.modal.addEventListener('click', function (e) {
      if (e.target === els.modal) close();
    });

    els.globeBtn.addEventListener('click', function () { setMode('globe'); });
    els.sysBtn.addEventListener('click', function () { setMode('system'); });
    if (els.modeTabs) {
      els.modeTabs.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          e.preventDefault();
          var next = state.mode === 'globe' ? 'system' : 'globe';
          setMode(next);
          (next === 'globe' ? els.globeBtn : els.sysBtn).focus();
        }
      });
    }

    els.focusCityBtn.addEventListener('click', function () {
      focusCamera(state.city.lon, state.city.lat);
    });
    els.focusSunBtn.addEventListener('click', function () {
      var math = getMath();
      if (!math) return;
      var sub = math.getSubsolarPoint(currentSimUtcMs());
      focusCamera(sub.lonDeg, sub.latDeg);
    });
    els.focusNightBtn.addEventListener('click', function () {
      var math = getMath();
      if (!math) return;
      var sub = math.getSubsolarPoint(currentSimUtcMs());
      focusCamera(normalizeLon180(sub.lonDeg + 180), -sub.latDeg * 0.45);
    });
    els.gridToggleBtn.addEventListener('click', function () {
      state.showGrid = !state.showGrid;
      els.gridToggleBtn.classList.toggle('is-active', state.showGrid);
      els.gridToggleBtn.setAttribute('aria-pressed', state.showGrid ? 'true' : 'false');
      renderFrame(true);
    });
    els.zoomInBtn.addEventListener('click', function () { adjustZoom(1.22); });
    els.zoomOutBtn.addEventListener('click', function () { adjustZoom(0.82); });

    els.playBtn.addEventListener('click', function () {
      state.isPlaying = !state.isPlaying;
      syncPlayButton();
      if (state.isPlaying) {
        ensureRaf();
      } else {
        renderFrame(true);
      }
    });

    els.slider.addEventListener('input', function () {
      setTimeOffsetMin(Number(els.slider.value));
    });

    els.resetBtn.addEventListener('click', function () {
      state.isPlaying = false;
      state.baseNowMs = Date.now();
      syncPlayButton();
      setTimeOffsetMin(0);
    });

    // Pointer drag & 2-finger pinch on canvas
    var canvas = els.canvas;
    canvas.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      canvas.setPointerCapture(e.pointerId);
      state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      state.targetLon = null;
      state.targetLat = null;
      state.velLon = 0;
      state.velLat = 0;
      state.sysVelYaw = 0;
      state.sysVelPitch = 0;

      var ids = activePointerIds();
      if (ids.length === 1) {
        state.isDragging = true;
        state.lastPointerX = e.clientX;
        state.lastPointerY = e.clientY;
        state.lastDragTs = performance.now();
        canvas.classList.add('is-dragging');
      } else if (ids.length === 2) {
        var p1 = state.pointers[ids[0]];
        var p2 = state.pointers[ids[1]];
        state.pinchStartDist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        state.pinchStartZoom = state.mode === 'globe' ? state.zoom : state.sysZoom;
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!state.pointers[e.pointerId]) return;
      state.pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = activePointerIds();

      if (ids.length >= 2) {
        var p1 = state.pointers[ids[0]];
        var p2 = state.pointers[ids[1]];
        var dist = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
        var nextZoom = state.pinchStartZoom * (dist / state.pinchStartDist);
        if (state.mode === 'globe') {
          state.zoom = clamp(nextZoom, ZOOM_MIN, ZOOM_MAX);
        } else {
          state.sysZoom = clamp(nextZoom, SYS_ZOOM_MIN, SYS_ZOOM_MAX);
        }
        renderFrame(false);
        return;
      }

      if (!state.isDragging) return;
      var dx = e.clientX - state.lastPointerX;
      var dy = e.clientY - state.lastPointerY;
      var now = performance.now();
      var dt = Math.max(0.008, (now - state.lastDragTs) / 1000);
      state.lastPointerX = e.clientX;
      state.lastPointerY = e.clientY;
      state.lastDragTs = now;

      if (state.mode === 'globe') {
        var sens = 0.28 / Math.max(0.6, state.zoom);
        var dLon = -dx * sens;
        var dLat = dy * sens;
        state.viewLon = normalizeLon180(state.viewLon + dLon);
        state.viewLat = clamp(state.viewLat + dLat, -82, 82);
        state.velLon = dLon / dt;
        state.velLat = dLat / dt;
      } else {
        var dYaw = dx * 0.0065;
        var dPitch = dy * 0.0055;
        state.sysYaw += dYaw;
        state.sysPitch = clamp(state.sysPitch + dPitch, 0.18, 1.15);
        state.sysVelYaw = dYaw / dt;
        state.sysVelPitch = dPitch / dt;
      }
      renderFrame(false);
    });

    function endPointer(e) {
      if (state.pointers[e.pointerId]) {
        delete state.pointers[e.pointerId];
      }
      var ids = activePointerIds();
      if (ids.length === 0) {
        state.isDragging = false;
        canvas.classList.remove('is-dragging');
        if (!prefersReducedMotion() && (
          (state.mode === 'globe' && (Math.abs(state.velLon) > 4 || Math.abs(state.velLat) > 4)) ||
          (state.mode === 'system' && (Math.abs(state.sysVelYaw) > 0.08 || Math.abs(state.sysVelPitch) > 0.08))
        )) {
          ensureRaf();
        } else {
          renderFrame(true);
        }
      } else if (ids.length === 1) {
        var rem = state.pointers[ids[0]];
        state.lastPointerX = rem.x;
        state.lastPointerY = rem.y;
        state.lastDragTs = performance.now();
      }
    }

    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);

    canvas.addEventListener('wheel', function (e) {
      e.preventDefault();
      var factor = e.deltaY < 0 ? 1.12 : 0.89;
      adjustZoom(factor);
    }, { passive: false });

    document.addEventListener('keydown', handleKeyDown);
  }

  function open(ctx) {
    buildModalDom();

    if (ctx && typeof ctx === 'object') {
      if (typeof ctx.lat === 'number' && Number.isFinite(ctx.lat)) state.city.lat = ctx.lat;
      if (typeof ctx.lon === 'number' && Number.isFinite(ctx.lon)) state.city.lon = ctx.lon;
      if (typeof ctx.cityName === 'string' && ctx.cityName.trim()) state.city.cityName = ctx.cityName.trim();
      if (typeof ctx.utcOffsetSec === 'number' && Number.isFinite(ctx.utcOffsetSec)) state.city.utcOffsetSec = ctx.utcOffsetSec;
      state.baseNowMs = (typeof ctx.nowMs === 'number' && Number.isFinite(ctx.nowMs)) ? ctx.nowMs : Date.now();
    } else {
      state.baseNowMs = Date.now();
    }

    var activeEl = document.activeElement;
    if (!activeEl || activeEl === document.body || activeEl === document.documentElement) {
      state.lastTrigger = document.getElementById('solar-arc-slot');
    } else {
      state.lastTrigger = activeEl;
    }
    state.isOpen = true;
    state.viewLon = normalizeLon180(state.city.lon);
    state.viewLat = clamp(state.city.lat * 0.62, -65, 65);
    state.velLon = 0;
    state.velLat = 0;
    state.targetLon = null;
    state.targetLat = null;
    state.isPlaying = false;
    state.timeOffsetMin = 0;
    els.slider.value = '0';
    syncPlayButton();
    syncModeButtons();

    els.modal.classList.remove('hidden');
    document.body.classList.add('astro-modal-open');

    var themeMetaOpen = document.querySelector('meta[name="theme-color"]');
    if (themeMetaOpen) {
      if (state.savedThemeColor === null) {
        state.savedThemeColor = themeMetaOpen.getAttribute('content') || '#0f172a';
      }
      var isLight = document.documentElement.getAttribute('data-theme') === 'light';
      var modalHeaderColor = isLight ? '#ffffff' : '#0f172a';
      themeMetaOpen.setAttribute('content', modalHeaderColor);
    }

    if (typeof ResizeObserver === 'function') {
      if (!state.resizeObserver) {
        state.resizeObserver = new ResizeObserver(function () {
          if (!state.isOpen || state.resizeRafId) return;
          state.resizeRafId = requestAnimationFrame(function () {
            state.resizeRafId = 0;
            if (!state.isOpen) return;
            renderFrame(false);
            scheduleSettleRender();
          });
        });
      }
      state.resizeObserver.observe(els.stage);
    }

    ensureTexturesLoaded();
    requestAnimationFrame(function () {
      if (!state.isOpen) return;
      renderFrame(true);
      els.closeBtn.focus();
    });
  }

  function close() {
    if (!state.isOpen || !els.modal) return;
    state.isOpen = false;
    state.isPlaying = false;
    state.isDragging = false;
    state.pointers = Object.create(null);
    if (els.canvas) els.canvas.classList.remove('is-dragging');
    stopRaf();
    if (state.resizeRafId) {
      cancelAnimationFrame(state.resizeRafId);
      state.resizeRafId = 0;
    }
    if (state.resizeObserver) {
      state.resizeObserver.disconnect();
    }
    if (state.settleTimer) {
      clearTimeout(state.settleTimer);
      state.settleTimer = 0;
    }
    syncPlayButton();
    els.modal.classList.add('hidden');
    document.body.classList.remove('astro-modal-open');

    if (state.savedThemeColor !== null) {
      var themeMetaClose = document.querySelector('meta[name="theme-color"]');
      if (themeMetaClose) {
        themeMetaClose.setAttribute('content', state.savedThemeColor);
      }
      state.savedThemeColor = null;
    }

    var trigger = state.lastTrigger;
    state.lastTrigger = null;
    if (!trigger || trigger === document.body || trigger === document.documentElement || !document.contains(trigger)) {
      trigger = document.getElementById('solar-arc-slot');
    }
    if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  }

  function isOpen() {
    return state.isOpen;
  }

  function setMode(mode) {
    var next = mode === 'system' ? 'system' : 'globe';
    if (state.mode === next) return;
    state.mode = next;
    state.velLon = 0;
    state.velLat = 0;
    state.sysVelYaw = 0;
    state.sysVelPitch = 0;
    syncModeButtons();
    if (state.isOpen) renderFrame(true);
  }

  function setTimeOffsetMin(min) {
    var n = Number(min);
    if (!Number.isFinite(n)) n = 0;
    state.timeOffsetMin = clamp(n, -1440, 1440);
    if (els.slider) els.slider.value = String(Math.round(state.timeOffsetMin));
    if (state.isOpen) renderFrame(false);
    scheduleSettleRender();
  }

  window.SkyCast.AstroMap = {
    open: open,
    close: close,
    isOpen: isOpen,
    setMode: setMode,
    setTimeOffsetMin: setTimeOffsetMin
  };
})();
