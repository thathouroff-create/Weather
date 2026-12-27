(function () {
  'use strict';

  var Core = window.SkyCast.Core;
  var Icons = window.SkyCast.Icons;
  var Storage = window.SkyCast.Storage;
  var Api = window.SkyCast.Api;
  var Chart = window.SkyCast.Chart;

  var DEFAULT_CITY = { name: 'Москва', country: 'Россия', lat: 55.7558, lon: 37.6173 };

  var state = {
    weather: null,
    aqi: null,
    city: null,
    selectedDayIndex: 0,
    isOfflineData: false,
    cachedAt: 0,
    searchResults: [],
    searchIdx: -1,
    searchTimer: 0,
    weatherReqId: 0,
    searchReqId: 0,
    weatherAbort: null,
    searchAbort: null,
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
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function isStandaloneMode() {
    var mq = window.matchMedia && window.matchMedia('(display-mode: standalone)').matches;
    return Boolean(mq || window.navigator.standalone === true);
  }

  function showToast(message, actionLabel, onAction) {
    var region = $('toast-region');
    if (!region) return;
    region.replaceChildren();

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

  function renderFavorites() {
    var bar = $('favorites-bar');
    var favs = Storage.getFavorites();
    bar.replaceChildren();
    if (!favs.length) {
      bar.classList.add('hidden');
      return;
    }

    favs.forEach(function (city, idx) {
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
      openBtn.textContent = city.name;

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

    bar.classList.remove('hidden');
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

    if (!aqi) {
      valEl.textContent = '—';
      textEl.textContent = 'Нет данных';
      textEl.className = 'aqi-badge badge-neutral';
      adviceEl.textContent = '';
      adviceEl.classList.add('hidden');
      var empty = document.createElement('p');
      empty.className = 'aqi-empty';
      empty.textContent = 'Данные о качестве воздуха сейчас недоступны.';
      gridEl.appendChild(empty);
      return;
    }

    valEl.textContent = String(aqi.europeanAqi);
    textEl.textContent = aqi.label;
    textEl.className = 'aqi-badge ' + aqi.badgeClass;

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
      badge.className = 'aqi-badge ' + (comp.badgeClass || 'badge-neutral');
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
      meter.className = 'aqi-meter aqi-lvl-' + Math.max(1, Math.min(5, comp.level || 1));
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
  }

  function updateChartReadout(idx) {
    var readout = $('chart-readout');
    if (!readout || !state.weather || !state.weather.daily || !state.weather.daily.length) return;
    var safeIdx = Math.max(0, Math.min(state.weather.daily.length - 1, idx));
    var d = state.weather.daily[safeIdx];
    var tMax = Core.convertTemp(d.tempMax);
    var tMin = Core.convertTemp(d.tempMin);
    var wmo = Core.getWmoMeta(d.weatherCode, true);
    var parts = [
      Core.formatWeekdayShort(d.date) + ', ' + Core.formatDayShort(d.date),
      wmo.desc,
      'днём ' + (tMax === null ? '—°' : tMax + '°'),
      'ночью ' + (tMin === null ? '—°' : tMin + '°')
    ];
    if (d.precipProb !== null) parts.push('осадки ' + d.precipProb + '%');
    if (d.uvMax !== null) parts.push('УФ ' + Math.round(d.uvMax * 10) / 10);
    readout.textContent = parts.join('  ·  ');
  }

  function selectDay(idx) {
    if (!state.weather || !state.weather.daily || !state.weather.daily.length) return;
    var clamped = Math.max(0, Math.min(state.weather.daily.length - 1, Number(idx) || 0));
    state.selectedDayIndex = clamped;
    document.querySelectorAll('#forecast-grid .daily-card').forEach(function (card, i) {
      var active = i === clamped;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    updateChartReadout(clamped);
    Chart.setSelected(clamped);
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
    $('pressure').textContent = Core.convertPressure(cur.pressureHpa);

    var windSpd = Core.convertWind(cur.windSpeedMs);
    $('wind-speed').textContent = windSpd === null ? '—' : String(windSpd);
    $('wind-unit').textContent = Core.windUnit();
    $('wind-dir-text').textContent = Core.windDirectionText(cur.windDeg);
    $('wind-arrow').className = 'wind-arrow wind-rot-' + Core.windRotationBucket(cur.windDeg);

    $('visibility').textContent = Core.convertVisibility(cur.visibilityM);
    $('uv-value').textContent = Core.formatUvLabel(cur.uvIndex);
    $('precip-value').textContent = cur.precipProb === null ? 'Осадки: —' : 'Осадки: ' + cur.precipProb + '%';

    $('sunrise').textContent = Core.extractHHMM(cur.sunrise);
    $('sunset').textContent = Core.extractHHMM(cur.sunset);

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
    var dailyGrid = $('forecast-grid');
    dailyGrid.replaceChildren();
    if (state.selectedDayIndex >= weather.daily.length) state.selectedDayIndex = 0;

    weather.daily.forEach(function (d, idx) {
      var dMeta = Core.getWmoMeta(d.weatherCode, true);
      var card = document.createElement('button');
      card.type = 'button';
      var isSelected = idx === state.selectedDayIndex;
      card.className = 'daily-card glass' + (isSelected ? ' is-selected' : '');
      card.setAttribute('role', 'listitem');
      card.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
      card.dataset.dayIndex = String(idx);

      var dateEl = document.createElement('span');
      dateEl.className = 'daily-date';
      dateEl.textContent = Core.formatDailyCardTitle(d.date, idx);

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
      rangeEl.textContent = 'ночью ' + (tMin === null ? '—°' : tMin + '°');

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
          popEl.textContent = 'Без осадков';
        }
        card.appendChild(popEl);
      }

      dailyGrid.appendChild(card);
    });

    hideLoader();
    updateChartReadout(state.selectedDayIndex);
    Chart.render($('tempChart'), weather.daily, isDark, {
      selectedIndex: state.selectedDayIndex,
      onSelect: selectDay
    });
    renderFavorites();
  }

  function closeAutocomplete() {
    var dd = $('autocomplete-dropdown');
    var input = $('city-input');
    dd.classList.add('hidden');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    state.searchIdx = -1;
  }

  function highlightAutocomplete() {
    var input = $('city-input');
    var items = $('autocomplete-dropdown').querySelectorAll('.autocomplete-item');
    items.forEach(function (el, i) {
      var active = i === state.searchIdx;
      el.classList.toggle('active', active);
      el.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    if (state.searchIdx >= 0 && items[state.searchIdx]) {
      input.setAttribute('aria-activedescendant', items[state.searchIdx].id);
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

  async function loadCityWeather(cityObj, opts) {
    var options = opts || {};
    if (!cityObj || typeof cityObj.lat !== 'number' || typeof cityObj.lon !== 'number') return;

    var reqId = options.reqId || (++state.weatherReqId);
    var force = Boolean(options.force);
    if (state.weatherAbort) state.weatherAbort.abort();
    var controller = new AbortController();
    state.weatherAbort = controller;

    closeAutocomplete();
    setRefreshingUI(true);
    if (!options.silent) showLoader();

    try {
      var resolvedName = cityObj.name;
      var resolvedCountry = cityObj.country || '';

      var wxPromise = Api.fetchWeather(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force });
      var aqiPromise = Api.fetchAqi(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force }).catch(function () { return null; });
      var revPromise = !resolvedName
        ? Api.reverseGeocode(cityObj.lat, cityObj.lon, { signal: controller.signal, force: force })
        : Promise.resolve(null);

      var results = await Promise.all([wxPromise, aqiPromise, revPromise]);
      if (reqId !== state.weatherReqId) return;

      var rev = results[2];
      if (!resolvedName && rev) {
        resolvedName = rev.name;
        resolvedCountry = rev.country || '';
      }
      if (!resolvedName) {
        resolvedName = cityObj.lat.toFixed(2) + ', ' + cityObj.lon.toFixed(2);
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
      state.city = {
        name: normalized.city.name,
        country: normalized.city.country,
        lat: normalized.city.lat,
        lon: normalized.city.lon
      };
      state.isOfflineData = false;
      state.cachedAt = Date.now();
      $('city-input').value = '';

      Storage.saveSettings({ lastCity: state.city });
      Storage.cacheWeather(Core.coordKey(state.city.lat, state.city.lon), normalized, normalizedAqi);
      renderWeather(normalized, normalizedAqi);
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.weatherReqId) return;

      if (options.silent && state.weather) {
        state.isOfflineData = true;
        updateOfflineBanner();
        showToast('Не удалось обновить прогноз. Показаны сохранённые данные.');
        return;
      }

      var key = Core.coordKey(cityObj.lat, cityObj.lon);
      var cached = Storage.getCachedWeather(key) || Storage.getLastCached();
      if (cached && Storage.isValidCachedWeather(cached.weather)) {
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
    var q = String(query || '').trim();
    if (!q) return;
    var reqId = ++state.weatherReqId;
    if (state.weatherAbort) state.weatherAbort.abort();
    var controller = new AbortController();
    state.weatherAbort = controller;

    closeAutocomplete();
    showLoader();
    setRefreshingUI(true);
    try {
      var list = await Api.searchCities(q, { signal: controller.signal });
      if (reqId !== state.weatherReqId) return;
      if (!list.length) {
        setRefreshingUI(false);
        showError('Город «' + q + '» не найден. Попробуйте другое название.');
        return;
      }
      var first = list[0];
      await loadCityWeather({ name: first.name, country: first.country, lat: first.lat, lon: first.lon }, { reqId: reqId });
    } catch (err) {
      if (err && err.name === 'AbortError') return;
      if (reqId !== state.weatherReqId) return;
      setRefreshingUI(false);
      var cached = Storage.getLastCached();
      if (cached && Storage.isValidCachedWeather(cached.weather)) {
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
        showError((err && err.message) ? err.message : 'Нет сети для поиска города.');
      }
    }
  }

  function requestGeolocation(fallbackToDefault) {
    var reqId = ++state.weatherReqId;
    if (state.weatherAbort) state.weatherAbort.abort();
    $('city-input').value = '';

    if (!navigator.geolocation) {
      if (fallbackToDefault) loadCityWeather(DEFAULT_CITY, { reqId: reqId });
      else showToast('Геолокация не поддерживается браузером.');
      return;
    }

    if (!fallbackToDefault) {
      showToast('Определяем ваше местоположение…');
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        if (reqId !== state.weatherReqId) return;
        loadCityWeather({
          name: '',
          country: '',
          lat: pos.coords.latitude,
          lon: pos.coords.longitude
        }, { reqId: reqId });
      },
      function () {
        if (reqId !== state.weatherReqId) return;
        if (fallbackToDefault) {
          loadCityWeather(DEFAULT_CITY, { reqId: reqId });
        } else {
          showToast('Не удалось определить координаты. Проверьте разрешение геолокации.');
        }
      },
      { timeout: 6000, maximumAge: 180000 }
    );
  }

  /* ============ PWA INSTALL & UPDATE LIFECYCLE ============ */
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
    $('install-modal-close').focus();
  }

  function closeInstallModal() {
    var modal = $('install-modal');
    if (modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    var trigger = state.lastModalTrigger;
    state.lastModalTrigger = null;
    if (trigger && document.contains(trigger) && typeof trigger.focus === 'function') {
      trigger.focus();
    }
  }

  function trapModalTab(e) {
    var modal = $('install-modal');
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

  function initServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (state.reloadingForSw) return;
      state.reloadingForSw = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js').then(function (reg) {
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

  function handleHashShortcut() {
    var hash = (window.location.hash || '').toLowerCase();
    if (hash === '#geo') {
      requestGeolocation(false);
    } else if (hash === '#search') {
      var input = $('city-input');
      input.focus();
      input.select();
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
      var favs = Storage.getFavorites();
      var city = favs[Number(btn.dataset.index)];
      if (!city) return;

      if (btn.dataset.action === 'open') {
        $('city-input').value = '';
        loadCityWeather(city);
      } else if (btn.dataset.action === 'remove') {
        Storage.removeFavorite(city);
        renderFavorites();
        syncFavoriteButton();
      }
    });

    $('favorite-btn').addEventListener('click', function () {
      if (!state.city) return;
      if (Storage.isFavorite(state.city)) {
        Storage.removeFavorite(state.city);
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
      if (state.weather) renderWeather(state.weather, state.aqi);
    });

    function retryCurrent() {
      var target = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
      loadCityWeather(target, { force: true });
    }

    $('retry-btn').addEventListener('click', retryCurrent);
    $('offline-retry-btn').addEventListener('click', retryCurrent);

    var refreshBtn = $('refresh-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        var target = state.city || Storage.getSettings().lastCity || DEFAULT_CITY;
        loadCityWeather(target, { force: true, silent: Boolean(state.weather) });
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
      if ($('install-modal').classList.contains('hidden')) return;
      if (e.key === 'Escape') {
        closeInstallModal();
      } else if (e.key === 'Tab') {
        trapModalTab(e);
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
  }

  document.addEventListener('DOMContentLoaded', function () {
    $('app-version').textContent = 'SkyCast v' + Core.APP_VERSION;
    var settings = Storage.getSettings();
    applyTheme(settings.theme);
    syncInstallButtons();
    renderFavorites();
    initEvents();
    initServiceWorker();
    checkPostUpdateNotice();

    var hash = (window.location.hash || '').toLowerCase();
    if (hash === '#geo') {
      requestGeolocation(true);
    } else if (settings.lastCity) {
      loadCityWeather(settings.lastCity);
    } else {
      loadCityWeather(DEFAULT_CITY);
    }

    if (hash === '#search') {
      $('city-input').focus();
    }
  });
})();