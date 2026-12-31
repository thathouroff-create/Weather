(function () {
  'use strict';

  var Core = window.SkyCast.Core;
  var Icons = window.SkyCast.Icons;
  var Storage = window.SkyCast.Storage;
  var Api = window.SkyCast.Api;
  var Chart = window.SkyCast.Chart;

  var DEFAULT_CITY = { name: 'Москва', country: 'Россия', lat: 55.7558, lon: 37.6173 };
  var ALLOWED_AQI_BADGES = ['badge-good', 'badge-fair', 'badge-moderate', 'badge-poor', 'badge-hazardous', 'badge-neutral'];

  var state = {
    weather: null,
    aqi: null,
    city: null,
    pendingCity: null,
    pendingQuery: '',
    selectedDayIndex: 0,
    selectedHourIndex: 0,
    chartMode: 'daily',
    forecastRange: '6d',
    monthlyForecast: null,
    monthlyLoading: false,
    monthlyReqId: 0,
    monthlyAbort: null,
    modelsAbort: null,
    modelsReqId: 0,
    modelsOpen: false,
    modelsConsensus: null,
    modelsLoading: false,
    modelsError: '',
    solarTimer: 0,
    lastSolarSig: '',
    compareOpen: false,
    favSnapshots: {},
    favLastFetchedAt: 0,
    favFetching: false,
    isLocating: false,
    isOfflineData: false,
    cachedAt: 0,
    searchResults: [],
    searchIdx: -1,
    searchTimer: 0,
    weatherReqId: 0,
    searchReqId: 0,
    weatherAbort: null,
    searchAbort: null,
    favAbort: null,
    swReg: null,
    lastSwCheckAt: 0,
    radarLoadPromise: null,
    deferredInstallPrompt: null,
    waitingWorker: null,
    reloadingForSw: false,
    aqiAnim: null,
    aqiOpen: false,
    lastModalTrigger: null,
    isRefreshing: false
  };

  function $(id) {
    return document.getElementById(id);
  }

  function prefersReducedMotion() {
    if (typeof Core.prefersReducedMotion === 'function') {
      return Core.prefersReducedMotion();
    }
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isStandaloneMode() {
    var mq = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return Boolean(mq || window.navigator.standalone === true);
  }

  function showToast(message, actionLabel, onAction) {
    var region = $('toast-region');
    if (!region) return;
    while (region.children.length >= 2) {
      var toRemove = null;
      for (var i = 0; i < region.children.length; i++) {
        if (!region.children[i].querySelector('button')) {
          toRemove = region.children[i];
          break;
        }
      }
      if (!toRemove) toRemove = region.firstElementChild;
      if (toRemove) toRemove.remove();
      else break;
    }

    var box = document.createElement('div');
    box.className = 'toast';

    var text = document.createElement('span');
    text.textContent = message;
    box.appendChild(text);

    if (actionLabel && typeof onAction === 'function') {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = actionLabel;
      btn.addEventListener('click', function () {
        box.remove();
        onAction();
      });
      box.appendChild(btn);
    }

    region.appendChild(box);
    setTimeout(function () {
      if (box.parentNode === region) box.remove();
    }, actionLabel ? 9000 : 4000);
  }

  function showLoader() {
    $('loader').classList.remove('hidden');
    $('loader').setAttribute('aria-busy', 'true');
    $('main-content').classList.add('hidden');
    $('error-container').classList.add('hidden');
  }

  function hideLoader() {
    $('loader').classList.add('hidden');
    $('loader').setAttribute('aria-busy', 'false');
    $('main-content').classList.remove('hidden');
  }

  function showError(msg) {
    $('loader').classList.add('hidden');
    $('loader').setAttribute('aria-busy', 'false');
    $('main-content').classList.add('hidden');
    $('error-container').classList.remove('hidden');
    $('error-message').textContent = msg || 'Проверьте подключение к интернету';
  }

  function updateOfflineBanner() {
    var banner = $('offline-banner');
    if (!state.isOfflineData) {
      banner.classList.add('hidden');
      return;
    }
    var timeText = state.cachedAt ? Core.formatClockFromTimestamp(state.cachedAt) : '—';
    $('offline-banner-time').textContent = 'Показаны сохранённые данные от ' + timeText;
    banner.classList.remove('hidden');
  }

  function setRefreshingUI(active) {
    state.isRefreshing = Boolean(active);
    var btn = $('refresh-btn');
    if (!btn) return;
    btn.classList.toggle('is-spinning', state.isRefreshing);
    btn.setAttribute('aria-busy', state.isRefreshing ? 'true' : 'false');
  }

  function applyTheme(theme) {
    var safeTheme = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', safeTheme);
    var btn = $('theme-toggle');
    var icon = $('theme-icon');
    var isDark = safeTheme === 'dark';
    icon.replaceChildren(Icons.createUiIcon(isDark ? 'sun' : 'moon', 18));
    btn.title = isDark ? 'Светлая тема' : 'Тёмная тема';
    btn.setAttribute('aria-label', isDark ? 'Переключить на светлую тему' : 'Переключить на тёмную тему');
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0f172a' : '#dbeafe');
    }
  }

  function syncFavoriteButton() {
    var btn = $('favorite-btn');
    var active = state.city ? Storage.isFavorite(state.city) : false;
    btn.replaceChildren(Icons.createUiIcon(active ? 'star-filled' : 'star-outline', 20));
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    btn.setAttribute('aria-label', active ? 'Удалить из избранного' : 'Добавить в избранное');
    btn.title = active ? 'Убрать из избранного' : 'В избранное';
  }

  function syncAlertsButton() {
    var btn = $('alerts-btn');
    var slot = $('alerts-icon');
    if (!btn || !slot) return;
    var enabled = Boolean(Storage.getSettings().alertsEnabled);
    btn.classList.toggle('is-alerts-on', enabled);
    btn.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    btn.setAttribute('aria-label', enabled ? 'Выключить оповещения о резкой погоде' : 'Включить оповещения о резкой погоде');
    btn.title = enabled ? 'Оповещения включены' : 'Включить оповещения';
    slot.replaceChildren(Icons.createUiIcon(enabled ? 'bell' : 'bell-off', 18));
  }

  function maybeNotifyCriticalAlerts(weather, aqi) {
    if (!weather || !Storage.getSettings().alertsEnabled) return;
    if (typeof Notification !== 'function' || Notification.permission !== 'granted') return;
    if (typeof Core.detectCriticalAlerts !== 'function') return;
    var alerts = Core.detectCriticalAlerts(weather, aqi);
    if (!alerts.length) return;
    var cityKey = weather.city ? Core.coordKey(weather.city.lat, weather.city.lon) : '';
    var sig = cityKey + '|' + alerts.map(function (a) { return a.code; }).join(',');
    var meta = Storage.getMeta();
    var now = Date.now();
    if (meta.lastAlertSig === sig && (now - meta.lastAlertAt) < 6 * 60 * 60 * 1000) {
      return;
    }
    var cityName = (weather.city && weather.city.name) ? weather.city.name : 'Погода';
    var title = 'SkyCast · ' + cityName + ': ' + alerts[0].title;
    var body = alerts.map(function (a) { return a.body; }).join(' ');
    try {
      new Notification(title, { body: body, tag: 'skycast-alert' });
      Storage.saveMeta({ lastAlertSig: sig, lastAlertAt: now });
    } catch (e) {
      // ignore notification constructor failures
    }
  }

  function getFavoriteSnapshot(city) {
    if (!city) return null;
    var key = Core.coordKey(city.lat, city.lon);
    if (key && state.favSnapshots[key]) return state.favSnapshots[key];
    var cached = Storage.getCachedWeather(key);
    if (cached && cached.weather && cached.weather.current) {
      return {
        temp: cached.weather.current.temp,
        weatherCode: cached.weather.current.weatherCode,
        isDay: cached.weather.current.isDay,
        windSpeedMs: cached.weather.current.windSpeedMs,
        t: cached.t || 0
      };
    }
    return null;
  }

  function renderFavoritesCompare() {
    var box = $('favorites-compare');
    if (!box) return;
    var favs = Storage.getFavorites();
    box.replaceChildren();
    if (!state.compareOpen || favs.length < 2) {
      box.classList.add('hidden');
      return;
    }

    favs.forEach(function (city, idx) {
      var snap = getFavoriteSnapshot(city);
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'compare-card';
      if (state.city && Storage.citiesMatch(state.city, city)) {
        btn.classList.add('active');
      }
      btn.dataset.index = String(idx);

      var top = document.createElement('div');
      top.className = 'compare-card-top';

      var nameEl = document.createElement('span');
      nameEl.className = 'compare-city';
      nameEl.textContent = city.name;
      top.appendChild(nameEl);

      if (snap) {
        var meta = Core.getWmoMeta(snap.weatherCode, snap.isDay);
        var iconWrap = document.createElement('div');
        iconWrap.className = 'compare-icon';
        iconWrap.appendChild(Icons.createWeatherIcon(meta.icon, ''));
        top.appendChild(iconWrap);
      }

      var tempEl = document.createElement('div');
      tempEl.className = 'compare-temp';
      var t = snap ? Core.convertTemp(snap.temp) : null;
      tempEl.textContent = t === null ? '—°' : t + '°';

      var subEl = document.createElement('div');
      subEl.className = 'compare-meta';
      if (snap) {
        var wMeta = Core.getWmoMeta(snap.weatherCode, snap.isDay);
        var wSpd = Core.convertWind(snap.windSpeedMs);
        subEl.textContent = wMeta.desc + (wSpd !== null ? (' · ' + wSpd + ' ' + Core.windUnit()) : '');
      } else {
        subEl.textContent = city.country || 'Нажмите для загрузки';
      }

      btn.appendChild(top);
      btn.appendChild(tempEl);
      btn.appendChild(subEl);
      box.appendChild(btn);
    });

    box.classList.remove('hidden');
  }

  function renderSwipeDots() {
    var dots = $('swipe-dots');
    if (!dots) return;
    var favs = Storage.getFavorites();
    dots.replaceChildren();
    if (favs.length < 2) {
      dots.classList.add('hidden');
      return;
    }
    favs.forEach(function (city) {
      var dot = document.createElement('span');
      dot.className = 'swipe-dot';
      if (state.city && Storage.citiesMatch(state.city, city)) {
        dot.classList.add('active');
      }
      dots.appendChild(dot);
    });
    dots.classList.remove('hidden');
  }

  function pruneFavSnapshots(favs) {
    var activeKeys = Object.create(null);
    favs.forEach(function (c) {
      activeKeys[Core.coordKey(c.lat, c.lon)] = true;
    });
    if (state.city) {
      activeKeys[Core.coordKey(state.city.lat, state.city.lon)] = true;
    }
    Object.keys(state.favSnapshots).forEach(function (k) {
      if (!activeKeys[k]) delete state.favSnapshots[k];
    });
  }

  function refreshFavoriteSnapshots(force) {
    var favs = Storage.getFavorites();
    pruneFavSnapshots(favs);
    if (!favs.length || !Api.fetchCurrentBatch) return;
    if (state.favFetching && !force) return;
    var now = Date.now();
    if (!force && now - state.favLastFetchedAt < 5 * 60 * 1000) return;

    var stale = favs.filter(function (c) {
      var snap = getFavoriteSnapshot(c);
      return !snap || (now - (snap.t || 0) > 10 * 60 * 1000);
    });
    if (!stale.length) return;

    if (state.favAbort) state.favAbort.abort();
    var controller = new AbortController();
    state.favAbort = controller;
    state.favFetching = true;

    Api.fetchCurrentBatch(stale, { signal: controller.signal, force: Boolean(force) }).then(function (results) {
      if (state.favAbort !== controller) return;
      state.favLastFetchedAt = Date.now();
      if (!Array.isArray(results)) return;
      var currentFavs = Storage.getFavorites();
      var updated = false;
      stale.forEach(function (city, idx) {
        if (!results[idx]) return;
        var stillFavorite = currentFavs.some(function (f) {
          return Storage.citiesMatch(f, city);
        });
        if (stillFavorite) {
          state.favSnapshots[Core.coordKey(city.lat, city.lon)] = results[idx];
          updated = true;
        }
      });
      if (updated) {
        renderFavorites();
        renderFavoritesCompare();
      }
    }).catch(function () {}).finally(function () {
      if (state.favAbort === controller) {
        state.favFetching = false;
        state.favAbort = null;
      }
    });
  }

  function renderFavorites() {
    var bar = $('favorites-bar');
    var favs = Storage.getFavorites();
    bar.replaceChildren();
    if (!favs.length) {
      bar.classList.add('hidden');
      state.compareOpen = false;
      renderFavoritesCompare();
      renderSwipeDots();
      return;
    }

    favs.forEach(function (city, idx) {
      var snap = getFavoriteSnapshot(city);
      var chip = document.createElement('div');
      chip.className = 'favorite-chip';
      if (state.city && Storage.citiesMatch(state.city, city)) {
        chip.classList.add('active');
      }

      var openBtn = document.createElement('button');
      openBtn.type = 'button';
      openBtn.className = 'favorite-open';
      openBtn.dataset.action = 'open';
      openBtn.dataset.index = String(idx);

      if (snap) {
        var meta = Core.getWmoMeta(snap.weatherCode, snap.isDay);
        var miniIcon = document.createElement('span');
        miniIcon.className = 'fav-mini-icon';
        miniIcon.appendChild(Icons.createWeatherIcon(meta.icon, ''));
        openBtn.appendChild(miniIcon);
      }

      var nameNode = document.createElement('span');
      nameNode.textContent = city.name;
      openBtn.appendChild(nameNode);

      if (snap) {
        var tVal = Core.convertTemp(snap.temp);
        if (tVal !== null) {
          var tSpan = document.createElement('span');
          tSpan.className = 'fav-mini-temp';
          tSpan.textContent = tVal + '°';
          openBtn.appendChild(tSpan);
        }
      }

      var removeBtn = document.createElement('button');
      removeBtn.type = 'button';
      removeBtn.className = 'favorite-remove';
      removeBtn.dataset.action = 'remove';
      removeBtn.dataset.index = String(idx);
      removeBtn.setAttribute('aria-label', 'Удалить ' + city.name + ' из избранного');
      removeBtn.textContent = '×';

      chip.appendChild(openBtn);
      chip.appendChild(removeBtn);
      bar.appendChild(chip);
    });

    if (favs.length >= 2) {
      var cmpBtn = document.createElement('button');
      cmpBtn.type = 'button';
      cmpBtn.id = 'compare-toggle';
      cmpBtn.className = 'fav-compare-btn';
      cmpBtn.dataset.action = 'compare';
      cmpBtn.setAttribute('aria-expanded', state.compareOpen ? 'true' : 'false');
      cmpBtn.appendChild(Icons.createUiIcon('compare', 14));
      cmpBtn.appendChild(document.createTextNode('Сравнить'));
      bar.appendChild(cmpBtn);
    } else {
      state.compareOpen = false;
    }

    bar.classList.remove('hidden');
    renderFavoritesCompare();
    renderSwipeDots();
  }

  function renderAqi(aqi) {
    if (state.aqiAnim) {
      state.aqiAnim.cancel();
      state.aqiAnim = null;
    }
    var valEl = $('aqi-val');
    var textEl = $('aqi-text');
    var adviceEl = $('aqi-advice');
    var gridEl = $('aqi-grid');
    gridEl.replaceChildren();

    if (!aqi || !Array.isArray(aqi.components)) {
      valEl.textContent = '—';
      textEl.textContent = 'Нет данных';
      textEl.className = 'aqi-badge badge-neutral';
      adviceEl.textContent = '';
      adviceEl.classList.add('hidden');
      var empty = document.createElement('p');
      empty.className = 'aqi-empty';
      empty.textContent = 'Данные о качестве воздуха сейчас недоступны.';
      gridEl.appendChild(empty);
      renderAqiTrend(null);
      renderPollen(null);
      return;
    }

    var safeAqiBadge = ALLOWED_AQI_BADGES.indexOf(aqi.badgeClass) !== -1 ? aqi.badgeClass : 'badge-neutral';
    valEl.textContent = String(aqi.europeanAqi);
    textEl.textContent = aqi.label || '—';
    textEl.className = 'aqi-badge ' + safeAqiBadge;

    if (aqi.advice) {
      adviceEl.textContent = aqi.advice;
      adviceEl.classList.remove('hidden');
    } else {
      adviceEl.classList.add('hidden');
    }

    if (!aqi.components.length) {
      var none = document.createElement('p');
      none.className = 'aqi-empty';
      none.textContent = 'Детализация по компонентам отсутствует.';
      gridEl.appendChild(none);
      renderAqiTrend(aqi);
      renderPollen(aqi);
      return;
    }

    aqi.components.forEach(function (comp) {
      var card = document.createElement('div');
      card.className = 'aqi-component';

      var top = document.createElement('div');
      top.className = 'aqi-component-top';

      var titleWrap = document.createElement('div');
      titleWrap.className = 'aqi-component-title-wrap';

      var nameEl = document.createElement('span');
      nameEl.className = 'aqi-component-name';
      nameEl.textContent = comp.label;

      var subEl = document.createElement('span');
      subEl.className = 'aqi-component-sub';
      subEl.textContent = comp.title || '';

      titleWrap.appendChild(nameEl);
      titleWrap.appendChild(subEl);

      var badge = document.createElement('span');
      var safeCompBadge = ALLOWED_AQI_BADGES.indexOf(comp.badgeClass) !== -1 ? comp.badgeClass : 'badge-neutral';
      badge.className = 'aqi-badge ' + safeCompBadge;
      badge.textContent = comp.statusLabel || '—';

      top.appendChild(titleWrap);
      top.appendChild(badge);

      var nums = document.createElement('div');
      nums.className = 'aqi-component-nums';

      var valSpan = document.createElement('span');
      valSpan.className = 'aqi-component-value';
      valSpan.textContent = comp.value + ' ' + comp.unit;

      var normSpan = document.createElement('span');
      normSpan.className = 'aqi-component-norm';
      normSpan.textContent = comp.normMax !== null ? ('норма ≤ ' + comp.normMax) : '';

      nums.appendChild(valSpan);
      nums.appendChild(normSpan);

      var meter = document.createElement('div');
      meter.className = 'aqi-meter aqi-lvl-' + Math.max(1, Math.min(5, Number(comp.level) || 1));
      meter.setAttribute('aria-hidden', 'true');
      for (var seg = 0; seg < 5; seg++) {
        var segEl = document.createElement('span');
        segEl.className = 'aqi-seg';
        meter.appendChild(segEl);
      }

      var hint = document.createElement('p');
      hint.className = 'aqi-component-hint';
      hint.textContent = comp.hint || '';

      card.appendChild(top);
      card.appendChild(nums);
      card.appendChild(meter);
      card.appendChild(hint);
      gridEl.appendChild(card);
    });

    renderAqiTrend(aqi);
    renderPollen(aqi);
  }

  function renderAqiTrend(aqi) {
    var wrap = $('aqi-trend-wrap');
    var canvas = $('aqi-trend-canvas');
    if (!wrap || !canvas) return;
    var trend = (aqi && Array.isArray(aqi.hourlyTrend)) ? aqi.hourlyTrend : [];
    if (trend.length < 2) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');
    if (!state.aqiOpen) return;

    requestAnimationFrame(function () {
      if (!state.aqiOpen) return;
      var rect = canvas.getBoundingClientRect();
      var w = Math.floor(rect.width);
      var h = Math.floor(rect.height);
      if (w < 40 || h < 20) return;

      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      var ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      var isDark = Storage.getSettings().theme !== 'light';
      var vals = trend.map(function (pt) {
        if (typeof pt.aqi === 'number' && Number.isFinite(pt.aqi)) return pt.aqi;
        if (typeof pt.pm2_5 === 'number' && Number.isFinite(pt.pm2_5)) return pt.pm2_5;
        return 0;
      });
      var mn = Math.min.apply(null, vals);
      var mx = Math.max.apply(null, vals);
      var range = Math.max(mx - mn, 1);

      var padL = 8;
      var padR = 8;
      var padT = 10;
      var padB = 16;
      var plotW = Math.max(10, w - padL - padR);
      var plotH = Math.max(10, h - padT - padB);

      var pts = vals.map(function (v, idx) {
        var x = padL + (plotW * idx) / Math.max(1, vals.length - 1);
        var y = padT + plotH - ((v - mn) / range) * plotH;
        return { x: x, y: y, v: v, label: trend[idx].label || '' };
      });

      ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.22)' : 'rgba(15, 23, 42, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, padT + plotH);
      ctx.lineTo(w - padR, padT + plotH);
      ctx.stroke();

      var lineColor = isDark ? '#38bdf8' : '#0284c7';
      ctx.fillStyle = isDark ? 'rgba(56, 189, 248, 0.16)' : 'rgba(2, 132, 199, 0.14)';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, padT + plotH);
      for (var i = 0; i < pts.length; i++) {
        ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.lineTo(pts[pts.length - 1].x, padT + plotH);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var j = 0; j < pts.length; j++) {
        if (j === 0) ctx.moveTo(pts[j].x, pts[j].y);
        else ctx.lineTo(pts[j].x, pts[j].y);
      }
      ctx.stroke();

      ctx.fillStyle = lineColor;
      pts.forEach(function (pt, idx) {
        if (idx === 0 || idx === pts.length - 1 || pt.v === mx) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      ctx.font = '600 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = isDark ? '#cbd5e1' : '#334155';
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'left';
      ctx.fillText(pts[0].label + ' (' + pts[0].v + ')', padL, h - 1);
      ctx.textAlign = 'right';
      ctx.fillText(pts[pts.length - 1].label + ' (' + pts[pts.length - 1].v + ')', w - padR, h - 1);
    });
  }

  function renderPollen(aqi) {
    var box = $('pollen-section');
    if (!box) return;
    box.replaceChildren();
    if (!aqi) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    var list = Array.isArray(aqi.pollen) ? aqi.pollen : [];
    var active = list.filter(function (p) { return p && typeof p.value === 'number' && p.value > 0; });
    if (!active.length) {
      var note = document.createElement('span');
      note.textContent = 'Пыльца: сейчас вне сезона (0 зёрен/м³)';
      box.appendChild(note);
      return;
    }
    var title = document.createElement('span');
    title.className = 'pollen-title';
    title.textContent = 'Пыльца:';
    box.appendChild(title);
    active.forEach(function (p) {
      var badge = document.createElement('span');
      var safeCls = ALLOWED_AQI_BADGES.indexOf(p.badgeClass) !== -1 ? p.badgeClass : 'badge-neutral';
      badge.className = 'pollen-badge ' + safeCls;
      badge.textContent = p.label + ' ' + p.value;
      box.appendChild(badge);
    });
  }

  function getActiveDailyList() {
    if (state.forecastRange === '30d' && state.monthlyForecast && Array.isArray(state.monthlyForecast.days) && state.monthlyForecast.days.length) {
      return state.monthlyForecast.days;
    }
    return (state.weather && Array.isArray(state.weather.daily)) ? state.weather.daily : [];
  }

  function updateSolarLive() {
    if (document.hidden) return;
    if (!state.weather || !state.weather.current) return;
    var cur = state.weather.current;
    var city = state.weather.city || {};
    var hList = state.weather.hourly24 && state.weather.hourly24.length ? state.weather.hourly24 : null;
    var isScrubbed = Boolean(state.chartMode === 'hourly' && state.selectedHourIndex > 0 && hList && hList[state.selectedHourIndex]);
    var targetTimeIso = isScrubbed
      ? (hList[state.selectedHourIndex].timeIso || Core.getCityNowIso(city.utcOffsetSec, cur.timeIso))
      : Core.getCityNowIso(city.utcOffsetSec, cur.timeIso);

    var targetDate = typeof targetTimeIso === 'string' ? targetTimeIso.slice(0, 10) : '';
    var matchedDay = null;
    if (targetDate && Array.isArray(state.weather.daily)) {
      for (var di = 0; di < state.weather.daily.length; di++) {
        if (state.weather.daily[di] && state.weather.daily[di].date === targetDate) {
          matchedDay = state.weather.daily[di];
          break;
        }
      }
    }
    var daySunrise = (matchedDay && matchedDay.sunrise) ? matchedDay.sunrise : cur.sunrise;
    var daySunset = (matchedDay && matchedDay.sunset) ? matchedDay.sunset : cur.sunset;
    var dayLengthSec = (matchedDay && typeof matchedDay.daylightSec === 'number' && Number.isFinite(matchedDay.daylightSec))
      ? matchedDay.daylightSec
      : cur.daylightSec;

    var sunInfo = Core.getSunProgress(targetTimeIso, daySunrise, daySunset, dayLengthSec, cur.daylightDeltaMin, {
      lat: city.lat,
      lon: city.lon,
      utcOffsetSec: city.utcOffsetSec,
      daily: state.weather.daily
    });

    var sunRow = $('sunrise-sunset-row');
    if (sunRow) {
      sunRow.classList.toggle('hidden', sunInfo.polarState === 'polar-night' || sunInfo.polarState === 'polar-day');
    }
    $('sunrise').textContent = sunInfo.sunriseLabel || Core.extractHHMM(daySunrise);
    $('sunset').textContent = sunInfo.sunsetLabel || Core.extractHHMM(daySunset);

    var solarSlot = $('solar-arc-slot');
    if (solarSlot && Icons.createSolarArc) {
      var sig = targetTimeIso + '|' + sunInfo.polarState + '|' + (isScrubbed ? '1' : '0');
      if (sig !== state.lastSolarSig || !solarSlot.firstChild) {
        state.lastSolarSig = sig;
        solarSlot.replaceChildren(Icons.createSolarArc(sunInfo));
      }
      var tipParts = [];
      if (typeof sunInfo.altitudeDeg === 'number' && Number.isFinite(sunInfo.altitudeDeg)) {
        tipParts.push('Высота: ' + (sunInfo.altitudeDeg > 0 ? '+' : '') + sunInfo.altitudeDeg + '°');
      }
      if (typeof sunInfo.azimuthDeg === 'number' && Number.isFinite(sunInfo.azimuthDeg)) {
        tipParts.push('Азимут: ' + Math.round(sunInfo.azimuthDeg) + '° (' + sunInfo.compassRu + ')');
      }
      if (typeof sunInfo.noonAltitudeDeg === 'number' && Number.isFinite(sunInfo.noonAltitudeDeg)) {
        tipParts.push('Полдень: ' + (sunInfo.noonAltitudeDeg > 0 ? '+' : '') + sunInfo.noonAltitudeDeg + '°');
      }
      if (typeof sunInfo.midnightAltitudeDeg === 'number' && Number.isFinite(sunInfo.midnightAltitudeDeg)) {
        tipParts.push('Полночь: ' + (sunInfo.midnightAltitudeDeg > 0 ? '+' : '') + sunInfo.midnightAltitudeDeg + '°');
      }
      solarSlot.title = tipParts.join(' · ');
    }

    var solarLiveMeta = $('solar-live-meta');
    if (solarLiveMeta) {
      solarLiveMeta.replaceChildren();
      var hasClock = Boolean(sunInfo.cityClockLabel && sunInfo.cityClockLabel !== '—');
      if (hasClock) {
        var clockSpan = document.createElement('span');
        clockSpan.className = 'solar-local-time';
        clockSpan.textContent = (isScrubbed ? 'Прогноз ' : 'Местное ') + sunInfo.cityClockLabel;
        solarLiveMeta.appendChild(clockSpan);
      }
      var metaParts = [];
      if (typeof sunInfo.altitudeDeg === 'number' && Number.isFinite(sunInfo.altitudeDeg)) {
        var altRound = Math.round(sunInfo.altitudeDeg);
        var altStr = altRound > 0 ? ('+' + altRound + '°') : (altRound < 0 ? ('−' + Math.abs(altRound) + '°') : '0°');
        metaParts.push('Солнце ' + altStr);
      }
      if (sunInfo.compassRu && typeof sunInfo.azimuthDeg === 'number' && Number.isFinite(sunInfo.azimuthDeg)) {
        metaParts.push(sunInfo.compassRu + ' (' + Math.round(sunInfo.azimuthDeg) + '°)');
      }
      if (sunInfo.twilightLabelRu) {
        metaParts.push(sunInfo.twilightLabelRu);
      }
      if (metaParts.length) {
        solarLiveMeta.appendChild(document.createTextNode((hasClock ? ' · ' : '') + metaParts.join(' · ')));
      }
      if (isScrubbed) {
        var resetBtn = document.createElement('button');
        resetBtn.id = 'solar-live-reset';
        resetBtn.type = 'button';
        resetBtn.className = 'solar-live-reset';
        resetBtn.textContent = 'Сейчас';
        resetBtn.setAttribute('aria-label', 'Вернуть сферу Солнца к текущему времени');
        resetBtn.addEventListener('click', function () {
          selectHour(0);
        });
        solarLiveMeta.appendChild(resetBtn);
      }
    }

    var astroSum = $('astro-summary');
    if (astroSum) {
      astroSum.textContent = sunInfo.summaryLabel || '';
    }
  }

  function updateChartReadout(idx) {
    var readout = $('chart-readout');
    var list = state.chartMode === 'monthly'
      ? ((state.monthlyForecast && state.monthlyForecast.days && state.monthlyForecast.days.length)
        ? state.monthlyForecast.days
        : (state.weather ? state.weather.daily : []))
      : (state.weather ? state.weather.daily : []);
    if (!readout || !list || !list.length) return;
    var safeIdx = Math.max(0, Math.min(list.length - 1, idx));
    var d = list[safeIdx];
    var tMax = Core.convertTemp(d.tempMax);
    var tMin = Core.convertTemp(d.tempMin);
    var wmo = Core.getWmoMeta(d.weatherCode, true);
    var parts = [
      Core.formatDailyCardTitle(d.date, safeIdx),
      wmo.desc,
      'днём ' + (tMax === null ? '—°' : tMax + '°'),
      'ночью ' + (tMin === null ? '—°' : tMin + '°')
    ];
    if (d.precipProb !== null) parts.push('осадки ' + d.precipProb + '%');
    if (d.uvMax !== null) parts.push('УФ ' + Math.round(d.uvMax * 10) / 10);
    if (d.source === 'ensemble') parts.push('прогноз ансамбля');
    readout.textContent = parts.join('  ·  ');
  }

  function updateHourlyReadout(idx) {
    var readout = $('chart-readout');
    var list = state.weather && (state.weather.hourly24 && state.weather.hourly24.length ? state.weather.hourly24 : state.weather.hourly);
    if (!readout || !list || !list.length) return;
    var safeIdx = Math.max(0, Math.min(list.length - 1, idx));
    var h = list[safeIdx];
    var ht = Core.convertTemp(h.temp);
    var wmo = Core.getWmoMeta(h.weatherCode, h.isDay);
    var parts = [
      h.label,
      wmo.desc,
      ht === null ? '—°' : ht + '°'
    ];
    if (h.precipProb !== null) {
      var pTxt = 'осадки ' + h.precipProb + '%';
      if (h.precipMm !== null && h.precipMm > 0) pTxt += ' (' + h.precipMm + ' мм)';
      parts.push(pTxt);
    }
    if (h.windSpeedMs !== null) {
      parts.push('ветер ' + Core.convertWind(h.windSpeedMs) + ' ' + Core.windUnit());
    }
    readout.textContent = parts.join('  ·  ');
  }

  function renderDayBreakdown(idx) {
    var box = $('day-breakdown');
    if (!box) return;
    var list = getActiveDailyList();
    if (!list || !list.length) {
      box.classList.add('hidden');
      box.replaceChildren();
      return;
    }
    var safeIdx = Math.max(0, Math.min(list.length - 1, idx));
    var d = list[safeIdx];
    var parts = Array.isArray(d.parts) ? d.parts : [];
    box.replaceChildren();

    var head = document.createElement('div');
    head.className = 'day-breakdown-head';

    var title = document.createElement('h3');
    title.className = 'day-breakdown-title';
    title.textContent = Core.formatDailyCardTitle(d.date, safeIdx) + (parts.length ? ' — по времени суток' : ' — детали дня');

    var meta = document.createElement('span');
    meta.className = 'day-breakdown-meta';
    var metaItems = [];
    if (d.precipSum !== null && d.precipSum > 0) metaItems.push('осадки ' + d.precipSum + ' мм');
    else if (d.precipProb !== null) metaItems.push(d.precipProb >= 10 ? 'вероятность ' + d.precipProb + '%' : 'без осадков');
    if (d.gustsMax !== null) metaItems.push('порывы до ' + Core.convertWind(d.gustsMax) + ' м/с');
    else if (d.windMax !== null) metaItems.push('ветер до ' + Core.convertWind(d.windMax) + ' м/с');
    meta.textContent = metaItems.join(' · ');

    var rightWrap = document.createElement('div');
    rightWrap.className = 'day-breakdown-right';
    rightWrap.appendChild(meta);

    var icsBtn = document.createElement('button');
    icsBtn.id = 'export-ics-btn';
    icsBtn.type = 'button';
    icsBtn.className = 'btn btn-sm day-ics-btn';
    icsBtn.setAttribute('aria-label', 'Добавить прогноз на этот день в календарь (.ics)');
    icsBtn.appendChild(Icons.createUiIcon('calendar', 14));
    icsBtn.appendChild(document.createTextNode('В календарь'));
    icsBtn.addEventListener('click', function () {
      exportDayCalendar(d);
    });
    rightWrap.appendChild(icsBtn);

    head.appendChild(title);
    head.appendChild(rightWrap);
    box.appendChild(head);

    if (parts.length) {
      var grid = document.createElement('div');
      grid.className = 'day-parts-grid';
      parts.forEach(function (p) {
        var pMeta = Core.getWmoMeta(p.weatherCode, p.isDay);
        var card = document.createElement('div');
        card.className = 'day-part-card';

        var lbl = document.createElement('span');
        lbl.className = 'day-part-label';
        lbl.textContent = p.label;

        var iconWrap = document.createElement('div');
        iconWrap.className = 'day-part-icon';
        iconWrap.appendChild(Icons.createWeatherIcon(pMeta.icon, ''));

        var tempEl = document.createElement('span');
        tempEl.className = 'day-part-temp';
        var pt = Core.convertTemp(p.temp);
        tempEl.textContent = pt === null ? '—°' : pt + '°';

        var sub = document.createElement('span');
        sub.className = 'day-part-sub';
        if (p.precipProb !== null && p.precipProb >= 15) {
          sub.textContent = 'осадки ' + p.precipProb + '%';
        } else if (p.windSpeedMs !== null) {
          sub.textContent = p.windSpeedMs + ' ' + Core.windUnit();
        } else {
          sub.textContent = pMeta.desc;
        }

        card.appendChild(lbl);
        card.appendChild(iconWrap);
        card.appendChild(tempEl);
        card.appendChild(sub);
        grid.appendChild(card);
      });
      box.appendChild(grid);
    } else {
      var dMeta = Core.getWmoMeta(d.weatherCode, true);
      var tMax = Core.convertTemp(d.tempMax);
      var tMin = Core.convertTemp(d.tempMin);
      var row = document.createElement('div');
      row.className = 'day-summary-row';

      var iconBox = document.createElement('div');
      iconBox.className = 'day-part-icon';
      iconBox.appendChild(Icons.createWeatherIcon(dMeta.icon, ''));

      var infoCol = document.createElement('div');
      infoCol.className = 'day-summary-info';

      var descEl = document.createElement('div');
      descEl.className = 'day-summary-desc';
      descEl.textContent = dMeta.desc + ' · днём ' + (tMax === null ? '—°' : tMax + '°') + ', ночью ' + (tMin === null ? '—°' : tMin + '°');

      var srcEl = document.createElement('div');
      srcEl.className = 'day-summary-source';
      srcEl.textContent = d.source === 'ensemble'
        ? 'Долгосрочный ориентир: ансамбль GFS (медиана по 31 сценарию)'
        : 'Детализированный прогноз Open-Meteo (1–16 дней)';

      infoCol.appendChild(descEl);
      infoCol.appendChild(srcEl);
      row.appendChild(iconBox);
      row.appendChild(infoCol);
      box.appendChild(row);
    }

    box.classList.remove('hidden');
  }

  function exportDayCalendar(day) {
    if (!day || typeof Core.buildDayIcs !== 'function') return;
    var city = state.city || (state.weather && state.weather.city) || DEFAULT_CITY;
    var outfit = (state.weather && Core.buildOutfitAdvice) ? Core.buildOutfitAdvice(state.weather, state.aqi) : '';
    var ics = Core.buildDayIcs(city, day, outfit);
    var blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'skycast-' + (day.date || 'forecast') + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    showToast('Событие календаря (.ics) сохранено.');
  }

  function renderModelsPanel() {
    var btn = $('models-toggle-btn');
    var panel = $('models-panel');
    if (!panel || !btn) return;
    btn.setAttribute('aria-expanded', state.modelsOpen ? 'true' : 'false');
    if (!state.modelsOpen) {
      panel.classList.add('hidden');
      return;
    }
    panel.classList.remove('hidden');
    panel.replaceChildren();

    if (state.modelsLoading) {
      var loadP = document.createElement('p');
      loadP.className = 'models-status';
      loadP.textContent = 'Загружаем консенсус моделей (ECMWF, ICON, GFS)…';
      panel.appendChild(loadP);
      return;
    }

    if (state.modelsError) {
      var errP = document.createElement('p');
      errP.className = 'models-status';
      errP.textContent = state.modelsError;
      panel.appendChild(errP);
      return;
    }

    var cons = state.modelsConsensus;
    if (!cons || !Array.isArray(cons.days) || !cons.days.length) {
      var emptyP = document.createElement('p');
      emptyP.className = 'models-status';
      emptyP.textContent = 'Данные сравнения моделей недоступны.';
      panel.appendChild(emptyP);
      return;
    }

    var dayIdx = Math.max(0, Math.min(cons.days.length - 1, Number(state.selectedDayIndex) || 0));
    var day = cons.days[dayIdx];

    var head = document.createElement('div');
    head.className = 'models-head';

    var dayMeta = document.createElement('span');
    dayMeta.className = 'models-day-meta';
    var spreadTxt = day.spreadMaxC !== null ? (' · разброс Δ ' + day.spreadMaxC + '°') : '';
    dayMeta.textContent = Core.formatDailyCardTitle(day.date, dayIdx) + spreadTxt;

    var badge = document.createElement('span');
    var conf = (cons.overall && cons.overall.confidence) || day.confidence || 'medium';
    badge.className = 'models-conf-badge conf-' + conf;
    badge.textContent = (cons.overall && cons.overall.badgeText) || 'Консенсус моделей';

    head.appendChild(dayMeta);
    head.appendChild(badge);
    panel.appendChild(head);

    var grid = document.createElement('div');
    grid.className = 'models-grid';
    day.models.forEach(function (m) {
      var card = document.createElement('div');
      card.className = 'model-card';

      var nameEl = document.createElement('span');
      nameEl.className = 'model-name';
      nameEl.textContent = m.label;

      var tempsEl = document.createElement('span');
      tempsEl.className = 'model-temps';
      var tMax = Core.convertTemp(m.tempMax);
      var tMin = Core.convertTemp(m.tempMin);
      tempsEl.textContent = (tMax === null ? '—°' : tMax + '°') + ' / ' + (tMin === null ? '—°' : tMin + '°');

      var precipEl = document.createElement('span');
      precipEl.className = 'model-precip';
      precipEl.textContent = (m.precipSum !== null && m.precipSum > 0)
        ? ('осадки ' + m.precipSum + ' мм')
        : 'без осадков';

      card.appendChild(nameEl);
      card.appendChild(tempsEl);
      card.appendChild(precipEl);
      grid.appendChild(card);
    });
    panel.appendChild(grid);
  }

  async function loadModelConsensus(force) {
    if (!state.city || !Api.fetchModelConsensus || !Core.normalizeModelConsensus) return;
    var cityKey = Core.coordKey(state.city.lat, state.city.lon);
    if (!force && state.modelsConsensus && state.modelsConsensus.key === cityKey) {
      renderModelsPanel();
      return;
    }

    var reqId = ++state.modelsReqId;
    if (state.modelsAbort) state.modelsAbort.abort();
    var controller = new AbortController();
    state.modelsAbort = controller;
    state.modelsLoading = true;
    state.modelsError = '';
    renderModelsPanel();

    try {
      var raw = await Api.fetchModelConsensus(state.city.lat, state.city.lon, {
        signal: controller.signal,
        force: Boolean(force)
      });
      if (reqId !== state.modelsReqId) return;
      var norm = Core.normalizeModelConsensus(raw);
      if (norm) norm.key = cityKey;
      state.modelsConsensus = norm;
      state.modelsLoading = false;
      state.modelsError = norm ? '' : 'Нет данных сравнения моделей.';
      renderModelsPanel();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.modelsReqId) return;
      state.modelsLoading = false;
      state.modelsError = (err && err.message) ? err.message : 'Не удалось загрузить сравнение моделей.';
      renderModelsPanel();
    }
  }

  function renderChart() {
    var tab24 = $('chart-tab-24h');
    var tab6d = $('chart-tab-6d');
    var tab30d = $('chart-tab-30d');
    var isHourly = state.chartMode === 'hourly';
    var isMonthly = state.chartMode === 'monthly';
    if (tab24) {
      tab24.classList.toggle('is-active', isHourly);
      tab24.setAttribute('aria-selected', isHourly ? 'true' : 'false');
    }
    if (tab6d) {
      tab6d.classList.toggle('is-active', !isHourly && !isMonthly);
      tab6d.setAttribute('aria-selected', (!isHourly && !isMonthly) ? 'true' : 'false');
    }
    if (tab30d) {
      tab30d.classList.toggle('is-active', isMonthly);
      tab30d.setAttribute('aria-selected', isMonthly ? 'true' : 'false');
    }
    if (!state.weather) return;
    var settings = Storage.getSettings();
    var isDark = settings.theme !== 'light';
    var canvas = $('tempChart');
    var titleEl = $('chart-title');
    var maxLbl = $('legend-max-label');
    var minLbl = $('legend-min-label');
    var minSwatch = $('legend-min-swatch');

    if (isHourly) {
      var list24 = (state.weather.hourly24 && state.weather.hourly24.length) ? state.weather.hourly24 : state.weather.hourly;
      if (state.selectedHourIndex >= list24.length) state.selectedHourIndex = 0;
      if (titleEl) titleEl.textContent = 'Почасовой график на 24 часа';
      if (maxLbl) maxLbl.textContent = 'Температура';
      if (minLbl) minLbl.textContent = 'Осадки (столбцы)';
      if (minSwatch) minSwatch.className = 'legend-swatch legend-swatch-precip';
      updateHourlyReadout(state.selectedHourIndex);
      Chart.renderHourly(canvas, list24, isDark, {
        selectedIndex: state.selectedHourIndex,
        onSelect: selectHour
      });
    } else if (isMonthly) {
      var ext = state.monthlyForecast;
      var mDays = (ext && ext.days && ext.days.length) ? ext.days : state.weather.daily;
      if (state.selectedDayIndex >= mDays.length) state.selectedDayIndex = 0;
      if (titleEl) titleEl.textContent = mDays.length > 6 ? ('Температурный тренд на ' + mDays.length + ' дней') : 'Температурный тренд на 30 дней';
      if (maxLbl) maxLbl.textContent = 'Днём (макс.)';
      if (minLbl) minLbl.textContent = 'Ночью (мин.)';
      if (minSwatch) minSwatch.className = 'legend-swatch legend-swatch-min';
      updateChartReadout(state.selectedDayIndex);
      Chart.render(canvas, mDays, isDark, {
        maxDays: 30,
        detDaysCount: ext ? ext.detDaysCount : 16,
        selectedIndex: state.selectedDayIndex,
        onSelect: selectDay
      });
    } else {
      if (state.selectedDayIndex >= state.weather.daily.length) state.selectedDayIndex = 0;
      if (titleEl) titleEl.textContent = 'Температурный тренд на 6 дней';
      if (maxLbl) maxLbl.textContent = 'Днём (макс.)';
      if (minLbl) minLbl.textContent = 'Ночью (мин.)';
      if (minSwatch) minSwatch.className = 'legend-swatch legend-swatch-min';
      updateChartReadout(state.selectedDayIndex);
      Chart.render(canvas, state.weather.daily, isDark, {
        maxDays: 6,
        selectedIndex: state.selectedDayIndex,
        onSelect: selectDay
      });
    }
  }

  function selectHour(idx) {
    var list = state.weather && ((state.weather.hourly24 && state.weather.hourly24.length) ? state.weather.hourly24 : state.weather.hourly);
    if (!list || !list.length) return;
    var clamped = Math.max(0, Math.min(list.length - 1, Number(idx) || 0));
    state.selectedHourIndex = clamped;
    updateHourlyReadout(clamped);
    updateSolarLive();
    if (state.chartMode === 'hourly') {
      Chart.setSelected(clamped);
    }
  }

  function selectDay(idx) {
    var list = getActiveDailyList();
    if (!list || !list.length) return;
    var clamped = Math.max(0, Math.min(list.length - 1, Number(idx) || 0));
    state.selectedDayIndex = clamped;
    document.querySelectorAll('#forecast-grid .daily-card').forEach(function (card, i) {
      var active = i === clamped;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderDayBreakdown(clamped);
    if (state.modelsOpen) renderModelsPanel();
    if (state.chartMode === 'daily' || state.chartMode === 'monthly') {
      updateChartReadout(clamped);
      Chart.setSelected(clamped);
    }
  }

  function renderWeather(weather, aqi) {
    var settings = Storage.getSettings();
    var isDark = settings.theme !== 'light';
    var cur = weather.current;
    var wmo = Core.getWmoMeta(cur.weatherCode, cur.isDay);

    var tempBand = Core.getTempBand(cur.temp);
    document.body.setAttribute('data-weather', wmo.effect);
    document.body.setAttribute('data-night', cur.isDay ? 'false' : 'true');
    document.body.setAttribute('data-temp-band', tempBand);
    var mainCard = $('main-card');
    mainCard.setAttribute('data-weather', wmo.effect);
    mainCard.setAttribute('data-night', cur.isDay ? 'false' : 'true');
    mainCard.setAttribute('data-temp-band', tempBand);

    $('city-name').textContent = weather.city.name;
    var metaParts = [];
    if (weather.city.country) metaParts.push(weather.city.country);
    if (cur.timeIso) metaParts.push('обновлено ' + Core.extractHHMM(cur.timeIso));
    $('city-meta').textContent = metaParts.join(' · ');

    $('current-desc').textContent = wmo.desc;
    var curTemp = Core.convertTemp(cur.temp);
    var feelsTemp = Core.convertTemp(cur.feelsLike);
    $('current-temp').textContent = curTemp === null ? '—°' : curTemp + '°';
    $('feels-like').textContent = feelsTemp === null ? '—°' : feelsTemp + '°';
    $('clouds').textContent = cur.clouds === null ? '—' : cur.clouds + '%';
    $('humidity').textContent = cur.humidity === null ? '—' : cur.humidity + '%';
    var dewEl = $('dew-point');
    if (dewEl) {
      dewEl.textContent = cur.dewPoint !== null ? ('роса ' + Core.convertTemp(cur.dewPoint) + '°') : '';
    }
    $('pressure').textContent = Core.convertPressure(cur.pressureHpa);
    var pressTrendEl = $('pressure-trend');
    if (pressTrendEl) {
      pressTrendEl.textContent = Core.formatPressureTrend(cur.pressureTrend);
      pressTrendEl.className = 'detail-sub' + (cur.pressureTrend ? (' trend-' + cur.pressureTrend) : '');
    }

    var windSpd = Core.convertWind(cur.windSpeedMs);
    $('wind-speed').textContent = windSpd === null ? '—' : String(windSpd);
    $('wind-unit').textContent = Core.windUnit();
    $('wind-dir-text').textContent = Core.windDirectionText(cur.windDeg);
    $('wind-arrow').className = 'wind-arrow wind-rot-' + Core.windRotationBucket(cur.windDeg);
    var gustsEl = $('wind-gusts');
    if (gustsEl) {
      if (cur.windGustsMs !== null && cur.windSpeedMs !== null && cur.windGustsMs >= cur.windSpeedMs + 2) {
        gustsEl.textContent = 'порывы до ' + Core.convertWind(cur.windGustsMs) + ' ' + Core.windUnit();
      } else {
        gustsEl.textContent = '';
      }
    }

    $('visibility').textContent = Core.convertVisibility(cur.visibilityM);
    $('uv-value').textContent = Core.formatUvLabel(cur.uvIndex);
    $('precip-value').textContent = cur.precipProb === null ? 'Осадки: —' : 'Осадки: ' + cur.precipProb + '%';

    updateSolarLive();
    var moonBadge = $('moon-badge');
    if (moonBadge && Core.getMoonPhase) {
      var moonInfo = Core.getMoonPhase(cur.timeIso || (weather.daily[0] && weather.daily[0].date), weather.city.utcOffsetSec);
      moonBadge.replaceChildren(
        Icons.createMoonPhaseIcon(moonInfo.phaseIndex, 14),
        document.createTextNode(moonInfo.shortRu)
      );
      moonBadge.title = moonInfo.nameRu + ' · освещённость ' + moonInfo.illumination + '%';
    }

    var briefingBox = $('weather-briefing');
    if (briefingBox && Core.buildWeatherBriefing) {
      var briefing = Core.buildWeatherBriefing(weather, aqi);
      var outfit = Core.buildOutfitAdvice ? Core.buildOutfitAdvice(weather, aqi) : '';
      var insights = Core.buildActivityInsights ? Core.buildActivityInsights(weather, aqi) : [];
      var bSum = $('briefing-summary');
      var bChips = $('briefing-chips');
      var bOutfit = $('briefing-outfit');
      var bActivity = $('activity-strip');
      bChips.replaceChildren();
      if (bOutfit) {
        if (outfit) {
          bOutfit.textContent = outfit;
          bOutfit.classList.remove('hidden');
        } else {
          bOutfit.textContent = '';
          bOutfit.classList.add('hidden');
        }
      }
      if (bActivity) {
        bActivity.replaceChildren();
        if (insights.length) {
          insights.forEach(function (ins) {
            var pill = document.createElement('div');
            pill.className = 'activity-pill tone-' + (ins.tone || 'info');
            var lbl = document.createElement('span');
            lbl.className = 'activity-label';
            lbl.textContent = ins.label;
            var det = document.createElement('span');
            det.className = 'activity-detail';
            det.textContent = ins.detail;
            pill.appendChild(lbl);
            pill.appendChild(det);
            bActivity.appendChild(pill);
          });
          bActivity.classList.remove('hidden');
        } else {
          bActivity.classList.add('hidden');
        }
      }
      if (briefing.summary || briefing.chips.length || outfit || insights.length) {
        bSum.textContent = briefing.summary;
        briefing.chips.forEach(function (ch) {
          var badge = document.createElement('span');
          badge.className = 'briefing-chip chip-' + (ch.tone || 'info');
          badge.textContent = ch.text;
          bChips.appendChild(badge);
        });
        briefingBox.classList.remove('hidden');
      } else {
        briefingBox.classList.add('hidden');
      }
    }

    var iconSlot = $('main-icon-slot');
    iconSlot.replaceChildren(Icons.createWeatherIcon(wmo.icon, wmo.desc));

    syncFavoriteButton();
    renderAqi(aqi);
    updateOfflineBanner();

    // Hourly (12 upcoming hours starting from city's current hour)
    var hourlyGrid = $('hourly-grid');
    hourlyGrid.replaceChildren();
    weather.hourly.forEach(function (h) {
      var hMeta = Core.getWmoMeta(h.weatherCode, h.isDay);
      var card = document.createElement('div');
      card.className = 'hourly-card glass';
      card.setAttribute('role', 'listitem');

      var timeEl = document.createElement('span');
      timeEl.className = 'hourly-time';
      timeEl.textContent = h.label;

      var iconWrap = document.createElement('div');
      iconWrap.className = 'hourly-icon';
      iconWrap.appendChild(Icons.createWeatherIcon(hMeta.icon, ''));

      var tempEl = document.createElement('span');
      tempEl.className = 'hourly-temp';
      var ht = Core.convertTemp(h.temp);
      tempEl.textContent = ht === null ? '—°' : ht + '°';

      card.appendChild(timeEl);
      card.appendChild(iconWrap);
      card.appendChild(tempEl);

      if (h.precipProb !== null && h.precipProb >= 15) {
        var popEl = document.createElement('span');
        popEl.className = 'hourly-precip';
        popEl.appendChild(Icons.createUiIcon('droplet', 12));
        popEl.appendChild(document.createTextNode(h.precipProb + '%'));
        card.appendChild(popEl);
      }
      hourlyGrid.appendChild(card);
    });

    // 6-day interactive cards synced with chart
    renderDailyGrid();
    hideLoader();
    renderDayBreakdown(state.selectedDayIndex);
    renderChart();
    renderFavorites();
    maybeNotifyCriticalAlerts(weather, aqi);
    setTimeout(function () {
      refreshFavoriteSnapshots(false);
    }, 350);
  }

  function renderDailyGrid() {
    var dailyGrid = $('forecast-grid');
    var isMonthly = state.forecastRange === '30d';
    var tab6 = $('forecast-tab-6d');
    var tab30 = $('forecast-tab-30d');
    if (tab6) {
      tab6.classList.toggle('is-active', !isMonthly);
      tab6.setAttribute('aria-selected', !isMonthly ? 'true' : 'false');
    }
    if (tab30) {
      tab30.classList.toggle('is-active', isMonthly);
      tab30.setAttribute('aria-selected', isMonthly ? 'true' : 'false');
    }
    if (!dailyGrid || !state.weather) return;
    var ext = state.monthlyForecast;
    var list = getActiveDailyList();

    var dailyTitle = $('daily-title');
    if (dailyTitle) {
      dailyTitle.textContent = isMonthly
        ? (list.length > 6 ? ('Прогноз на ' + list.length + ' дней') : 'Прогноз на 30 дней')
        : 'Прогноз на 6 дней';
    }

    var noteEl = $('forecast-source-note');
    if (noteEl) {
      if (isMonthly && state.monthlyLoading) {
        noteEl.textContent = 'Загружаем долгосрочный прогноз на 30 дней…';
        noteEl.classList.remove('hidden');
      } else if (isMonthly && ext && ext.totalDays > 16) {
        noteEl.textContent = 'Дни 1–' + ext.detDaysCount + ': точный прогноз Open-Meteo · Дни ' + (ext.detDaysCount + 1) + '–' + ext.totalDays + ': долгосрочный ансамбль GFS (пунктирная рамка).';
        noteEl.classList.remove('hidden');
      } else if (isMonthly && ext && ext.totalDays > 6) {
        noteEl.textContent = 'Доступно ' + ext.totalDays + ' дней точного прогноза Open-Meteo.';
        noteEl.classList.remove('hidden');
      } else {
        noteEl.textContent = '';
        noteEl.classList.add('hidden');
      }
    }

    dailyGrid.classList.toggle('is-monthly', isMonthly && list.length > 6);
    dailyGrid.replaceChildren();
    if (state.selectedDayIndex >= list.length) state.selectedDayIndex = 0;

    list.forEach(function (d, idx) {
      var dMeta = Core.getWmoMeta(d.weatherCode, true);
      var card = document.createElement('button');
      card.type = 'button';
      var isSelected = idx === state.selectedDayIndex;
      var cls = 'daily-card glass' + (isSelected ? ' is-selected' : '') + (d.source === 'ensemble' ? ' is-ensemble' : '');
      card.className = cls;
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      card.dataset.dayIndex = String(idx);

      var dateEl = document.createElement('span');
      dateEl.className = 'daily-date';
      dateEl.textContent = (isMonthly && list.length > 6)
        ? (Core.formatWeekdayShort(d.date) + ', ' + Core.formatDayShort(d.date))
        : Core.formatDailyCardTitle(d.date, idx);

      var iconWrap = document.createElement('div');
      iconWrap.className = 'daily-icon';
      iconWrap.appendChild(Icons.createWeatherIcon(dMeta.icon, ''));

      var tempEl = document.createElement('span');
      tempEl.className = 'daily-temp';
      var tMax = Core.convertTemp(d.tempMax);
      var tMin = Core.convertTemp(d.tempMin);
      tempEl.textContent = tMax === null ? '—°' : tMax + '°';

      var rangeEl = document.createElement('span');
      rangeEl.className = 'daily-range';
      rangeEl.textContent = (isMonthly && list.length > 6)
        ? (tMin === null ? '—°' : tMin + '°')
        : ('ночью ' + (tMin === null ? '—°' : tMin + '°'));

      card.appendChild(dateEl);
      card.appendChild(iconWrap);
      card.appendChild(tempEl);
      card.appendChild(rangeEl);

      if (d.precipProb !== null) {
        var popEl = document.createElement('span');
        if (d.precipProb >= 10) {
          popEl.className = 'daily-precip';
          popEl.appendChild(Icons.createUiIcon('droplet', 12));
          popEl.appendChild(document.createTextNode(d.precipProb + '%'));
        } else {
          popEl.className = 'daily-precip is-dry';
          popEl.textContent = (isMonthly && list.length > 6) ? 'Сухо' : 'Без осадков';
        }
        card.appendChild(popEl);
      }

      dailyGrid.appendChild(card);
    });
  }

  async function loadMonthlyForecast(force) {
    if (!state.city || !state.weather || !Api.fetchExtendedForecast) return;
    var key = Core.coordKey(state.city.lat, state.city.lon);
    if (!force && state.monthlyForecast && state.monthlyForecast.key === key) {
      renderDailyGrid();
      renderDayBreakdown(state.selectedDayIndex);
      renderChart();
      return;
    }

    var cachedMonthly = Storage.getCachedMonthly ? Storage.getCachedMonthly(key) : null;
    if (!force && cachedMonthly) {
      state.monthlyForecast = cachedMonthly;
      state.monthlyLoading = false;
      renderDailyGrid();
      renderDayBreakdown(state.selectedDayIndex);
      renderChart();
      return;
    }

    var reqId = ++state.monthlyReqId;
    if (state.monthlyAbort) state.monthlyAbort.abort();
    var controller = new AbortController();
    state.monthlyAbort = controller;
    state.monthlyLoading = true;
    renderDailyGrid();

    try {
      var raw = await Api.fetchExtendedForecast(state.city.lat, state.city.lon, {
        signal: controller.signal,
        force: Boolean(force)
      });
      if (reqId !== state.monthlyReqId) return;
      var norm = Core.normalizeExtendedForecast(raw.det, raw.ens, state.weather.daily);
      norm.key = key;
      state.monthlyForecast = norm;
      state.monthlyLoading = false;
      if (Storage.cacheMonthly) Storage.cacheMonthly(key, norm);
      renderDailyGrid();
      renderDayBreakdown(state.selectedDayIndex);
      renderChart();
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.monthlyReqId) return;
      state.monthlyLoading = false;
      if (cachedMonthly) {
        state.monthlyForecast = cachedMonthly;
        renderDailyGrid();
        renderDayBreakdown(state.selectedDayIndex);
        renderChart();
        showToast('Нет сети — показан сохранённый прогноз на 30 дней.');
        return;
      }
      renderDailyGrid();
      showToast((err && err.message) ? err.message : 'Не удалось загрузить прогноз на 30 дней.');
    }
  }

  function setForecastRange(range, syncChart) {
    var nextRange = range === '30d' ? '30d' : '6d';
    state.forecastRange = nextRange;
    if (nextRange === '6d') {
      if (state.monthlyAbort) {
        state.monthlyAbort.abort();
        state.monthlyAbort = null;
      }
      state.monthlyLoading = false;
      if (state.selectedDayIndex >= 6) {
        state.selectedDayIndex = 0;
      }
    }
    if (syncChart !== false) {
      state.chartMode = nextRange === '30d' ? 'monthly' : 'daily';
    }
    renderDailyGrid();
    renderDayBreakdown(state.selectedDayIndex);
    renderChart();
    updateSolarLive();
    if (nextRange === '30d') {
      loadMonthlyForecast(false);
    }
  }

  function closeAutocomplete() {
    var dd = $('autocomplete-dropdown');
    var input = $('city-input');
    dd.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    state.searchIdx = -1;
  }

  function syncAutocompleteViewport() {
    var dd = $('autocomplete-dropdown');
    if (!dd) return;
    var vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    dd.classList.toggle('is-compact-vp', vh < 480);
  }

  function highlightAutocomplete() {
    var items = $('autocomplete-dropdown').querySelectorAll('.autocomplete-item');
    var input = $('city-input');
    items.forEach(function (el, i) {
      var active = i === state.searchIdx;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (state.searchIdx >= 0 && items[state.searchIdx]) {
      input.setAttribute('aria-activedescendant', items[state.searchIdx].id);
      if (typeof items[state.searchIdx].scrollIntoView === 'function') {
        items[state.searchIdx].scrollIntoView({ block: 'nearest' });
      }
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }

  function renderAutocomplete(results) {
    var dd = $('autocomplete-dropdown');
    var input = $('city-input');
    dd.replaceChildren();
    state.searchResults = results || [];
    state.searchIdx = -1;

    if (!state.searchResults.length) {
      closeAutocomplete();
      return;
    }

    syncAutocompleteViewport();

    state.searchResults.forEach(function (city, idx) {
      var li = document.createElement('li');
      li.id = 'ac-opt-' + idx;
      li.className = 'autocomplete-item';
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      li.dataset.index = String(idx);

      var nameSpan = document.createElement('span');
      nameSpan.className = 'autocomplete-item-city';
      nameSpan.textContent = city.name;

      var subSpan = document.createElement('span');
      subSpan.className = 'autocomplete-item-country';
      var parts = [];
      if (city.state) parts.push(city.state);
      if (city.country) parts.push(city.country);
      subSpan.textContent = parts.join(', ');

      li.appendChild(nameSpan);
      li.appendChild(subSpan);
      dd.appendChild(li);
    });

    dd.classList.remove('hidden');
    input.setAttribute('aria-expanded', 'true');
    input.removeAttribute('aria-activedescendant');
  }

  function findNearestKnownCity(lat, lon, maxKm) {
    var limit = typeof maxKm === 'number' && Number.isFinite(maxKm) ? maxKm : 35;
    var candidates = [];
    Storage.getFavorites().forEach(function (c) { candidates.push(c); });
    if (Storage.getAllCachedCities) {
      Storage.getAllCachedCities().forEach(function (c) { candidates.push(c); });
    }
    candidates.push(DEFAULT_CITY);

    var best = null;
    var bestDist = Infinity;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (!c || Core.isPlaceholderLocationName(c.name)) continue;
      var d = Core.distanceKm(lat, lon, c.lat, c.lon);
      if (d <= limit && d < bestDist) {
        bestDist = d;
        best = c;
      }
    }
    return best;
  }

  async function loadCityWeather(cityObj, opts) {
    var options = opts || {};
    if (!cityObj || typeof cityObj.lat !== 'number' || typeof cityObj.lon !== 'number') return;

    var reqId = options.reqId || (++state.weatherReqId);
    var force = Boolean(options.force);
    if (state.weatherAbort) state.weatherAbort.abort();
    ++state.monthlyReqId;
    if (state.monthlyAbort) {
      state.monthlyAbort.abort();
      state.monthlyAbort = null;
    }
    ++state.modelsReqId;
    if (state.modelsAbort) {
      state.modelsAbort.abort();
      state.modelsAbort = null;
    }
    state.monthlyForecast = null;
    state.monthlyLoading = false;
    state.modelsConsensus = null;
    state.modelsLoading = false;
    state.modelsError = '';
    state.modelsOpen = false;
    renderModelsPanel();
    var controller = new AbortController();
    state.weatherAbort = controller;

    closeAutocomplete();
    setRefreshingUI(true);
    if (!options.silent) showLoader();

    try {
      var needsReverse = Core.isPlaceholderLocationName(cityObj.name);
      var resolvedName = needsReverse ? '' : String(cityObj.name).trim();
      var resolvedCountry = cityObj.country || '';

      if (needsReverse) {
        var localNear = findNearestKnownCity(cityObj.lat, cityObj.lon, 4);
        if (localNear) {
          resolvedName = localNear.name;
          resolvedCountry = localNear.country || resolvedCountry;
          needsReverse = false;
        }
      }

      var wxPromise = Api.fetchWeather(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force });
      var aqiPromise = Api.fetchAqi(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force }).catch(function () { return null; });
      var revPromise = needsReverse
        ? Api.reverseGeocode(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force })
        : Promise.resolve(null);

      var results = await Promise.all([wxPromise, aqiPromise, revPromise]);
      if (reqId !== state.weatherReqId) return;

      var rev = results[2];
      if (!resolvedName && rev && rev.name) {
        resolvedName = rev.name;
        resolvedCountry = rev.country || resolvedCountry;
      }
      if (!resolvedName) {
        var nearest = findNearestKnownCity(cityObj.lat, cityObj.lon, 35);
        if (nearest) {
          resolvedName = nearest.name;
          resolvedCountry = nearest.country || resolvedCountry;
        }
      }
      if (!resolvedName) {
        resolvedName = Core.FALLBACK_LOCATION_NAME || 'Моё местоположение';
      }
      if (!Core.isPlaceholderLocationName(resolvedName) && Storage.upgradeCoordinateFavorite) {
        Storage.upgradeCoordinateFavorite(cityObj.lat, cityObj.lon, resolvedName, resolvedCountry);
      }

      var normalized = Core.normalizeOpenMeteo(results[0], {
        name: resolvedName,
        country: resolvedCountry,
        lat: cityObj.lat,
        lon: cityObj.lon
      });
      var normalizedAqi = Core.normalizeAqi(results[1]);

      state.weather = normalized;
      state.aqi = normalizedAqi;
      state.selectedDayIndex = 0;
      state.selectedHourIndex = 0;
      state.pendingCity = null;
      state.pendingQuery = '';
      state.lastSolarSig = '';
      state.city = {
        name: normalized.city.name,
        country: normalized.city.country,
        lat: normalized.city.lat,
        lon: normalized.city.lon
      };
      state.favSnapshots[Core.coordKey(state.city.lat, state.city.lon)] = {
        temp: normalized.current.temp,
        weatherCode: normalized.current.weatherCode,
        isDay: normalized.current.isDay,
        windSpeedMs: normalized.current.windSpeedMs,
        t: Date.now()
      };
      state.isOfflineData = false;
      state.cachedAt = Date.now();
      $('city-input').value = '';

      Storage.saveSettings({ lastCity: state.city });
      Storage.cacheWeather(Core.coordKey(state.city.lat, state.city.lon), normalized, normalizedAqi);
      renderWeather(normalized, normalizedAqi);
      if (state.forecastRange === '30d' || state.chartMode === 'monthly') {
        loadMonthlyForecast(force);
      }
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.weatherReqId) return;

      state.pendingCity = {
        name: cityObj.name || '',
        country: cityObj.country || '',
        lat: cityObj.lat,
        lon: cityObj.lon
      };
      state.pendingQuery = '';

      if (options.silent && state.weather) {
        state.isOfflineData = true;
        updateOfflineBanner();
        showToast('Не удалось обновить прогноз. Показаны сохранённые данные.');
        return;
      }

      var key = Core.coordKey(cityObj.lat, cityObj.lon);
      var cached = Storage.getCachedWeather(key) || Storage.getLastCached();
      if (cached && Storage.isValidCachedWeather(cached.weather)) {
        var differentCity = !Storage.citiesMatch(cityObj, cached.weather.city);
        if (differentCity) {
          state.selectedDayIndex = 0;
          state.selectedHourIndex = 0;
          showToast('Нет сети. Показаны сохранённые данные для ' + cached.weather.city.name + '.');
        }
        state.lastSolarSig = '';
        state.weather = cached.weather;
        state.aqi = cached.aqi || null;
        state.city = {
          name: cached.weather.city.name,
          country: cached.weather.city.country || '',
          lat: cached.weather.city.lat,
          lon: cached.weather.city.lon
        };
        state.isOfflineData = true;
        state.cachedAt = cached.t;
        renderWeather(state.weather, state.aqi);
      } else {
        showError((err && err.message) ? err.message : 'Не удалось загрузить данные');
      }
    } finally {
      if (reqId === state.weatherReqId) {
        setRefreshingUI(false);
      }
    }
  }

  async function searchAndLoad(query) {
    var q = String(query || '').trim().slice(0, 80);
    if (!q) return;
    var reqId = ++state.weatherReqId;
    if (state.weatherAbort) state.weatherAbort.abort();
    ++state.monthlyReqId;
    if (state.monthlyAbort) {
      state.monthlyAbort.abort();
      state.monthlyAbort = null;
    }
    ++state.modelsReqId;
    if (state.modelsAbort) {
      state.modelsAbort.abort();
      state.modelsAbort = null;
    }
    state.monthlyForecast = null;
    state.monthlyLoading = false;
    state.modelsConsensus = null;
    state.modelsLoading = false;
    state.modelsError = '';
    state.modelsOpen = false;
    renderModelsPanel();
    var controller = new AbortController();
    state.weatherAbort = controller;

    closeAutocomplete();
    showLoader();
    setRefreshingUI(true);
    try {
      var list = await Api.searchCities(q, { signal: controller.signal });
      if (reqId !== state.weatherReqId) return;
      if (!list.length) {
        state.pendingQuery = q;
        state.pendingCity = null;
        setRefreshingUI(false);
        showError('Город «' + q + '» не найден. Попробуйте другое название.');
        return;
      }
      var first = list[0];
      await loadCityWeather({ name: first.name, country: first.country, lat: first.lat, lon: first.lon }, { reqId: reqId });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.weatherReqId) return;
      state.pendingQuery = q;
      state.pendingCity = null;
      setRefreshingUI(false);
      var cached = Storage.getLastCached();
      if (cached && Storage.isValidCachedWeather(cached.weather)) {
        state.selectedDayIndex = 0;
        state.selectedHourIndex = 0;
        state.lastSolarSig = '';
        state.weather = cached.weather;
        state.aqi = cached.aqi || null;
        state.city = {
          name: cached.weather.city.name,
          country: cached.weather.city.country || '',
          lat: cached.weather.city.lat,
          lon: cached.weather.city.lon
        };
        state.isOfflineData = true;
        state.cachedAt = cached.t;
        renderWeather(state.weather, state.aqi);
        showToast('Нет сети для поиска. Показаны данные для ' + cached.weather.city.name + '.');
      } else {
        showError((err && err.message) ? err.message : 'Нет сети для поиска города.');
      }
    }
  }

  function setLocatingUI(active) {
    state.isLocating = Boolean(active);
    var geoBtn = $('geo-btn');
    if (geoBtn) {
      geoBtn.classList.toggle('is-locating', state.isLocating);
      geoBtn.setAttribute('aria-busy', state.isLocating ? 'true' : 'false');
    }
  }

  function requestGeolocation(fallbackToDefault) {
    if (state.isLocating && !fallbackToDefault) return;
    var startReqId = state.weatherReqId;
    if (state.monthlyAbort) {
      state.monthlyAbort.abort();
      state.monthlyAbort = null;
    }
    if (state.monthlyLoading) {
      state.monthlyLoading = false;
      renderDailyGrid();
    } else {
      state.monthlyLoading = false;
    }
    $('city-input').value = '';

    if (!navigator.geolocation) {
      if (fallbackToDefault) loadCityWeather(DEFAULT_CITY);
      else showToast('Геолокация не поддерживается браузером.');
      return;
    }

    setLocatingUI(true);
    if (!fallbackToDefault) {
      showToast('Определяем ваше местоположение…');
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        setLocatingUI(false);
        if (state.weatherReqId !== startReqId) return;
        loadCityWeather({
          name: '',
          country: '',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude
        });
      },
      function () {
        setLocatingUI(false);
        if (state.weatherReqId !== startReqId) return;
        if (fallbackToDefault) {
          loadCityWeather(DEFAULT_CITY);
        } else {
          setRefreshingUI(false);
          if (state.weather) hideLoader();
          showToast('Не удалось определить координаты. Проверьте разрешение геолокации.');
        }
      },
      { timeout: 6000, maximumAge: 180000 }
    );
  }

  /* ============ PWA INSTALL & UPDATE LIFECYCLE ============ */
  function syncBodyModalLock() {
    var installEl = $('install-modal');
    var radarEl = $('radar-modal');
    var anyModalOpen = Boolean(
      (installEl && !installEl.classList.contains('hidden')) ||
      (radarEl && !radarEl.classList.contains('hidden'))
    );
    document.body.classList.toggle('modal-open', anyModalOpen);
  }

  function syncInstallButtons() {
    var installed = isStandaloneMode();
    var installBtn = $('install-btn');
    var updateInstallBtn = $('update-install-btn');
    var nativeWrap = $('install-native-wrap');

    installBtn.classList.toggle('hidden', installed);
    updateInstallBtn.classList.toggle('hidden', installed);
    nativeWrap.classList.toggle('hidden', installed || !state.deferredInstallPrompt);
  }

  function openInstallModal() {
    state.lastModalTrigger = document.activeElement;
    syncInstallButtons();
    $('install-modal').classList.remove('hidden');
    syncBodyModalLock();
    $('install-modal-close').focus();
  }

  function closeInstallModal() {
    var modal = $('install-modal');
    if (modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    syncBodyModalLock();
    var trigger = state.lastModalTrigger;
    state.lastModalTrigger = null;
    if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  }

  function loadRadarScript() {
    if (window.SkyCast && window.SkyCast.Radar) {
      return Promise.resolve(window.SkyCast.Radar);
    }
    if (state.radarLoadPromise) return state.radarLoadPromise;
    state.radarLoadPromise = new Promise(function (resolve, reject) {
      var script = document.createElement('script');
      script.src = './js/radar.js?v=' + encodeURIComponent(Core.APP_VERSION);
      script.async = true;
      script.onload = function () {
        if (window.SkyCast && window.SkyCast.Radar) {
          resolve(window.SkyCast.Radar);
        } else {
          state.radarLoadPromise = null;
          reject(new Error('Модуль радара не инициализирован'));
        }
      };
      script.onerror = function () {
        state.radarLoadPromise = null;
        reject(new Error('Не удалось загрузить модуль радара'));
      };
      document.head.appendChild(script);
    });
    return state.radarLoadPromise;
  }

  function openRadarModal() {
    var modal = $('radar-modal');
    if (!modal) return;
    state.lastModalTrigger = document.activeElement;
    modal.classList.remove('hidden');
    syncBodyModalLock();
    $('radar-modal-close').focus();
    var statusEl = $('radar-status');
    if (statusEl) statusEl.textContent = 'Загружаем модуль радара…';

    var targetCity = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
    var cityWithOffset = {
      name: targetCity.name,
      lat: targetCity.lat,
      lon: targetCity.lon,
      utcOffsetSec: (state.weather && state.weather.city && typeof state.weather.city.utcOffsetSec === 'number')
        ? state.weather.city.utcOffsetSec
        : null
    };
    var isDark = Storage.getSettings().theme !== 'light';

    loadRadarScript().then(function (Radar) {
      if (!modal.classList.contains('hidden')) {
        Radar.open(cityWithOffset, isDark);
      }
    }).catch(function () {
      if (statusEl) statusEl.textContent = 'Радар недоступен в офлайн-режиме до первой загрузки.';
    });
  }

  function closeRadarModal() {
    var modal = $('radar-modal');
    if (!modal || modal.classList.contains('hidden')) return;
    if (window.SkyCast && window.SkyCast.Radar && typeof window.SkyCast.Radar.close === 'function') {
      window.SkyCast.Radar.close();
    }
    modal.classList.add('hidden');
    syncBodyModalLock();
    var trigger = state.lastModalTrigger;
    state.lastModalTrigger = null;
    if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  }

  function trapModalTab(e, modal) {
    if (!modal) return;
    var focusable = Array.prototype.slice.call(
      modal.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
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

  async function triggerInstall() {
    if (isStandaloneMode()) {
      showToast('SkyCast уже установлен на устройстве.');
      return;
    }
    if (state.deferredInstallPrompt) {
      var promptEvent = state.deferredInstallPrompt;
      state.deferredInstallPrompt = null;
      try {
        promptEvent.prompt();
        var choice = await promptEvent.userChoice;
        if (choice && choice.outcome === 'accepted') {
          showToast('Ярлык SkyCast добавляется на рабочий стол.');
        }
      } catch (e) {
        openInstallModal();
      }
      syncInstallButtons();
      return;
    }
    openInstallModal();
  }

  function showUpdateBanner(worker) {
    state.waitingWorker = worker;
    syncInstallButtons();
    $('update-banner').classList.remove('hidden');
  }

  function checkSwUpdate() {
    if (!state.swReg || typeof state.swReg.update !== 'function') return;
    var now = Date.now();
    if (now - state.lastSwCheckAt < 30 * 60 * 1000) return;
    state.lastSwCheckAt = now;
    state.swReg.update().catch(function () {});
  }

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    var hadController = Boolean(navigator.serviceWorker.controller);

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadController || state.reloadingForSw) return;
      state.reloadingForSw = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(function (reg) {
      state.swReg = reg;
      state.lastSwCheckAt = Date.now();
      if (reg.waiting) showUpdateBanner(reg.waiting);

      reg.addEventListener('updatefound', function () {
        var newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', function () {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(newWorker);
          }
        });
      });
    }).catch(function () {});
  }

  function checkPostUpdateNotice() {
    var meta = Storage.getMeta();
    if (meta.seenVersion && meta.seenVersion !== Core.APP_VERSION) {
      if (!isStandaloneMode()) {
        showToast('SkyCast обновлён до v' + Core.APP_VERSION + '!', 'Установить ярлык', triggerInstall);
      } else {
        showToast('SkyCast обновлён до v' + Core.APP_VERSION + '!');
      }
    }
    Storage.saveMeta({ seenVersion: Core.APP_VERSION });
  }

  function buildPostcardCanvas(weather, aqi) {
    var w = 900;
    var h = 520;
    var canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    var ctx = canvas.getContext('2d');
    if (!ctx) return canvas;

    var isDark = Storage.getSettings().theme !== 'light';
    var grad = ctx.createLinearGradient(0, 0, w, h);
    if (isDark) {
      grad.addColorStop(0, '#0f2347');
      grad.addColorStop(1, '#020617');
    } else {
      grad.addColorStop(0, '#dbeafe');
      grad.addColorStop(1, '#f8fafc');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle card frame
    ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.85)';
    ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.35)' : 'rgba(2, 132, 199, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(32, 32, w - 64, h - 64, 28);
    } else {
      ctx.rect(32, 32, w - 64, h - 64);
    }
    ctx.fill();
    ctx.stroke();

    var textMain = isDark ? '#f1f5f9' : '#0f172a';
    var textMuted = isDark ? '#cbd5e1' : '#334155';
    var accent = isDark ? '#38bdf8' : '#0284c7';

    var cur = weather.current || {};
    var city = weather.city || {};
    var wmo = Core.getWmoMeta(cur.weatherCode, cur.isDay);
    var curTemp = Core.convertTemp(cur.temp);
    var feelsTemp = Core.convertTemp(cur.feelsLike);
    var windSpd = Core.convertWind(cur.windSpeedMs);
    var briefing = Core.buildWeatherBriefing ? Core.buildWeatherBriefing(weather, aqi) : { summary: '' };
    var outfit = Core.buildOutfitAdvice ? Core.buildOutfitAdvice(weather, aqi) : '';

    ctx.fillStyle = accent;
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('SKYCAST', 64, 62);

    ctx.fillStyle = textMuted;
    ctx.font = '600 18px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(cur.timeIso ? ('Обновлено ' + Core.extractHHMM(cur.timeIso)) : '', w - 64, 64);

    ctx.textAlign = 'left';
    ctx.fillStyle = textMain;
    ctx.font = '800 44px system-ui, -apple-system, sans-serif';
    ctx.fillText(city.name || 'Погода', 64, 112, 520);

    if (city.country) {
      ctx.fillStyle = textMuted;
      ctx.font = '600 20px system-ui, -apple-system, sans-serif';
      ctx.fillText(city.country, 64, 166, 520);
    }

    ctx.fillStyle = textMain;
    ctx.font = '800 108px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(curTemp === null ? '—°' : (curTemp + '°'), w - 64, 108);

    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = '700 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(wmo.desc, 64, 214, 520);

    var metrics = [
      'Ощущается: ' + (feelsTemp === null ? '—°' : feelsTemp + '°'),
      'Ветер: ' + (windSpd === null ? '—' : windSpd + ' ' + Core.windUnit()),
      'AQI: ' + (aqi ? (aqi.europeanAqi + ' (' + aqi.label + ')') : 'нет данных')
    ].join('   ·   ');
    ctx.fillStyle = textMuted;
    ctx.font = '600 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(metrics, 64, 276, w - 128);

    if (briefing && briefing.summary) {
      ctx.fillStyle = textMain;
      ctx.font = '600 21px system-ui, -apple-system, sans-serif';
      ctx.fillText(briefing.summary, 64, 336, w - 128);
    }

    if (outfit) {
      ctx.fillStyle = textMuted;
      ctx.font = '500 19px system-ui, -apple-system, sans-serif';
      ctx.fillText(outfit, 64, 384, w - 128);
    }

    ctx.fillStyle = accent;
    ctx.font = '600 16px system-ui, -apple-system, sans-serif';
    ctx.fillText('SkyCast Weather PWA · Open-Meteo', 64, h - 78);

    return canvas;
  }

  function shareWeatherPostcard() {
    if (!state.weather || !state.city) return;
    var canvas = buildPostcardCanvas(state.weather, state.aqi);
    var hash = Core.buildCityDeepLinkHash ? Core.buildCityDeepLinkHash(state.city) : '';
    var shareUrl = window.location.href.split('#')[0] + hash;
    var curTemp = Core.convertTemp(state.weather.current.temp);
    var wmo = Core.getWmoMeta(state.weather.current.weatherCode, state.weather.current.isDay);
    var title = 'SkyCast — ' + state.city.name;
    var text = state.city.name + ': ' + (curTemp === null ? '—°' : curTemp + '°') + ', ' + wmo.desc;
    var slug = (state.city.name || 'weather').toLowerCase().replace(/[^a-z0-9а-яё]+/gi, '-').replace(/^-|-$/g, '') || 'weather';
    var fileName = 'skycast-' + slug + '.png';

    function fallbackDownloadAndCopy(blob) {
      if (blob) {
        var blobUrl = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () {
          URL.revokeObjectURL(blobUrl);
        }, 1000);
      }
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        navigator.clipboard.writeText(shareUrl).then(function () {
          showToast('Открытка сохранена, ссылка скопирована.');
        }).catch(function () {
          showToast('Открытка погоды сохранена.');
        });
      } else {
        showToast('Открытка погоды сохранена.');
      }
    }

    canvas.toBlob(function (blob) {
      if (navigator.share) {
        var file = blob ? new File([blob], fileName, { type: 'image/png' }) : null;
        var canFiles = Boolean(file && navigator.canShare && navigator.canShare({ files: [file] }));
        var sharePromise = canFiles
          ? navigator.share({ files: [file], title: title, text: text, url: shareUrl })
          : navigator.share({ title: title, text: text, url: shareUrl });
        sharePromise.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          fallbackDownloadAndCopy(blob);
        });
        return;
      }
      fallbackDownloadAndCopy(blob);
    }, 'image/png');
  }

  function handleHashShortcut() {
    var rawHash = window.location.hash || '';
    var hash = rawHash.toLowerCase();
    if (hash === '#geo') {
      requestGeolocation(false);
    } else if (hash === '#search') {
      var input = $('city-input');
      input.focus();
      input.select();
    } else if (Core.parseCityDeepLinkHash) {
      var deepCity = Core.parseCityDeepLinkHash(rawHash);
      if (deepCity) {
        loadCityWeather(deepCity);
      }
    }
  }

  /* ============ BINDINGS ============ */
  function initEvents() {
    var input = $('city-input');
    var dd = $('autocomplete-dropdown');

    $('search-form').addEventListener('submit', function (e) {
      e.preventDefault();
      if (state.searchIdx >= 0 && state.searchResults[state.searchIdx]) {
        var chosen = state.searchResults[state.searchIdx];
        input.value = chosen.name;
        loadCityWeather({ name: chosen.name, country: chosen.country, lat: chosen.lat, lon: chosen.lon });
      } else if (input.value.trim()) {
        searchAndLoad(input.value.trim());
      }
    });

    input.addEventListener('input', function () {
      var q = input.value.trim();
      clearTimeout(state.searchTimer);
      if (state.searchAbort) state.searchAbort.abort();
      if (q.length < 2) {
        closeAutocomplete();
        return;
      }
      var reqId = ++state.searchReqId;
      state.searchTimer = setTimeout(async function () {
        var controller = new AbortController();
        state.searchAbort = controller;
        try {
          var res = await Api.searchCities(q, { signal: controller.signal });
          if (reqId !== state.searchReqId) return;
          renderAutocomplete(res);
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          closeAutocomplete();
        }
      }, 280);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && state.searchResults.length) {
        e.preventDefault();
        state.searchIdx = (state.searchIdx + 1) % state.searchResults.length;
        highlightAutocomplete();
      } else if (e.key === 'ArrowUp' && state.searchResults.length) {
        e.preventDefault();
        state.searchIdx = (state.searchIdx - 1 + state.searchResults.length) % state.searchResults.length;
        highlightAutocomplete();
      } else if (e.key === 'Escape' || e.key === 'Tab') {
        closeAutocomplete();
      }
    });

    dd.addEventListener('mousedown', function (e) {
      e.preventDefault();
    });

    dd.addEventListener('click', function (e) {
      var item = e.target.closest('.autocomplete-item');
      if (!item) return;
      var city = state.searchResults[Number(item.dataset.index)];
      if (!city) return;
      input.value = '';
      loadCityWeather({ name: city.name, country: city.country, lat: city.lat, lon: city.lon });
    });

    document.addEventListener('click', function (e) {
      if (!input.contains(e.target) && !dd.contains(e.target)) {
        closeAutocomplete();
      }
    });

    $('favorites-bar').addEventListener('click', function (e) {
      var btn = e.target.closest('button[data-action]');
      if (!btn) return;
      if (btn.dataset.action === 'compare') {
        state.compareOpen = !state.compareOpen;
        btn.setAttribute('aria-expanded', state.compareOpen ? 'true' : 'false');
        renderFavoritesCompare();
        if (state.compareOpen) refreshFavoriteSnapshots(true);
        return;
      }
      var favs = Storage.getFavorites();
      var city = favs[Number(btn.dataset.index)];
      if (!city) return;

      if (btn.dataset.action === 'open') {
        $('city-input').value = '';
        loadCityWeather(city);
      } else if (btn.dataset.action === 'remove') {
        Storage.removeFavorite(city);
        pruneFavSnapshots(Storage.getFavorites());
        renderFavorites();
        syncFavoriteButton();
      }
    });

    var compareBox = $('favorites-compare');
    if (compareBox) {
      compareBox.addEventListener('click', function (e) {
        var card = e.target.closest('.compare-card');
        if (!card) return;
        var favs = Storage.getFavorites();
        var city = favs[Number(card.dataset.index)];
        if (!city) return;
        $('city-input').value = '';
        loadCityWeather(city);
      });
    }

    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', syncAutocompleteViewport);
    } else {
      window.addEventListener('resize', syncAutocompleteViewport);
    }
    window.addEventListener('resize', function () {
      if (state.aqiOpen && state.aqi) renderAqiTrend(state.aqi);
    });

    var chartTabs = $('chart-mode-tabs');
    if (chartTabs) {
      chartTabs.addEventListener('click', function (e) {
        var tab = e.target.closest('.seg-btn[data-mode]');
        if (!tab) return;
        var nextMode = tab.dataset.mode === 'hourly' ? 'hourly' : (tab.dataset.mode === 'monthly' ? 'monthly' : 'daily');
        if (nextMode === state.chartMode) return;
        state.chartMode = nextMode;
        if (nextMode === 'monthly') {
          setForecastRange('30d', false);
        } else {
          if (nextMode === 'daily' && state.forecastRange === '30d') {
            setForecastRange('6d', false);
          }
          renderChart();
          updateSolarLive();
        }
      });
    }

    var forecastTabs = $('forecast-mode-tabs');
    if (forecastTabs) {
      forecastTabs.addEventListener('click', function (e) {
        var tab = e.target.closest('.seg-btn[data-range]');
        if (!tab) return;
        var nextRange = tab.dataset.range === '30d' ? '30d' : '6d';
        if (nextRange === state.forecastRange) return;
        setForecastRange(nextRange, true);
      });
    }

    $('favorite-btn').addEventListener('click', function () {
      if (!state.city) return;
      if (Storage.isFavorite(state.city)) {
        Storage.removeFavorite(state.city);
        pruneFavSnapshots(Storage.getFavorites());
        showToast('Удалено из избранного.');
      } else {
        Storage.addFavorite(state.city);
        showToast('Добавлено в избранное.');
      }
      syncFavoriteButton();
      renderFavorites();
    });

    $('aqi-toggle').addEventListener('click', function () {
      var details = $('aqi-details');
      var startHeight = details.getBoundingClientRect().height;
      if (state.aqiAnim) {
        state.aqiAnim.cancel();
        state.aqiAnim = null;
      }

      state.aqiOpen = !state.aqiOpen;
      var isOpen = state.aqiOpen;
      $('aqi-toggle').setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      details.setAttribute('aria-hidden', isOpen ? 'false' : 'true');

      var canAnimate = !prefersReducedMotion() && typeof details.animate === 'function';
      if (isOpen) {
        details.classList.add('open');
        renderAqiTrend(state.aqi);
        var endHeight = details.scrollHeight;
        if (canAnimate && Math.abs(endHeight - startHeight) > 1) {
          state.aqiAnim = details.animate(
            [{ height: startHeight + 'px' }, { height: endHeight + 'px' }],
            { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          state.aqiAnim.onfinish = function () { state.aqiAnim = null; };
        }
      } else {
        details.classList.remove('open');
        if (canAnimate && startHeight > 1) {
          state.aqiAnim = details.animate(
            [
              { height: startHeight + 'px', visibility: 'visible' },
              { height: '0px', visibility: 'visible' }
            ],
            { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
          );
          state.aqiAnim.onfinish = function () { state.aqiAnim = null; };
        }
      }
    });

    $('forecast-grid').addEventListener('click', function (e) {
      var card = e.target.closest('.daily-card');
      if (!card) return;
      selectDay(Number(card.dataset.dayIndex));
    });

    $('geo-btn').addEventListener('click', function () {
      requestGeolocation(false);
    });

    $('theme-toggle').addEventListener('click', function () {
      var nextTheme = Storage.getSettings().theme === 'dark' ? 'light' : 'dark';
      Storage.saveSettings({ theme: nextTheme });
      applyTheme(nextTheme);
      if (state.weather) renderChart();
      if (state.aqiOpen) renderAqiTrend(state.aqi);
      if (window.SkyCast && window.SkyCast.Radar && typeof window.SkyCast.Radar.setTheme === 'function') {
        window.SkyCast.Radar.setTheme(nextTheme !== 'light');
      }
    });

    var shareBtn = $('share-btn');
    if (shareBtn) {
      shareBtn.addEventListener('click', shareWeatherPostcard);
    }

    var alertsBtn = $('alerts-btn');
    if (alertsBtn) {
      alertsBtn.addEventListener('click', function () {
        var curEnabled = Boolean(Storage.getSettings().alertsEnabled);
        if (curEnabled) {
          Storage.saveSettings({ alertsEnabled: false });
          syncAlertsButton();
          showToast('Оповещения о резкой погоде выключены.');
          return;
        }
        if (typeof Notification !== 'function') {
          showToast('Браузер не поддерживает системные уведомления.');
          return;
        }
        if (Notification.permission === 'denied') {
          showToast('Уведомления заблокированы в настройках браузера.');
          return;
        }
        if (Notification.permission === 'granted') {
          Storage.saveSettings({ alertsEnabled: true });
          syncAlertsButton();
          showToast('Оповещения о резкой погоде включены.');
          maybeNotifyCriticalAlerts(state.weather, state.aqi);
          return;
        }
        Notification.requestPermission().then(function (perm) {
          if (perm === 'granted') {
            Storage.saveSettings({ alertsEnabled: true });
            syncAlertsButton();
            showToast('Оповещения о резкой погоде включены.');
            maybeNotifyCriticalAlerts(state.weather, state.aqi);
          } else {
            Storage.saveSettings({ alertsEnabled: false });
            syncAlertsButton();
            showToast('Разрешение на уведомления не выдано.');
          }
        }).catch(function () {
          showToast('Не удалось запросить разрешение на уведомления.');
        });
      });
    }

    var modelsToggleBtn = $('models-toggle-btn');
    if (modelsToggleBtn) {
      modelsToggleBtn.addEventListener('click', function () {
        state.modelsOpen = !state.modelsOpen;
        if (state.modelsOpen) {
          loadModelConsensus(false);
        } else {
          renderModelsPanel();
        }
      });
    }

    function retryCurrent() {
      if (state.pendingQuery) {
        searchAndLoad(state.pendingQuery);
      } else if (state.pendingCity) {
        loadCityWeather(state.pendingCity, { force: true });
      } else {
        var target = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
        loadCityWeather(target, { force: true });
      }
    }

    $('retry-btn').addEventListener('click', retryCurrent);
    $('offline-retry-btn').addEventListener('click', retryCurrent);

    var refreshBtn = $('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        checkSwUpdate();
        var target = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
        loadCityWeather(target, { force: true, silent: Boolean(state.weather) });
      });
    }

    var radarOpenBtn = $('radar-open-btn');
    if (radarOpenBtn) {
      radarOpenBtn.addEventListener('click', openRadarModal);
    }
    var radarModal = $('radar-modal');
    if (radarModal) {
      $('radar-modal-close').addEventListener('click', closeRadarModal);
      $('radar-modal-ok').addEventListener('click', closeRadarModal);
      radarModal.addEventListener('click', function (e) {
        if (e.target === radarModal) closeRadarModal();
      });
    }

    window.addEventListener('online', function () {
      if (state.isOfflineData || !$('error-container').classList.contains('hidden')) {
        retryCurrent();
      }
    });

    // Install & Update handlers
    $('install-btn').addEventListener('click', triggerInstall);
    $('update-install-btn').addEventListener('click', triggerInstall);
    $('install-native-btn').addEventListener('click', triggerInstall);
    $('install-modal-close').addEventListener('click', closeInstallModal);
    $('install-modal-ok').addEventListener('click', closeInstallModal);
    $('install-modal').addEventListener('click', function (e) {
      if (e.target === $('install-modal')) closeInstallModal();
    });

    $('update-apply-btn').addEventListener('click', function () {
      if (state.waitingWorker) {
        state.waitingWorker.postMessage('SKIP_WAITING');
      } else {
        window.location.reload();
      }
    });

    $('update-dismiss-btn').addEventListener('click', function () {
      $('update-banner').classList.add('hidden');
    });

    document.addEventListener('keydown', function (e) {
      var installOpen = !$('install-modal').classList.contains('hidden');
      var radarEl = $('radar-modal');
      var radarOpen = Boolean(radarEl && !radarEl.classList.contains('hidden'));
      if (!installOpen && !radarOpen) return;
      var activeModal = radarOpen ? radarEl : $('install-modal');
      if (e.key === 'Escape') {
        if (radarOpen) closeRadarModal();
        else closeInstallModal();
      } else if (e.key === 'Tab') {
        trapModalTab(e, activeModal);
      }
    });

    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      syncInstallButtons();
    });

    window.addEventListener('appinstalled', function () {
      state.deferredInstallPrompt = null;
      closeInstallModal();
      syncInstallButtons();
      showToast('SkyCast установлен! Ярлык добавлен на рабочий стол.');
    });

    window.addEventListener('hashchange', handleHashShortcut);

    // Native mobile gestures: Pull-to-Refresh + Swipe between favorites
    var ptrEl = $('ptr-indicator');
    var ptrText = $('ptr-text');
    var ptrStartY = 0;
    var ptrActive = false;
    var ptrReady = false;

    document.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || window.scrollY > 2) return;
      if (e.target.closest('.hourly-scroll, .favorites-bar, #install-modal, #radar-modal, .autocomplete-dropdown, .chart-wrapper')) return;
      ptrStartY = e.touches[0].clientY;
      ptrActive = true;
      ptrReady = false;
    }, { passive: true });

    document.addEventListener('touchmove', function (e) {
      if (!ptrActive || e.touches.length !== 1 || !ptrEl) return;
      var dy = e.touches[0].clientY - ptrStartY;
      if (dy > 24 && window.scrollY <= 2) {
        ptrEl.classList.add('ptr-pulling');
        if (dy > 76) {
          ptrReady = true;
          ptrEl.classList.add('ptr-ready');
          if (ptrText) ptrText.textContent = 'Отпустите для обновления';
        } else {
          ptrReady = false;
          ptrEl.classList.remove('ptr-ready');
          if (ptrText) ptrText.textContent = 'Потяните вниз для обновления';
        }
      } else if (dy <= 0) {
        ptrEl.classList.remove('ptr-pulling', 'ptr-ready');
        ptrReady = false;
      }
    }, { passive: true });

    function finishPtr() {
      if (!ptrActive || !ptrEl) return;
      ptrActive = false;
      if (ptrReady && !state.isRefreshing) {
        ptrReady = false;
        ptrEl.classList.remove('ptr-ready');
        ptrEl.classList.add('ptr-refreshing');
        if (ptrText) ptrText.textContent = 'Обновляем прогноз…';
        var target = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
        Promise.resolve(loadCityWeather(target, { force: true, silent: Boolean(state.weather) })).finally(function () {
          setTimeout(function () {
            ptrEl.classList.remove('ptr-pulling', 'ptr-ready', 'ptr-refreshing');
          }, 300);
        });
      } else {
        ptrReady = false;
        ptrEl.classList.remove('ptr-pulling', 'ptr-ready');
      }
    }

    document.addEventListener('touchend', finishPtr, { passive: true });
    document.addEventListener('touchcancel', finishPtr, { passive: true });

    var mainCard = $('main-card');
    var swX = 0;
    var swY = 0;
    var swTime = 0;
    if (mainCard) {
      mainCard.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) return;
        swX = e.touches[0].clientX;
        swY = e.touches[0].clientY;
        swTime = Date.now();
      }, { passive: true });

      mainCard.addEventListener('touchend', function (e) {
        if (!e.changedTouches || !e.changedTouches.length) return;
        var radarEl = $('radar-modal');
        if (!$('install-modal').classList.contains('hidden') ||
            (radarEl && !radarEl.classList.contains('hidden')) ||
            !$('autocomplete-dropdown').classList.contains('hidden')) {
          return;
        }
        var favs = Storage.getFavorites();
        if (favs.length < 2) return;
        var dt = Date.now() - swTime;
        var dx = e.changedTouches[0].clientX - swX;
        var dy = e.changedTouches[0].clientY - swY;
        if (dt > 500 || Math.abs(dx) < 68 || Math.abs(dx) < Math.abs(dy) * 1.6) return;

        var curIdx = -1;
        for (var i = 0; i < favs.length; i++) {
          if (state.city && Storage.citiesMatch(state.city, favs[i])) {
            curIdx = i;
            break;
          }
        }
        var nextIdx = dx < 0
          ? (curIdx === -1 ? 0 : (curIdx + 1) % favs.length)
          : (curIdx === -1 ? favs.length - 1 : (curIdx - 1 + favs.length) % favs.length);
        loadCityWeather(favs[nextIdx]);
      }, { passive: true });
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('app-version').textContent = 'SkyCast v' + Core.APP_VERSION;
    var settings = Storage.getSettings();
    applyTheme(settings.theme);
    syncInstallButtons();
    syncAlertsButton();
    renderFavorites();
    initEvents();
    initServiceWorker();
    checkPostUpdateNotice();

    var rawHash = window.location.hash || '';
    var hash = rawHash.toLowerCase();
    var deepCity = Core.parseCityDeepLinkHash ? Core.parseCityDeepLinkHash(rawHash) : null;
    if (hash === '#geo') {
      requestGeolocation(true);
    } else if (deepCity) {
      loadCityWeather(deepCity);
    } else if (settings.lastCity) {
      loadCityWeather(settings.lastCity);
    } else {
      loadCityWeather(DEFAULT_CITY);
    }

    if (hash === '#search') {
      $('city-input').focus();
    }

    state.solarTimer = setInterval(updateSolarLive, 30000);
    document.body.classList.toggle('is-tab-hidden', document.hidden);
    document.addEventListener('visibilitychange', function () {
      document.body.classList.toggle('is-tab-hidden', document.hidden);
      if (document.hidden) return;
      updateSolarLive();
      checkSwUpdate();
      if (state.city && state.cachedAt && (Date.now() - state.cachedAt > 15 * 60 * 1000) && !state.isRefreshing && navigator.onLine) {
        loadCityWeather(state.city, { force: true, silent: true });
      }
    });
  });
})();
