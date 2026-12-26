(function (root) {
  'use strict';

  var KEYS = {
    FAV: 'skycast_v2_fav',
    SET: 'skycast_v2_set',
    CACHE: 'skycast_v2_cache',
    META: 'skycast_v2_meta'
  };

  var LEGACY_KEYS = {
    FAV: 'skycast_fav',
    SET: 'skycast_set'
  };

  var MAX_FAVORITES = 10;
  var MAX_CACHE_CITIES = 5;
  var CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  var DEFAULT_SETTINGS = {
    units: 'metric',
    theme: 'dark',
    lastCity: null
  };

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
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
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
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

  function citiesMatch(a, b) {
    if (!a || !b) return false;
    return Math.abs(a.lat - b.lat) < 0.05 && Math.abs(a.lon - b.lon) < 0.05;
  }

  function migrateLegacy() {
    var existingFav = safeReadJson(KEYS.FAV, null);
    if (existingFav === null) {
      var legacyFav = safeReadJson(LEGACY_KEYS.FAV, null);
      if (Array.isArray(legacyFav)) {
        var cleaned = [];
        legacyFav.forEach(function (item) {
          var c = sanitizeCity(item);
          if (c && !cleaned.some(function (x) { return citiesMatch(x, c); })) {
            cleaned.push(c);
          }
        });
        safeWriteJson(KEYS.FAV, cleaned.slice(0, MAX_FAVORITES));
      }
    }

    var existingSet = safeReadJson(KEYS.SET, null);
    if (existingSet === null) {
      var legacySet = safeReadJson(LEGACY_KEYS.SET, null);
      if (legacySet && typeof legacySet === 'object') {
        safeWriteJson(KEYS.SET, {
          units: legacySet.units === 'imperial' ? 'imperial' : 'metric',
          theme: legacySet.theme === 'light' ? 'light' : 'dark',
          lastCity: sanitizeCity(legacySet.lastCity)
        });
      }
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
    var raw = safeReadJson(KEYS.SET, {});
    if (!raw || typeof raw !== 'object') return { units: 'metric', theme: 'dark', lastCity: null };
    return {
      units: raw.units === 'imperial' ? 'imperial' : 'metric',
      theme: raw.theme === 'light' ? 'light' : 'dark',
      lastCity: sanitizeCity(raw.lastCity)
    };
  }

  function saveSettings(patch) {
    var current = getSettings();
    var next = {
      units: patch && (patch.units === 'imperial' || patch.units === 'metric') ? patch.units : current.units,
      theme: patch && (patch.theme === 'light' || patch.theme === 'dark') ? patch.theme : current.theme,
      lastCity: patch && Object.prototype.hasOwnProperty.call(patch, 'lastCity')
        ? sanitizeCity(patch.lastCity)
        : current.lastCity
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
    var keys = Object.keys(map.entries);
    keys.forEach(function (k) {
      var item = map.entries[k];
      if (!item || typeof item !== 'object' || !isFiniteNum(item.t) || nowMs - item.t > CACHE_TTL_MS || !item.weather) {
        delete map.entries[k];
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
      }
    }
    if (map.lastKey && !map.entries[map.lastKey]) {
      var newest = Object.keys(map.entries).sort(function (a, b) {
        return map.entries[b].t - map.entries[a].t;
      })[0];
      map.lastKey = newest || '';
    }
    return map;
  }

  function cacheWeather(key, weather, aqi) {
    if (!key || !weather) return;
    var nowMs = Date.now();
    var map = readCacheMap();
    map.entries[key] = { weather: weather, aqi: aqi || null, t: nowMs };
    map.lastKey = key;
    pruneCache(map, nowMs);
    safeWriteJson(KEYS.CACHE, map);
  }

  function getCachedWeather(key) {
    var map = pruneCache(readCacheMap(), Date.now());
    if (key && map.entries[key]) return map.entries[key];
    return null;
  }

  function getLastCached() {
    var map = pruneCache(readCacheMap(), Date.now());
    if (map.lastKey && map.entries[map.lastKey]) return map.entries[map.lastKey];
    return null;
  }

  function getMeta() {
    var raw = safeReadJson(KEYS.META, {});
    if (!raw || typeof raw !== 'object') return { seenVersion: '', installDismissedAt: 0 };
    return {
      seenVersion: typeof raw.seenVersion === 'string' ? raw.seenVersion : '',
      installDismissedAt: isFiniteNum(raw.installDismissedAt) ? raw.installDismissedAt : 0
    };
  }

  function saveMeta(patch) {
    var cur = getMeta();
    var next = {
      seenVersion: patch && typeof patch.seenVersion === 'string' ? patch.seenVersion : cur.seenVersion,
      installDismissedAt: patch && isFiniteNum(patch.installDismissedAt) ? patch.installDismissedAt : cur.installDismissedAt
    };
    safeWriteJson(KEYS.META, next);
    return next;
  }

  migrateLegacy();

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Storage = {
    KEYS: KEYS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    MAX_CACHE_CITIES: MAX_CACHE_CITIES,
    CACHE_TTL_MS: CACHE_TTL_MS,
    citiesMatch: citiesMatch,
    getFavorites: getFavorites,
    addFavorite: addFavorite,
    removeFavorite: removeFavorite,
    isFavorite: isFavorite,
    getSettings: getSettings,
    saveSettings: saveSettings,
    cacheWeather: cacheWeather,
    getCachedWeather: getCachedWeather,
    getLastCached: getLastCached,
    getMeta: getMeta,
    saveMeta: saveMeta,
    migrateLegacy: migrateLegacy
  };
})(window);
