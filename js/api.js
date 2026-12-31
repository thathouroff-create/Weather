(function (root) {
  'use strict';

  var MEM_TTL_MS = 10 * 60 * 1000;
  var MAX_MEM_ENTRIES = 20;
  var memCache = new Map();

  function roundCoord(v) {
    var n = Number(v);
    if (!Number.isFinite(n)) return 0;
    return Math.round(n * 1000) / 1000;
  }

  function clearMemCache() {
    memCache.clear();
  }

  function getMem(key) {
    var entry = memCache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.t > MEM_TTL_MS) {
      memCache.delete(key);
      return null;
    }
    return entry.d;
  }

  function setMem(key, data) {
    var now = Date.now();
    memCache.forEach(function (val, k) {
      if (now - val.t > MEM_TTL_MS) memCache.delete(k);
    });
    if (memCache.size >= MAX_MEM_ENTRIES) {
      var firstKey = memCache.keys().next().value;
      if (firstKey !== undefined) memCache.delete(firstKey);
    }
    memCache.set(key, { d: data, t: now });
  }

  async function fetchJson(url, opts) {
    var options = opts || {};
    var timeoutMs = options.timeoutMs || 8000;
    var cacheKey = options.cacheKey || '';
    var force = Boolean(options.force);
    if (cacheKey && !force) {
      var hit = getMem(cacheKey);
      if (hit) return hit;
    }

    var controller = new AbortController();
    var timedOut = false;
    var timer = setTimeout(function () {
      timedOut = true;
      controller.abort();
    }, timeoutMs);

    var externalSignal = options.signal;
    function onExternalAbort() {
      controller.abort();
    }
    if (externalSignal) {
      if (externalSignal.aborted) {
        clearTimeout(timer);
        var abortErr = new Error('Запрос отменён');
        abortErr.name = 'AbortError';
        throw abortErr;
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      var fetchOpts = { signal: controller.signal, credentials: 'omit' };
      if (force) fetchOpts.cache = 'no-cache';
      var res = await fetch(url, fetchOpts);
      if (!res.ok) {
        throw new Error('Ошибка сервера: ' + res.status);
      }
      var text = await res.text();
      var data;
      try {
        data = JSON.parse(text);
      } catch (parseErr) {
        throw new Error('Некорректный ответ сети (проверьте подключение к Wi-Fi)');
      }
      if (cacheKey) setMem(cacheKey, data);
      return data;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        if (timedOut) {
          throw new Error('Сервер погоды не отвечает (таймаут)');
        }
        throw err;
      }
      var msg = err && err.message ? String(err.message) : '';
      if (/failed to fetch|load failed|networkerror|network request failed/i.test(msg)) {
        throw new Error('Нет подключения к интернету');
      }
      throw err;
    } finally {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  async function fetchWeather(lat, lon, opts) {
    var options = opts || {};
    var rLat = roundCoord(lat);
    var rLon = roundCoord(lon);
    var params = [
      'latitude=' + encodeURIComponent(String(rLat)),
      'longitude=' + encodeURIComponent(String(rLon)),
      'current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,dew_point_2m,uv_index',
      'hourly=temperature_2m,apparent_temperature,weather_code,is_day,visibility,precipitation_probability,precipitation,snowfall,wind_speed_10m,wind_gusts_10m,surface_pressure',
      'daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max',
      'wind_speed_unit=ms',
      'timezone=auto',
      'past_days=1',
      'forecast_days=6'
    ].join('&');
    var url = 'https://api.open-meteo.com/v1/forecast?' + params;
    var key = 'wx_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);
    var raw = await fetchJson(url, { signal: options.signal, cacheKey: key, force: Boolean(options.force) });
    if (raw && raw.error) throw new Error(raw.reason || 'Ошибка Open-Meteo');
    return raw;
  }

  async function fetchAqi(lat, lon, opts) {
    var options = opts || {};
    var rLat = roundCoord(lat);
    var rLon = roundCoord(lon);
    var params = [
      'latitude=' + encodeURIComponent(String(rLat)),
      'longitude=' + encodeURIComponent(String(rLon)),
      'current=european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone,alder_pollen,birch_pollen,grass_pollen,mugwort_pollen,ragweed_pollen',
      'hourly=european_aqi,pm2_5',
      'timezone=auto',
      'forecast_days=1'
    ].join('&');
    var url = 'https://air-quality-api.open-meteo.com/v1/air-quality?' + params;
    var key = 'aqi_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);
    var raw = await fetchJson(url, { signal: options.signal, cacheKey: key, force: Boolean(options.force) });
    if (raw && raw.error) return null;
    return raw;
  }

  async function searchCities(query, opts) {
    var q = typeof query === 'string' ? query.trim().slice(0, 80) : '';
    if (q.length < 2) return [];
    var options = opts || {};
    var url = 'https://geocoding-api.open-meteo.com/v1/search?name=' +
      encodeURIComponent(q) + '&count=5&language=ru&format=json';
    var data = await fetchJson(url, {
      signal: options.signal,
      cacheKey: 'geo_' + q.toLowerCase(),
      force: Boolean(options.force)
    });
    if (!data || !Array.isArray(data.results)) return [];
    return data.results.map(function (r) {
      return {
        name: r.name,
        lat: r.latitude,
        lon: r.longitude,
        country: r.country || '',
        state: r.admin1 || ''
      };
    });
  }

  function isCoordString(s) {
    if (root.SkyCast && root.SkyCast.Core && typeof root.SkyCast.Core.isCoordinateName === 'function') {
      return root.SkyCast.Core.isCoordinateName(s);
    }
    return /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(String(s || ''));
  }

  function cleanPlaceName(raw) {
    if (typeof raw !== 'string') return '';
    var s = raw.replace(/\s+/g, ' ').trim();
    if (!s || isCoordString(s)) return '';
    var stripped = s
      .replace(/^(?:городской|муниципальный)\s+округ\s+/i, '')
      .replace(/^(?:сельское|городское)\s+поселение\s+/i, '')
      .trim();
    if (stripped && !isCoordString(stripped)) return stripped;
    return s;
  }

  function isAdminDistrictName(raw) {
    if (typeof raw !== 'string') return false;
    var low = raw.toLowerCase();
    var keywords = [
      'район', 'округ', 'поселение', 'улус', 'кожуун', 'область', 'край', 'республика',
      'county', 'district', 'municipality', 'township', 'borough', 'prefecture', 'oblast'
    ];
    for (var i = 0; i < keywords.length; i++) {
      if (low.indexOf(keywords[i]) !== -1) return true;
    }
    return false;
  }

  function parseBigDataCloudReverse(data) {
    if (!data || typeof data !== 'object') return null;
    var rawCity = typeof data.city === 'string' ? data.city.trim() : '';
    var rawLoc = typeof data.locality === 'string' ? data.locality.trim() : '';
    var rawSub = typeof data.principalSubdivision === 'string' ? data.principalSubdivision.trim() : '';
    var country = typeof data.countryName === 'string' ? data.countryName.trim() : '';

    var name = '';
    if (rawCity && !isCoordString(rawCity) && !isAdminDistrictName(rawCity)) {
      name = cleanPlaceName(rawCity);
    }
    if (!name && rawLoc && !isCoordString(rawLoc) && !isAdminDistrictName(rawLoc)) {
      name = cleanPlaceName(rawLoc);
    }
    if (!name) {
      name = cleanPlaceName(rawLoc) || cleanPlaceName(rawCity) || cleanPlaceName(rawSub);
    }
    if (!name && data.localityInfo && Array.isArray(data.localityInfo.administrative)) {
      var admins = data.localityInfo.administrative.slice().sort(function (a, b) {
        return (Number(b && b.adminLevel) || 0) - (Number(a && a.adminLevel) || 0);
      });
      for (var i = 0; i < admins.length; i++) {
        var adm = admins[i];
        if (adm && Number(adm.adminLevel) >= 4) {
          var cand = cleanPlaceName(adm.name);
          if (cand) {
            name = cand;
            break;
          }
        }
      }
    }
    if (!name) {
      name = cleanPlaceName(country);
    }
    if (!name) return null;
    return { name: name, country: country };
  }

  function parsePhotonReverse(data) {
    if (!data || !Array.isArray(data.features) || !data.features[0] || !data.features[0].properties) return null;
    var p = data.features[0].properties;
    var allowedNameTypes = ['city', 'town', 'village', 'hamlet', 'suburb', 'isolated_dwelling'];
    var candidates = [p.city, p.town, p.village, p.hamlet, p.locality, p.district, p.county, p.state];
    if (typeof p.osm_value === 'string' && allowedNameTypes.indexOf(p.osm_value) !== -1) {
      candidates.push(p.name);
    }
    var name = '';
    for (var i = 0; i < candidates.length; i++) {
      var cand = cleanPlaceName(candidates[i]);
      if (cand) {
        name = cand;
        break;
      }
    }
    if (!name) return null;
    return { name: name, country: typeof p.country === 'string' ? p.country.trim() : '' };
  }

  function parseNominatimReverse(data) {
    if (!data || !data.address || typeof data.address !== 'object') return null;
    var a = data.address;
    var candidates = [
      a.city, a.town, a.village, a.hamlet, a.isolated_dwelling,
      a.suburb, a.city_district, a.municipality, a.county, a.state, data.name
    ];
    var name = '';
    for (var i = 0; i < candidates.length; i++) {
      var cand = cleanPlaceName(candidates[i]);
      if (cand) {
        name = cand;
        break;
      }
    }
    if (!name) return null;
    return { name: name, country: typeof a.country === 'string' ? a.country.trim() : '' };
  }

  async function reverseGeocode(lat, lon, opts) {
    var options = opts || {};
    var rLat = roundCoord(lat);
    var rLon = roundCoord(lon);
    var cacheKey = 'rev_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);
    if (!options.force) {
      var hit = getMem(cacheKey);
      if (hit) return hit;
    }

    var providers = [
      {
        url: 'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' +
          encodeURIComponent(String(rLat)) + '&longitude=' + encodeURIComponent(String(rLon)) +
          '&localityLanguage=ru',
        parse: parseBigDataCloudReverse
      },
      {
        url: 'https://photon.komoot.io/reverse?lat=' +
          encodeURIComponent(String(rLat)) + '&lon=' + encodeURIComponent(String(rLon)),
        parse: parsePhotonReverse
      },
      {
        url: 'https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' +
          encodeURIComponent(String(rLat)) + '&lon=' + encodeURIComponent(String(rLon)) +
          '&accept-language=ru&zoom=12',
        parse: parseNominatimReverse
      }
    ];

    for (var i = 0; i < providers.length; i++) {
      if (options.signal && options.signal.aborted) break;
      try {
        var raw = await fetchJson(providers[i].url, {
          signal: options.signal,
          timeoutMs: 5000,
          force: Boolean(options.force)
        });
        var parsed = providers[i].parse(raw);
        if (parsed && parsed.name) {
          setMem(cacheKey, parsed);
          return parsed;
        }
      } catch (e) {
        if (e && e.name === 'AbortError' && options.signal && options.signal.aborted) {
          return null;
        }
      }
    }
    return null;
  }

  async function fetchCurrentBatch(cities, opts) {
    if (!Array.isArray(cities) || !cities.length) return [];
    var list = cities.slice(0, 8);
    var lats = [];
    var lons = [];
    list.forEach(function (c) {
      lats.push(String(roundCoord(c && c.lat)));
      lons.push(String(roundCoord(c && c.lon)));
    });
    var options = opts || {};
    var params = [
      'latitude=' + encodeURIComponent(lats.join(',')),
      'longitude=' + encodeURIComponent(lons.join(',')),
      'current=temperature_2m,weather_code,is_day,wind_speed_10m',
      'wind_speed_unit=ms',
      'timezone=auto'
    ].join('&');
    var url = 'https://api.open-meteo.com/v1/forecast?' + params;
    var key = 'batch_' + lats.join('_') + '_' + lons.join('_');
    var raw = await fetchJson(url, {
      signal: options.signal,
      timeoutMs: 6000,
      cacheKey: key,
      force: Boolean(options.force)
    });
    var arr = Array.isArray(raw) ? raw : (raw && typeof raw === 'object' ? [raw] : []);
    var now = Date.now();
    return list.map(function (_, idx) {
      var item = arr[idx];
      if (!item || !item.current || typeof item.current.temperature_2m !== 'number' || !Number.isFinite(item.current.temperature_2m)) {
        return null;
      }
      var cur = item.current;
      return {
        temp: cur.temperature_2m,
        weatherCode: typeof cur.weather_code === 'number' && Number.isFinite(cur.weather_code) ? cur.weather_code : 3,
        isDay: typeof cur.is_day === 'number' ? cur.is_day === 1 : true,
        windSpeedMs: typeof cur.wind_speed_10m === 'number' && Number.isFinite(cur.wind_speed_10m) ? cur.wind_speed_10m : null,
        t: now
      };
    });
  }

  async function fetchExtendedForecast(lat, lon, opts) {
    var options = opts || {};
    var rLat = roundCoord(lat);
    var rLon = roundCoord(lon);
    var detParams = [
      'latitude=' + encodeURIComponent(String(rLat)),
      'longitude=' + encodeURIComponent(String(rLon)),
      'daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,daylight_duration,uv_index_max,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max',
      'wind_speed_unit=ms',
      'timezone=auto',
      'forecast_days=16'
    ].join('&');
    var ensParams = [
      'latitude=' + encodeURIComponent(String(rLat)),
      'longitude=' + encodeURIComponent(String(rLon)),
      'daily=temperature_2m_max,temperature_2m_min,precipitation_sum,weather_code,wind_speed_10m_max',
      'models=gfs_seamless',
      'wind_speed_unit=ms',
      'timezone=auto',
      'forecast_days=30'
    ].join('&');

    var detUrl = 'https://api.open-meteo.com/v1/forecast?' + detParams;
    var ensUrl = 'https://ensemble-api.open-meteo.com/v1/ensemble?' + ensParams;
    var detKey = 'det16_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);
    var ensKey = 'ens30_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);

    var detErr = null;
    var ensErr = null;
    var detPromise = fetchJson(detUrl, {
      signal: options.signal,
      timeoutMs: 9000,
      cacheKey: detKey,
      force: Boolean(options.force)
    }).then(function (raw) {
      if (raw && raw.error) throw new Error(raw.reason || 'Ошибка Open-Meteo 16d');
      return raw;
    }).catch(function (err) {
      if (err && err.name === 'AbortError') throw err;
      detErr = err;
      return null;
    });

    var ensPromise = fetchJson(ensUrl, {
      signal: options.signal,
      timeoutMs: 10000,
      cacheKey: ensKey,
      force: Boolean(options.force)
    }).then(function (raw) {
      if (raw && raw.error) throw new Error(raw.reason || 'Ошибка Open-Meteo 30d');
      return raw;
    }).catch(function (err) {
      if (err && err.name === 'AbortError') throw err;
      ensErr = err;
      return null;
    });

    var res = await Promise.all([detPromise, ensPromise]);
    if (!res[0] && !res[1]) {
      throw detErr || ensErr || new Error('Не удалось загрузить расширенный прогноз');
    }
    return { det: res[0], ens: res[1] };
  }

  async function fetchModelConsensus(lat, lon, opts) {
    var options = opts || {};
    var rLat = roundCoord(lat);
    var rLon = roundCoord(lon);
    var params = [
      'latitude=' + encodeURIComponent(String(rLat)),
      'longitude=' + encodeURIComponent(String(rLon)),
      'daily=temperature_2m_max,temperature_2m_min,precipitation_sum',
      'models=ecmwf_ifs025,icon_seamless,gfs_seamless',
      'forecast_days=6',
      'timezone=auto'
    ].join('&');
    var url = 'https://api.open-meteo.com/v1/forecast?' + params;
    var key = 'models_' + rLat.toFixed(3) + '_' + rLon.toFixed(3);
    var raw = await fetchJson(url, {
      signal: options.signal,
      timeoutMs: 8000,
      cacheKey: key,
      force: Boolean(options.force)
    });
    if (raw && raw.error) throw new Error(raw.reason || 'Ошибка сравнения моделей');
    return raw;
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Api = {
    roundCoord: roundCoord,
    clearMemCache: clearMemCache,
    fetchWeather: fetchWeather,
    fetchExtendedForecast: fetchExtendedForecast,
    fetchModelConsensus: fetchModelConsensus,
    fetchCurrentBatch: fetchCurrentBatch,
    fetchAqi: fetchAqi,
    searchCities: searchCities,
    reverseGeocode: reverseGeocode,
    parseBigDataCloudReverse: parseBigDataCloudReverse,
    parsePhotonReverse: parsePhotonReverse,
    parseNominatimReverse: parseNominatimReverse
  };
})(window);
