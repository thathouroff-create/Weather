(function (root) {
  'use strict';

  var KEYS = {
    FAV: 'skycast_v2_fav',
    SET: 'skycast_v2_set',
    CACHE: 'skycast_v2_cache',
    MONTHLY: 'skycast_v2_monthly',
    META: 'skycast_v2_meta'
  };

  var LEGACY_KEYS = {
    FAV: 'skycast_fav',
    SET: 'skycast_set'
  };

  var MAX_FAVORITES = 10;
  var MAX_CACHE_CITIES = 5;
  var MAX_MONTHLY_CITIES = 3;
  var CACHE_TTL_MS = 24 * 60 * 60 * 1000;
  var MONTHLY_TTL_MS = 12 * 60 * 60 * 1000;

  var ALLOWED_AQI_BADGES = ['badge-good', 'badge-fair', 'badge-moderate', 'badge-poor', 'badge-hazardous', 'badge-neutral'];

  var DEFAULT_SETTINGS = {
    theme: 'dark',
    lastCity: null,
    alertsEnabled: false
  };

  function isFiniteNum(v) {
    if (root.SkyCast && root.SkyCast.Core && typeof root.SkyCast.Core.isFiniteNum === 'function') {
      return root.SkyCast.Core.isFiniteNum(v);
    }
    return typeof v === 'number' && Number.isFinite(v);
  }

  function detectSystemTheme() {
    return 'dark';
  }

  function safeRemove(key) {
    try {
      localStorage.removeItem(key);
    } catch (e) {
      // ignore
    }
  }

  function safeReadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function safeWriteJson(key, value) {
    var payload;
    try {
      payload = JSON.stringify(value);
      localStorage.setItem(key, payload);
      return true;
    } catch (e) {
      // Evict legacy & weather/monthly cache on QuotaExceededError, then retry once
      safeRemove(LEGACY_KEYS.FAV);
      safeRemove(LEGACY_KEYS.SET);
      if (key !== KEYS.MONTHLY) {
        safeRemove(KEYS.MONTHLY);
      }
      if (key !== KEYS.CACHE) {
        safeRemove(KEYS.CACHE);
      }
      try {
        if (payload !== undefined) {
          localStorage.setItem(key, payload);
          return true;
        }
      } catch (retryErr) {
        return false;
      }
      return false;
    }
  }

  function sanitizeCity(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
    if (!isFiniteNum(raw.lat) || !isFiniteNum(raw.lon)) return null;
    if (Math.abs(raw.lat) > 90 || Math.abs(raw.lon) > 180) return null;
    return {
      name: raw.name.trim().slice(0, 80),
      country: typeof raw.country === 'string' ? raw.country.trim().slice(0, 60) : '',
      lat: raw.lat,
      lon: raw.lon
    };
  }

  function isPlainObj(x) {
    return Boolean(x && typeof x === 'object' && !Array.isArray(x));
  }

  function haversineKm(lat1, lon1, lat2, lon2) {
    if (root.SkyCast && root.SkyCast.Core && typeof root.SkyCast.Core.distanceKm === 'function') {
      return root.SkyCast.Core.distanceKm(lat1, lon1, lat2, lon2);
    }
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLon = (lon2 - lon1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function citiesMatch(a, b) {
    if (!a || !b) return false;
    if (!isFiniteNum(a.lat) || !isFiniteNum(a.lon) || !isFiniteNum(b.lat) || !isFiniteNum(b.lon)) return false;
    return haversineKm(a.lat, a.lon, b.lat, b.lon) <= 5.5;
  }

  function isValidCachedAqi(aqi) {
    if (aqi === null) return true;
    if (!isPlainObj(aqi) || !isFiniteNum(aqi.europeanAqi) || typeof aqi.label !== 'string') return false;
    if (ALLOWED_AQI_BADGES.indexOf(aqi.badgeClass) === -1) return false;
    if (!Array.isArray(aqi.components) || !aqi.components.every(isPlainObj)) return false;
    if (aqi.pollen !== undefined && (!Array.isArray(aqi.pollen) || !aqi.pollen.every(isPlainObj))) return false;
    if (aqi.hourlyTrend !== undefined && (!Array.isArray(aqi.hourlyTrend) || !aqi.hourlyTrend.every(isPlainObj))) return false;
    return true;
  }

  function isValidCachedWeather(w) {
    return Boolean(
      isPlainObj(w) &&
      isPlainObj(w.city) &&
      typeof w.city.name === 'string' &&
      isFiniteNum(w.city.lat) && Math.abs(w.city.lat) <= 90 &&
      isFiniteNum(w.city.lon) && Math.abs(w.city.lon) <= 180 &&
      isPlainObj(w.current) &&
      isFiniteNum(w.current.weatherCode) &&
      Array.isArray(w.hourly) && w.hourly.every(isPlainObj) &&
      Array.isArray(w.daily) && w.daily.length > 0 && w.daily.every(isPlainObj)
    );
  }

  function migrateLegacy() {
    var existingFav = safeReadJson(KEYS.FAV, null);
    var legacyFav = safeReadJson(LEGACY_KEYS.FAV, null);
    if (existingFav === null && Array.isArray(legacyFav)) {
      var cleaned = [];
      legacyFav.forEach(function (item) {
        var c = sanitizeCity(item);
        if (c && !cleaned.some(function (x) { return citiesMatch(x, c); })) {
          cleaned.push(c);
        }
      });
      safeWriteJson(KEYS.FAV, cleaned.slice(0, MAX_FAVORITES));
    }
    if (legacyFav !== null) {
      safeRemove(LEGACY_KEYS.FAV);
    }

    var existingSet = safeReadJson(KEYS.SET, null);
    var legacySet = safeReadJson(LEGACY_KEYS.SET, null);
    if (existingSet === null && legacySet && typeof legacySet === 'object') {
      safeWriteJson(KEYS.SET, {
        theme: legacySet.theme === 'light' ? 'light' : 'dark',
        lastCity: sanitizeCity(legacySet.lastCity)
      });
    }
    if (legacySet !== null) {
      safeRemove(LEGACY_KEYS.SET);
    }
  }

  function getFavorites() {
    var raw = safeReadJson(KEYS.FAV, []);
    if (!Array.isArray(raw)) return [];
    var out = [];
    raw.forEach(function (item) {
      var c = sanitizeCity(item);
      if (c && !out.some(function (x) { return citiesMatch(x, c); })) {
        out.push(c);
      }
    });
    return out.slice(0, MAX_FAVORITES);
  }

  function addFavorite(city) {
    var c = sanitizeCity(city);
    if (!c) return getFavorites();
    var list = getFavorites();
    if (!list.some(function (x) { return citiesMatch(x, c); })) {
      list.push(c);
      while (list.length > MAX_FAVORITES) list.shift();
      safeWriteJson(KEYS.FAV, list);
    }
    return list;
  }

  function removeFavorite(cityOrLat, lonOpt) {
    var list = getFavorites();
    var filtered = list.filter(function (item) {
      if (typeof cityOrLat === 'object' && cityOrLat !== null) {
        return !citiesMatch(item, cityOrLat);
      }
      if (isFiniteNum(cityOrLat) && isFiniteNum(lonOpt)) {
        return !citiesMatch(item, { lat: cityOrLat, lon: lonOpt });
      }
      return item.name !== String(cityOrLat);
    });
    safeWriteJson(KEYS.FAV, filtered);
    return filtered;
  }

  function isFavorite(city) {
    var c = sanitizeCity(city);
    if (!c) return false;
    return getFavorites().some(function (x) { return citiesMatch(x, c); });
  }

  function getSettings() {
    var raw = safeReadJson(KEYS.SET, null);
    if (!raw || typeof raw !== 'object') {
      return { theme: detectSystemTheme(), lastCity: null, alertsEnabled: false };
    }
    return {
      theme: (raw.theme === 'light' || raw.theme === 'dark') ? raw.theme : detectSystemTheme(),
      lastCity: sanitizeCity(raw.lastCity),
      alertsEnabled: Boolean(raw.alertsEnabled)
    };
  }

  function saveSettings(patch) {
    var current = getSettings();
    var next = {
      theme: patch && (patch.theme === 'light' || patch.theme === 'dark') ? patch.theme : current.theme,
      lastCity: patch && Object.prototype.hasOwnProperty.call(patch, 'lastCity')
        ? sanitizeCity(patch.lastCity)
        : current.lastCity,
      alertsEnabled: patch && Object.prototype.hasOwnProperty.call(patch, 'alertsEnabled')
        ? Boolean(patch.alertsEnabled)
        : current.alertsEnabled
    };
    safeWriteJson(KEYS.SET, next);
    return next;
  }

  function readCacheMap() {
    var raw = safeReadJson(KEYS.CACHE, null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { entries: {}, lastKey: '' };
    }
    var entries = raw.entries && typeof raw.entries === 'object' && !Array.isArray(raw.entries) ? raw.entries : {};
    var lastKey = typeof raw.lastKey === 'string' ? raw.lastKey : '';
    return { entries: entries, lastKey: lastKey };
  }

  function pruneCache(map, nowMs) {
    var dirty = false;
    var keys = Object.keys(map.entries);
    keys.forEach(function (k) {
      var item = map.entries[k];
      if (!item || typeof item !== 'object' || !isFiniteNum(item.t) || nowMs - item.t > CACHE_TTL_MS || !isValidCachedWeather(item.weather)) {
        delete map.entries[k];
        dirty = true;
      } else {
        var sanitizedAqi = isValidCachedAqi(item.aqi) ? item.aqi : null;
        if (item.aqi !== sanitizedAqi) {
          item.aqi = sanitizedAqi;
          dirty = true;
        }
      }
    });
    var remaining = Object.keys(map.entries);
    if (remaining.length > MAX_CACHE_CITIES) {
      remaining.sort(function (a, b) {
        return map.entries[a].t - map.entries[b].t;
      });
      while (remaining.length > MAX_CACHE_CITIES) {
        var oldest = remaining.shift();
        delete map.entries[oldest];
        dirty = true;
      }
    }
    if (map.lastKey && !map.entries[map.lastKey]) {
      var newest = Object.keys(map.entries).sort(function (a, b) {
        return map.entries[b].t - map.entries[a].t;
      })[0];
      map.lastKey = newest || '';
      dirty = true;
    }
    map._dirty = dirty;
    return map;
  }

  function cacheWeather(key, weather, aqi) {
    if (!key || !isValidCachedWeather(weather)) return;
    var nowMs = Date.now();
    var map = readCacheMap();
    map.entries[key] = { weather: weather, aqi: isValidCachedAqi(aqi) ? aqi : null, t: nowMs };
    map.lastKey = key;
    pruneCache(map, nowMs);
    delete map._dirty;
    safeWriteJson(KEYS.CACHE, map);
  }

  function getCachedWeather(key) {
    var map = pruneCache(readCacheMap(), Date.now());
    if (map._dirty) {
      delete map._dirty;
      safeWriteJson(KEYS.CACHE, map);
    }
    if (key && map.entries[key]) return map.entries[key];
    return null;
  }

  function getLastCached() {
    var map = pruneCache(readCacheMap(), Date.now());
    if (map._dirty) {
      delete map._dirty;
      safeWriteJson(KEYS.CACHE, map);
    }
    if (map.lastKey && map.entries[map.lastKey]) return map.entries[map.lastKey];
    return null;
  }

  function getMeta() {
    var raw = safeReadJson(KEYS.META, {});
    if (!raw || typeof raw !== 'object') {
      return { seenVersion: '', installDismissedAt: 0, lastAlertSig: '', lastAlertAt: 0 };
    }
    return {
      seenVersion: typeof raw.seenVersion === 'string' ? raw.seenVersion : '',
      installDismissedAt: isFiniteNum(raw.installDismissedAt) ? raw.installDismissedAt : 0,
      lastAlertSig: typeof raw.lastAlertSig === 'string' ? raw.lastAlertSig : '',
      lastAlertAt: isFiniteNum(raw.lastAlertAt) ? raw.lastAlertAt : 0
    };
  }

  function saveMeta(patch) {
    var cur = getMeta();
    var next = {
      seenVersion: patch && typeof patch.seenVersion === 'string' ? patch.seenVersion : cur.seenVersion,
      installDismissedAt: patch && isFiniteNum(patch.installDismissedAt) ? patch.installDismissedAt : cur.installDismissedAt,
      lastAlertSig: patch && typeof patch.lastAlertSig === 'string' ? patch.lastAlertSig : cur.lastAlertSig,
      lastAlertAt: patch && isFiniteNum(patch.lastAlertAt) ? patch.lastAlertAt : cur.lastAlertAt
    };
    safeWriteJson(KEYS.META, next);
    return next;
  }

  function isValidMonthlyData(d) {
    return Boolean(
      isPlainObj(d) &&
      Array.isArray(d.days) &&
      d.days.length > 0 &&
      d.days.every(isPlainObj) &&
      !d.days.some(function (day) { return day.tempMax === null && day.tempMin === null; })
    );
  }

  function clearMonthlyCache() {
    safeRemove(KEYS.MONTHLY);
  }

  function readMonthlyMap() {
    var raw = safeReadJson(KEYS.MONTHLY, null);
    if (!isPlainObj(raw)) return { entries: {} };
    return { entries: isPlainObj(raw.entries) ? raw.entries : {} };
  }

  function pruneMonthly(map, nowMs) {
    var dirty = false;
    Object.keys(map.entries).forEach(function (k) {
      var item = map.entries[k];
      if (!isPlainObj(item) || !isFiniteNum(item.t) || nowMs - item.t > MONTHLY_TTL_MS || !isValidMonthlyData(item.data)) {
        delete map.entries[k];
        dirty = true;
      }
    });
    var remaining = Object.keys(map.entries);
    if (remaining.length > MAX_MONTHLY_CITIES) {
      remaining.sort(function (a, b) { return map.entries[a].t - map.entries[b].t; });
      while (remaining.length > MAX_MONTHLY_CITIES) {
        delete map.entries[remaining.shift()];
        dirty = true;
      }
    }
    map._dirty = dirty;
    return map;
  }

  function cacheMonthly(key, data) {
    if (!key || !isValidMonthlyData(data)) return;
    var nowMs = Date.now();
    var map = readMonthlyMap();
    map.entries[key] = { data: data, t: nowMs };
    pruneMonthly(map, nowMs);
    delete map._dirty;
    safeWriteJson(KEYS.MONTHLY, map);
  }

  function getCachedMonthly(key) {
    var map = pruneMonthly(readMonthlyMap(), Date.now());
    if (map._dirty) {
      delete map._dirty;
      safeWriteJson(KEYS.MONTHLY, map);
    }
    if (key && map.entries[key]) return map.entries[key].data;
    return null;
  }

  function isCoordString(str) {
    if (root.SkyCast && root.SkyCast.Core && typeof root.SkyCast.Core.isCoordinateName === 'function') {
      return root.SkyCast.Core.isCoordinateName(str);
    }
    return /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(String(str || ''));
  }

  function getAllCachedCities() {
    var map = pruneCache(readCacheMap(), Date.now());
    if (map._dirty) {
      delete map._dirty;
      safeWriteJson(KEYS.CACHE, map);
    }
    var out = [];
    Object.keys(map.entries).forEach(function (k) {
      var item = map.entries[k];
      if (item && item.weather && item.weather.city) {
        var c = sanitizeCity(item.weather.city);
        if (c && !out.some(function (x) { return citiesMatch(x, c); })) {
          out.push(c);
        }
      }
    });
    return out;
  }

  function upgradeCoordinateFavorite(lat, lon, newName, newCountry) {
    var cleanName = typeof newName === 'string' ? newName.trim().slice(0, 80) : '';
    if (!cleanName || isCoordString(cleanName) || cleanName === 'Моё местоположение') {
      return getFavorites();
    }
    var list = getFavorites();
    var target = { lat: lat, lon: lon };
    var changed = false;
    var updated = list.map(function (item) {
      var isLatinToCyrillic = /^[A-Za-z\s.'-]+$/.test(item.name) && /[А-Яа-яЁё]/.test(cleanName);
      if (citiesMatch(item, target) && (isCoordString(item.name) || item.name === 'Моё местоположение' || isLatinToCyrillic)) {
        changed = true;
        return {
          name: cleanName,
          country: (typeof newCountry === 'string' && newCountry.trim()) ? newCountry.trim().slice(0, 60) : item.country,
          lat: item.lat,
          lon: item.lon
        };
      }
      return item;
    });
    if (!changed) return list;
    var deduped = [];
    updated.forEach(function (item) {
      if (!deduped.some(function (x) { return citiesMatch(x, item); })) {
        deduped.push(item);
      }
    });
    safeWriteJson(KEYS.FAV, deduped);
    return deduped;
  }

  migrateLegacy();

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Storage = {
    KEYS: KEYS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    MAX_CACHE_CITIES: MAX_CACHE_CITIES,
    CACHE_TTL_MS: CACHE_TTL_MS,
    citiesMatch: citiesMatch,
    isValidCachedAqi: isValidCachedAqi,
    isValidCachedWeather: isValidCachedWeather,
    getFavorites: getFavorites,
    addFavorite: addFavorite,
    removeFavorite: removeFavorite,
    isFavorite: isFavorite,
    getSettings: getSettings,
    saveSettings: saveSettings,
    cacheWeather: cacheWeather,
    getCachedWeather: getCachedWeather,
    getLastCached: getLastCached,
    cacheMonthly: cacheMonthly,
    getCachedMonthly: getCachedMonthly,
    clearMonthlyCache: clearMonthlyCache,
    getAllCachedCities: getAllCachedCities,
    upgradeCoordinateFavorite: upgradeCoordinateFavorite,
    getMeta: getMeta,
    saveMeta: saveMeta,
    migrateLegacy: migrateLegacy
  };
})(window);
