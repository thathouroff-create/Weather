(function (root) {
  'use strict';

  var APP_VERSION = '1.7.0';
  var FORECAST_DAYS = 6;
  var FALLBACK_LOCATION_NAME = 'Моё местоположение';

  var WMO_MAP = {
    0: { desc: 'Ясно', iconDay: 'clear-day', iconNight: 'clear-night', effect: 'clear' },
    1: { desc: 'Преимущественно ясно', iconDay: 'partly-cloudy-day', iconNight: 'partly-cloudy-night', effect: 'clear' },
    2: { desc: 'Переменная облачность', iconDay: 'partly-cloudy-day', iconNight: 'partly-cloudy-night', effect: 'cloudy' },
    3: { desc: 'Пасмурно', iconDay: 'cloudy', iconNight: 'cloudy', effect: 'cloudy' },
    45: { desc: 'Туман', iconDay: 'fog', iconNight: 'fog', effect: 'fog' },
    48: { desc: 'Изморозь и туман', iconDay: 'fog', iconNight: 'fog', effect: 'fog' },
    51: { desc: 'Слабая морось', iconDay: 'drizzle', iconNight: 'drizzle', effect: 'rain' },
    53: { desc: 'Умеренная морось', iconDay: 'drizzle', iconNight: 'drizzle', effect: 'rain' },
    55: { desc: 'Сильная морось', iconDay: 'drizzle', iconNight: 'drizzle', effect: 'rain' },
    56: { desc: 'Ледяная морось', iconDay: 'freezing-rain', iconNight: 'freezing-rain', effect: 'rain' },
    57: { desc: 'Сильная ледяная морось', iconDay: 'freezing-rain', iconNight: 'freezing-rain', effect: 'rain' },
    61: { desc: 'Небольшой дождь', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    63: { desc: 'Умеренный дождь', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    65: { desc: 'Сильный дождь', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    66: { desc: 'Ледяной дождь', iconDay: 'freezing-rain', iconNight: 'freezing-rain', effect: 'rain' },
    67: { desc: 'Сильный ледяной дождь', iconDay: 'freezing-rain', iconNight: 'freezing-rain', effect: 'rain' },
    71: { desc: 'Небольшой снег', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    73: { desc: 'Умеренный снег', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    75: { desc: 'Сильный снег', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    77: { desc: 'Снежные зёрна', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    80: { desc: 'Слабый ливень', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    81: { desc: 'Ливень', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    82: { desc: 'Сильный ливень', iconDay: 'rain', iconNight: 'rain', effect: 'rain' },
    85: { desc: 'Снегопад', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    86: { desc: 'Сильный снегопад', iconDay: 'snow', iconNight: 'snow', effect: 'snow' },
    95: { desc: 'Гроза', iconDay: 'thunderstorm', iconNight: 'thunderstorm', effect: 'storm' },
    96: { desc: 'Гроза с небольшим градом', iconDay: 'thunderstorm', iconNight: 'thunderstorm', effect: 'storm' },
    99: { desc: 'Гроза с сильным градом', iconDay: 'thunderstorm', iconNight: 'thunderstorm', effect: 'storm' }
  };

  var DEFAULT_WMO = { desc: 'Облачно', iconDay: 'cloudy', iconNight: 'cloudy', effect: 'cloudy' };

  var AQI_LEVELS = {
    1: {
      label: 'Чисто',
      statusLabel: 'Хорошо',
      badgeClass: 'badge-good',
      dotClass: 'aqi-good',
      advice: 'Воздух чистый, отлично подходит для прогулок, проветривания и спорта на улице.'
    },
    2: {
      label: 'Норма',
      statusLabel: 'Норма',
      badgeClass: 'badge-fair',
      dotClass: 'aqi-fair',
      advice: 'Приемлемое качество воздуха для большинства людей. Особых ограничений нет.'
    },
    3: {
      label: 'Средне',
      statusLabel: 'Умеренно',
      badgeClass: 'badge-moderate',
      dotClass: 'aqi-moderate',
      advice: 'Умеренное загрязнение — чувствительным людям лучше снизить длительные нагрузки на улице.'
    },
    4: {
      label: 'Плохо',
      statusLabel: 'Плохо',
      badgeClass: 'badge-poor',
      dotClass: 'aqi-poor',
      advice: 'Плохой воздух — сократите время на улице и по возможности держите окна закрытыми.'
    },
    5: {
      label: 'Опасно',
      statusLabel: 'Опасно',
      badgeClass: 'badge-hazardous',
      dotClass: 'aqi-hazardous',
      advice: 'Опасный уровень загрязнения — избегайте нагрузок на улице, используйте очиститель воздуха.'
    }
  };

  var POLLUTANT_META = {
    pm2_5: {
      label: 'PM2.5',
      title: 'Мелкая пыль',
      hint: 'Проникает глубоко в лёгкие (выхлопы, дым, отопление).',
      unit: 'мкг/м³',
      limits: [10, 20, 25, 50]
    },
    pm10: {
      label: 'PM10',
      title: 'Крупная пыль',
      hint: 'Дорожная пыль, песок и пыльца — раздражают дыхательные пути.',
      unit: 'мкг/м³',
      limits: [20, 40, 50, 100]
    },
    no2: {
      label: 'NO₂',
      title: 'Диоксид азота',
      hint: 'Образуется в основном от транспорта и ТЭЦ.',
      unit: 'мкг/м³',
      limits: [40, 90, 120, 230]
    },
    o3: {
      label: 'O₃',
      title: 'Приземный озон',
      hint: 'Растёт в солнечную жару, при избытке вызывает першение.',
      unit: 'мкг/м³',
      limits: [50, 100, 130, 240]
    },
    so2: {
      label: 'SO₂',
      title: 'Диоксид серы',
      hint: 'Промышленные выбросы и сжигание угля/топлива.',
      unit: 'мкг/м³',
      limits: [100, 200, 350, 500]
    },
    co: {
      label: 'CO',
      title: 'Угарный газ',
      hint: 'Снижает перенос кислорода кровью при высоких концентрациях.',
      unit: 'мкг/м³',
      limits: [4000, 7000, 10000, 15000]
    }
  };

  var POLLEN_META = {
    alder_pollen: { label: 'Ольха', limits: [10, 50, 100, 200] },
    birch_pollen: { label: 'Берёза', limits: [10, 50, 100, 200] },
    grass_pollen: { label: 'Злаки', limits: [5, 30, 60, 120] },
    mugwort_pollen: { label: 'Полынь', limits: [5, 25, 50, 100] },
    ragweed_pollen: { label: 'Амброзия', limits: [5, 20, 50, 100] }
  };

  var CONSENSUS_MODELS = [
    { id: 'ecmwf_ifs025', label: 'ECMWF' },
    { id: 'icon_seamless', label: 'ICON' },
    { id: 'gfs_seamless', label: 'GFS' }
  ];

  var WIND_DIRS = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];

  var WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  var MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
  }

  function prefersReducedMotion() {
    return Boolean(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getTempBand(tempC) {
    if (!isFiniteNum(tempC)) return 'mild';
    if (tempC <= -5) return 'freezing';
    if (tempC <= 5) return 'cold';
    if (tempC <= 17) return 'mild';
    if (tempC <= 26) return 'warm';
    return 'hot';
  }

  function getWmoMeta(code, isDay) {
    var entry = Object.prototype.hasOwnProperty.call(WMO_MAP, code) ? WMO_MAP[code] : DEFAULT_WMO;
    var daytime = isDay === undefined ? true : Boolean(isDay);
    return {
      desc: entry.desc,
      icon: daytime ? entry.iconDay : entry.iconNight,
      effect: entry.effect
    };
  }

  function extractHHMM(isoStr) {
    if (typeof isoStr !== 'string') return '—';
    var m = isoStr.match(/T(\d{2}:\d{2})/);
    if (m) return m[1];
    var hm = isoStr.match(/\b(\d{2}:\d{2})\b/);
    return hm ? hm[1] : '—';
  }

  function parseIsoDateUtc(isoDate) {
    if (typeof isoDate !== 'string') return null;
    var m = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return null;
    var y = parseInt(m[1], 10);
    var mo = parseInt(m[2], 10) - 1;
    var d = parseInt(m[3], 10);
    return new Date(Date.UTC(y, mo, d));
  }

  function formatDayShort(isoDate) {
    var dt = parseIsoDateUtc(isoDate);
    if (!dt) return '—';
    return dt.getUTCDate() + ' ' + MONTHS_SHORT[dt.getUTCMonth()];
  }

  function formatWeekdayShort(isoDate) {
    var dt = parseIsoDateUtc(isoDate);
    if (!dt) return '—';
    return WEEKDAYS_SHORT[dt.getUTCDay()];
  }

  function formatDailyCardTitle(isoDate, index) {
    var datePart = formatDayShort(isoDate);
    if (index === 0) return 'Сегодня, ' + datePart;
    if (index === 1) return 'Завтра, ' + datePart;
    return formatWeekdayShort(isoDate) + ', ' + datePart;
  }

  function formatClockFromTimestamp(tsMs) {
    if (!isFiniteNum(tsMs)) return '—';
    var d = new Date(tsMs);
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return hh + ':' + mm;
  }

  function coordKey(lat, lon) {
    if (!isFiniteNum(lat) || !isFiniteNum(lon)) return '';
    return lat.toFixed(2) + ',' + lon.toFixed(2);
  }

  function wmoSeverity(code) {
    if (code >= 95) return 7;
    if (code === 56 || code === 57 || code === 66 || code === 67) return 6;
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 5;
    if ((code >= 61 && code <= 65) || (code >= 80 && code <= 82)) return 4;
    if (code >= 51 && code <= 55) return 3;
    if (code === 45 || code === 48) return 2;
    if (code === 3) return 1;
    return 0;
  }

  function parseMinutesOfDay(isoStr) {
    var hhmm = extractHHMM(isoStr);
    if (hhmm === '—') return null;
    var parts = hhmm.split(':');
    var h = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
    return h * 60 + m;
  }

  function formatDurationMinutes(totalMin) {
    if (!isFiniteNum(totalMin) || totalMin < 0) return '';
    var rounded = Math.round(totalMin);
    var h = Math.floor(rounded / 60);
    var m = rounded % 60;
    if (h > 0) return h + 'ч ' + String(m).padStart(2, '0') + 'м';
    return m + ' мин';
  }

  function buildDayParts(dateStr, hTimes, hTemps, hCodes, hIsDay, hPrecipProb, hPrecipMm, hWind) {
    var buckets = [
      { key: 'night', label: 'Ночь', minH: 0, maxH: 5, temps: [], codes: [], isDays: [], probs: [], mms: [], winds: [] },
      { key: 'morning', label: 'Утро', minH: 6, maxH: 11, temps: [], codes: [], isDays: [], probs: [], mms: [], winds: [] },
      { key: 'day', label: 'День', minH: 12, maxH: 17, temps: [], codes: [], isDays: [], probs: [], mms: [], winds: [] },
      { key: 'evening', label: 'Вечер', minH: 18, maxH: 23, temps: [], codes: [], isDays: [], probs: [], mms: [], winds: [] }
    ];
    if (typeof dateStr !== 'string' || !dateStr) return [];

    for (var i = 0; i < hTimes.length; i++) {
      var ts = hTimes[i];
      if (typeof ts !== 'string' || ts.slice(0, 10) !== dateStr) continue;
      var hour = parseInt(ts.slice(11, 13), 10);
      if (!Number.isFinite(hour)) continue;
      var b = null;
      for (var bi = 0; bi < buckets.length; bi++) {
        if (hour >= buckets[bi].minH && hour <= buckets[bi].maxH) {
          b = buckets[bi];
          break;
        }
      }
      if (!b) continue;
      if (isFiniteNum(hTemps[i])) b.temps.push(hTemps[i]);
      if (isFiniteNum(hCodes[i])) b.codes.push(hCodes[i]);
      if (hIsDay.length > i && isFiniteNum(hIsDay[i])) b.isDays.push(hIsDay[i] === 1);
      if (isFiniteNum(hPrecipProb[i])) b.probs.push(hPrecipProb[i]);
      if (isFiniteNum(hPrecipMm[i])) b.mms.push(hPrecipMm[i]);
      if (isFiniteNum(hWind[i])) b.winds.push(hWind[i]);
    }

    var out = [];
    buckets.forEach(function (b) {
      if (!b.temps.length && !b.codes.length) return;
      var avgTemp = null;
      if (b.temps.length) {
        var sum = 0;
        for (var ti = 0; ti < b.temps.length; ti++) sum += b.temps[ti];
        avgTemp = sum / b.temps.length;
      }
      var repCode = 3;
      var bestSev = -1;
      for (var ci = 0; ci < b.codes.length; ci++) {
        var sev = wmoSeverity(b.codes[ci]);
        if (sev >= bestSev) {
          bestSev = sev;
          repCode = b.codes[ci];
        }
      }
      var isDayPart;
      if (b.isDays.length > 0) {
        var dayTrueCount = 0;
        for (var di = 0; di < b.isDays.length; di++) {
          if (b.isDays[di]) dayTrueCount++;
        }
        isDayPart = dayTrueCount * 2 >= b.isDays.length;
      } else {
        isDayPart = b.key === 'morning' || b.key === 'day';
      }
      var maxProb = b.probs.length ? Math.round(Math.max.apply(null, b.probs)) : null;
      var sumMm = b.mms.length ? Math.round(b.mms.reduce(function (a, c) { return a + c; }, 0) * 10) / 10 : null;
      var maxWind = b.winds.length ? Math.round(Math.max.apply(null, b.winds)) : null;
      out.push({
        key: b.key,
        label: b.label,
        temp: avgTemp,
        weatherCode: repCode,
        isDay: isDayPart,
        precipProb: maxProb,
        precipMm: sumMm,
        windSpeedMs: maxWind
      });
    });
    return out;
  }

  function normalizeOpenMeteo(raw, cityMeta) {
    if (!raw || typeof raw !== 'object' || !raw.current || !raw.hourly || !raw.daily) {
      throw new Error('Некорректный ответ погодного сервиса');
    }

    var cur = raw.current;
    var hTimes = Array.isArray(raw.hourly.time) ? raw.hourly.time : [];
    var hTemps = Array.isArray(raw.hourly.temperature_2m) ? raw.hourly.temperature_2m : [];
    var hFeels = Array.isArray(raw.hourly.apparent_temperature) ? raw.hourly.apparent_temperature : [];
    var hCodes = Array.isArray(raw.hourly.weather_code) ? raw.hourly.weather_code : [];
    var hIsDay = Array.isArray(raw.hourly.is_day) ? raw.hourly.is_day : [];
    var hVis = Array.isArray(raw.hourly.visibility) ? raw.hourly.visibility : [];
    var hPrecip = Array.isArray(raw.hourly.precipitation_probability) ? raw.hourly.precipitation_probability : [];
    var hPrecipMm = Array.isArray(raw.hourly.precipitation) ? raw.hourly.precipitation : [];
    var hSnowCm = Array.isArray(raw.hourly.snowfall) ? raw.hourly.snowfall : [];
    var hWind = Array.isArray(raw.hourly.wind_speed_10m) ? raw.hourly.wind_speed_10m : [];
    var hGusts = Array.isArray(raw.hourly.wind_gusts_10m) ? raw.hourly.wind_gusts_10m : [];
    var hPress = Array.isArray(raw.hourly.surface_pressure) ? raw.hourly.surface_pressure : [];

    var curTimeIso = typeof cur.time === 'string' ? cur.time : '';
    var curHourPrefix = curTimeIso.length >= 13 ? curTimeIso.slice(0, 13) : '';
    var startIdx = 0;
    if (curHourPrefix) {
      for (var i = 0; i < hTimes.length; i++) {
        if (typeof hTimes[i] === 'string' && hTimes[i].slice(0, 13) >= curHourPrefix) {
          startIdx = i;
          break;
        }
      }
    }

    var yesterdayTempDelta = null;
    if (startIdx >= 24 && isFiniteNum(cur.temperature_2m) && isFiniteNum(hTemps[startIdx - 24])) {
      yesterdayTempDelta = Math.round(cur.temperature_2m - hTemps[startIdx - 24]);
    }

    var recentPrecipMm = 0;
    var hasRecentPrecipData = false;
    var rpStart = Math.max(0, startIdx - 12);
    for (var rp = rpStart; rp <= startIdx && rp < hTimes.length; rp++) {
      var rpMm = isFiniteNum(hPrecipMm[rp]) ? hPrecipMm[rp] : 0;
      var rpSnow = isFiniteNum(hSnowCm[rp]) ? hSnowCm[rp] : 0;
      if (isFiniteNum(hPrecipMm[rp]) || isFiniteNum(hSnowCm[rp])) {
        hasRecentPrecipData = true;
      }
      if (rpMm > 0) {
        recentPrecipMm += rpMm;
      } else if (rpSnow > 0) {
        recentPrecipMm += rpSnow * 0.7;
      }
    }
    recentPrecipMm = hasRecentPrecipData ? Math.round(recentPrecipMm * 10) / 10 : null;

    var hourly24 = [];
    var endIdx24 = Math.min(hTimes.length, startIdx + 24);
    for (var j = startIdx; j < endIdx24; j++) {
      var hCode = isFiniteNum(hCodes[j]) ? hCodes[j] : 3;
      var hDay = hIsDay.length > j && isFiniteNum(hIsDay[j]) ? hIsDay[j] === 1 : true;
      var isNowSlot = j === startIdx;
      hourly24.push({
        timeIso: hTimes[j],
        label: isNowSlot ? 'Сейчас' : extractHHMM(hTimes[j]),
        temp: isNowSlot
          ? (isFiniteNum(cur.temperature_2m) ? cur.temperature_2m : (isFiniteNum(hTemps[j]) ? hTemps[j] : null))
          : (isFiniteNum(hTemps[j]) ? hTemps[j] : null),
        feelsLike: isNowSlot
          ? (isFiniteNum(cur.apparent_temperature) ? cur.apparent_temperature : (isFiniteNum(hFeels[j]) ? hFeels[j] : null))
          : (isFiniteNum(hFeels[j]) ? hFeels[j] : null),
        weatherCode: isNowSlot && isFiniteNum(cur.weather_code) ? cur.weather_code : hCode,
        isDay: isNowSlot && isFiniteNum(cur.is_day) ? cur.is_day === 1 : hDay,
        precipProb: isFiniteNum(hPrecip[j]) ? Math.round(hPrecip[j]) : null,
        precipMm: isFiniteNum(hPrecipMm[j]) ? Math.round(hPrecipMm[j] * 10) / 10 : null,
        snowCm: isFiniteNum(hSnowCm[j]) ? Math.round(hSnowCm[j] * 10) / 10 : null,
        windSpeedMs: isNowSlot && isFiniteNum(cur.wind_speed_10m)
          ? cur.wind_speed_10m
          : (isFiniteNum(hWind[j]) ? hWind[j] : null),
        windGustsMs: isNowSlot && isFiniteNum(cur.wind_gusts_10m)
          ? cur.wind_gusts_10m
          : (isFiniteNum(hGusts[j]) ? hGusts[j] : null)
      });
    }
    var hourly = hourly24.slice(0, 12);

    var dTimes = Array.isArray(raw.daily.time) ? raw.daily.time : [];
    var dMax = Array.isArray(raw.daily.temperature_2m_max) ? raw.daily.temperature_2m_max : [];
    var dMin = Array.isArray(raw.daily.temperature_2m_min) ? raw.daily.temperature_2m_min : [];
    var dCodes = Array.isArray(raw.daily.weather_code) ? raw.daily.weather_code : [];
    var dSunrise = Array.isArray(raw.daily.sunrise) ? raw.daily.sunrise : [];
    var dSunset = Array.isArray(raw.daily.sunset) ? raw.daily.sunset : [];
    var dDaylight = Array.isArray(raw.daily.daylight_duration) ? raw.daily.daylight_duration : [];
    var dUv = Array.isArray(raw.daily.uv_index_max) ? raw.daily.uv_index_max : [];
    var dPrecip = Array.isArray(raw.daily.precipitation_probability_max) ? raw.daily.precipitation_probability_max : [];
    var dPrecipSum = Array.isArray(raw.daily.precipitation_sum) ? raw.daily.precipitation_sum : [];
    var dWindMax = Array.isArray(raw.daily.wind_speed_10m_max) ? raw.daily.wind_speed_10m_max : [];
    var dGustsMax = Array.isArray(raw.daily.wind_gusts_10m_max) ? raw.daily.wind_gusts_10m_max : [];

    var dailyStartIdx = 0;
    if (curTimeIso.length >= 10) {
      var curDatePrefix = curTimeIso.slice(0, 10);
      var foundDailyIdx = dTimes.indexOf(curDatePrefix);
      if (foundDailyIdx >= 0) dailyStartIdx = foundDailyIdx;
    }

    var daily = [];
    var dayCount = Math.min(FORECAST_DAYS, Math.max(0, dTimes.length - dailyStartIdx));
    for (var k = dailyStartIdx; k < dailyStartIdx + dayCount; k++) {
      var tMax = isFiniteNum(dMax[k]) ? dMax[k] : null;
      var tMin = isFiniteNum(dMin[k]) ? dMin[k] : null;
      var tempAvg = (tMax !== null && tMin !== null)
        ? (tMin + tMax) / 2
        : (tMax !== null ? tMax : tMin);
      daily.push({
        date: dTimes[k],
        tempMin: tMin,
        tempMax: tMax,
        tempAvg: tempAvg,
        weatherCode: isFiniteNum(dCodes[k]) ? dCodes[k] : 3,
        sunrise: typeof dSunrise[k] === 'string' ? dSunrise[k] : '',
        sunset: typeof dSunset[k] === 'string' ? dSunset[k] : '',
        daylightSec: isFiniteNum(dDaylight[k]) ? dDaylight[k] : null,
        uvMax: isFiniteNum(dUv[k]) ? dUv[k] : null,
        precipProb: isFiniteNum(dPrecip[k]) ? Math.round(dPrecip[k]) : null,
        precipSum: isFiniteNum(dPrecipSum[k]) ? Math.round(dPrecipSum[k] * 10) / 10 : null,
        windMax: isFiniteNum(dWindMax[k]) ? dWindMax[k] : null,
        gustsMax: isFiniteNum(dGustsMax[k]) ? dGustsMax[k] : null,
        parts: buildDayParts(dTimes[k], hTimes, hTemps, hCodes, hIsDay, hPrecip, hPrecipMm, hWind)
      });
    }

    var rawVis = hVis.length > startIdx ? hVis[startIdx] : null;
    var visibilityM = isFiniteNum(rawVis) && rawVis >= 0 ? rawVis : null;
    var rawCurPrecip = hPrecip.length > startIdx ? hPrecip[startIdx] : null;
    var precipProb = isFiniteNum(rawCurPrecip) ? Math.round(rawCurPrecip) : (daily[0] ? daily[0].precipProb : null);
    var uvIndex = isFiniteNum(cur.uv_index) ? cur.uv_index : (daily[0] ? daily[0].uvMax : null);

    var curPress = isFiniteNum(cur.surface_pressure) ? cur.surface_pressure : null;
    var pressureDeltaHpa = null;
    var pressureTrend = null;
    if (curPress !== null && hPress.length) {
      if (startIdx >= 3 && isFiniteNum(hPress[startIdx - 3])) {
        pressureDeltaHpa = Math.round((curPress - hPress[startIdx - 3]) * 10) / 10;
      } else if (startIdx + 3 < hPress.length && isFiniteNum(hPress[startIdx + 3]) && isFiniteNum(hPress[startIdx])) {
        pressureDeltaHpa = Math.round((hPress[startIdx + 3] - hPress[startIdx]) * 10) / 10;
      }
      if (pressureDeltaHpa !== null) {
        if (pressureDeltaHpa >= 1.2) pressureTrend = 'up';
        else if (pressureDeltaHpa <= -1.2) pressureTrend = 'down';
        else pressureTrend = 'steady';
      }
    }

    var daylightSec = daily[0] ? daily[0].daylightSec : null;
    var daylightDeltaMin = (daily[0] && daily[1] && isFiniteNum(daily[0].daylightSec) && isFiniteNum(daily[1].daylightSec))
      ? Math.round((daily[1].daylightSec - daily[0].daylightSec) / 60)
      : null;

    var safeMeta = cityMeta || {};
    var lat = isFiniteNum(safeMeta.lat) ? safeMeta.lat : (isFiniteNum(raw.latitude) ? raw.latitude : 0);
    var lon = isFiniteNum(safeMeta.lon) ? safeMeta.lon : (isFiniteNum(raw.longitude) ? raw.longitude : 0);
    var rawName = typeof safeMeta.name === 'string' ? safeMeta.name.trim() : '';
    var name = (rawName && !isCoordinateName(rawName)) ? rawName : FALLBACK_LOCATION_NAME;

    return {
      city: {
        name: name,
        country: typeof safeMeta.country === 'string' ? safeMeta.country : '',
        lat: lat,
        lon: lon,
        timezone: typeof raw.timezone === 'string' ? raw.timezone : '',
        utcOffsetSec: isFiniteNum(raw.utc_offset_seconds) ? raw.utc_offset_seconds : null
      },
      current: {
        temp: isFiniteNum(cur.temperature_2m) ? cur.temperature_2m : null,
        yesterdayTempDelta: yesterdayTempDelta,
        feelsLike: isFiniteNum(cur.apparent_temperature) ? cur.apparent_temperature : (isFiniteNum(cur.temperature_2m) ? cur.temperature_2m : null),
        humidity: isFiniteNum(cur.relative_humidity_2m) ? Math.round(cur.relative_humidity_2m) : null,
        dewPoint: isFiniteNum(cur.dew_point_2m) ? cur.dew_point_2m : null,
        pressureHpa: curPress,
        pressureTrend: pressureTrend,
        pressureDeltaHpa: pressureDeltaHpa,
        windSpeedMs: isFiniteNum(cur.wind_speed_10m) ? cur.wind_speed_10m : null,
        windGustsMs: isFiniteNum(cur.wind_gusts_10m) ? cur.wind_gusts_10m : null,
        windDeg: isFiniteNum(cur.wind_direction_10m) ? cur.wind_direction_10m : null,
        clouds: isFiniteNum(cur.cloud_cover) ? Math.round(cur.cloud_cover) : null,
        weatherCode: isFiniteNum(cur.weather_code) ? cur.weather_code : 3,
        isDay: isFiniteNum(cur.is_day) ? cur.is_day === 1 : true,
        visibilityM: visibilityM,
        precipProb: precipProb,
        recentPrecipMm: recentPrecipMm,
        uvIndex: uvIndex,
        sunrise: daily[0] ? daily[0].sunrise : '',
        sunset: daily[0] ? daily[0].sunset : '',
        daylightSec: daylightSec,
        daylightDeltaMin: daylightDeltaMin,
        timeIso: curTimeIso
      },
      hourly: hourly,
      hourly24: hourly24,
      daily: daily
    };
  }

  function getPollutantAssessment(key, value) {
    var meta = POLLUTANT_META[key];
    if (!meta || !isFiniteNum(value)) {
      return {
        level: 0,
        statusLabel: 'Нет данных',
        badgeClass: 'badge-neutral',
        dotClass: 'aqi-unknown',
        normMax: meta ? meta.limits[1] : null,
        isWithinNorm: false
      };
    }
    var l = meta.limits;
    var level = 1;
    if (value <= l[0]) level = 1;
    else if (value <= l[1]) level = 2;
    else if (value <= l[2]) level = 3;
    else if (value <= l[3]) level = 4;
    else level = 5;

    var lvMeta = AQI_LEVELS[level];
    return {
      level: level,
      statusLabel: lvMeta.statusLabel,
      badgeClass: lvMeta.badgeClass,
      dotClass: lvMeta.dotClass,
      normMax: l[1],
      isWithinNorm: value <= l[1]
    };
  }

  function classifyPollutant(key, value) {
    return getPollutantAssessment(key, value).dotClass;
  }

  function normalizeAqi(raw) {
    if (!raw || typeof raw !== 'object' || raw.error || !raw.current) return null;
    var cur = raw.current;
    var euAqi = isFiniteNum(cur.european_aqi) ? cur.european_aqi : null;
    if (euAqi === null) return null;

    var level = 1;
    if (euAqi <= 20) level = 1;
    else if (euAqi <= 40) level = 2;
    else if (euAqi <= 60) level = 3;
    else if (euAqi <= 80) level = 4;
    else level = 5;

    var rawMap = {
      pm2_5: cur.pm2_5,
      pm10: cur.pm10,
      no2: cur.nitrogen_dioxide,
      o3: cur.ozone,
      so2: cur.sulphur_dioxide,
      co: cur.carbon_monoxide
    };

    var components = [];
    Object.keys(POLLUTANT_META).forEach(function (k) {
      var val = rawMap[k];
      if (isFiniteNum(val)) {
        var metaItem = POLLUTANT_META[k];
        var assessment = getPollutantAssessment(k, val);
        var unit = metaItem.unit;
        var displayVal = Math.round(val * 10) / 10;
        var normMax = assessment.normMax;
        if (k === 'co') {
          unit = 'мг/м³';
          displayVal = Math.round((val / 1000) * 100) / 100;
          normMax = 7;
        }
        components.push({
          key: k,
          label: metaItem.label,
          title: metaItem.title,
          hint: metaItem.hint,
          unit: unit,
          value: displayVal,
          level: assessment.level,
          statusLabel: assessment.statusLabel,
          badgeClass: assessment.badgeClass,
          levelClass: assessment.dotClass,
          normMax: normMax,
          isWithinNorm: assessment.isWithinNorm
        });
      }
    });

    var pollen = [];
    Object.keys(POLLEN_META).forEach(function (pk) {
      var pVal = cur[pk];
      if (isFiniteNum(pVal) && pVal >= 0) {
        var pm = POLLEN_META[pk];
        var pLim = pm.limits;
        var pLvl = 1;
        if (pVal <= pLim[0]) pLvl = 1;
        else if (pVal <= pLim[1]) pLvl = 2;
        else if (pVal <= pLim[2]) pLvl = 3;
        else if (pVal <= pLim[3]) pLvl = 4;
        else pLvl = 5;
        var pMeta = AQI_LEVELS[pLvl];
        pollen.push({
          key: pk,
          label: pm.label,
          value: Math.round(pVal * 10) / 10,
          level: pLvl,
          statusLabel: pVal === 0 ? 'Нет' : pMeta.statusLabel,
          badgeClass: pVal === 0 ? 'badge-good' : pMeta.badgeClass
        });
      }
    });

    var hourlyTrend = [];
    if (raw.hourly && Array.isArray(raw.hourly.time)) {
      var hTimes = raw.hourly.time;
      var hAqi = Array.isArray(raw.hourly.european_aqi) ? raw.hourly.european_aqi : [];
      var hPm = Array.isArray(raw.hourly.pm2_5) ? raw.hourly.pm2_5 : [];
      var curPrefix = typeof cur.time === 'string' && cur.time.length >= 13 ? cur.time.slice(0, 13) : '';
      var hStart = 0;
      if (curPrefix) {
        for (var hi = 0; hi < hTimes.length; hi++) {
          if (typeof hTimes[hi] === 'string' && hTimes[hi].slice(0, 13) >= curPrefix) {
            hStart = hi;
            break;
          }
        }
      }
      var hEnd = Math.min(hTimes.length, hStart + 12);
      for (var hj = hStart; hj < hEnd; hj++) {
        var aqiPt = isFiniteNum(hAqi[hj]) ? Math.round(hAqi[hj]) : null;
        var pmPt = isFiniteNum(hPm[hj]) ? Math.round(hPm[hj] * 10) / 10 : null;
        if (aqiPt === null && pmPt === null) continue;
        hourlyTrend.push({
          label: extractHHMM(hTimes[hj]),
          aqi: aqiPt,
          pm2_5: pmPt
        });
      }
    }

    var meta = AQI_LEVELS[level];
    return {
      europeanAqi: Math.round(euAqi),
      level: level,
      label: meta.label,
      badgeClass: meta.badgeClass,
      advice: meta.advice,
      components: components,
      pollen: pollen,
      hourlyTrend: hourlyTrend
    };
  }

  function convertTemp(c) {
    if (!isFiniteNum(c)) return null;
    return Math.round(c);
  }

  function convertWind(ms) {
    if (!isFiniteNum(ms)) return null;
    return Math.round(ms);
  }

  function windUnit() {
    return 'м/с';
  }

  function convertPressure(hpa) {
    if (!isFiniteNum(hpa)) return '—';
    return Math.round(hpa * 0.750062) + ' мм рт.ст.';
  }

  function convertVisibility(meters) {
    if (!isFiniteNum(meters) || meters < 0) return '—';
    return (meters / 1000).toFixed(1) + ' км';
  }

  function windDirectionText(deg) {
    if (!isFiniteNum(deg)) return '—';
    var normalized = ((deg % 360) + 360) % 360;
    return WIND_DIRS[Math.round(normalized / 45) % 8];
  }

  function windRotationBucket(deg) {
    if (!isFiniteNum(deg)) return 0;
    // Meteorological wind direction is where wind blows FROM; arrow points WHERE wind flows.
    var flow = (((deg + 180) % 360) + 360) % 360;
    return Math.round(flow / 22.5) % 16;
  }

  function formatUvLabel(uv) {
    if (!isFiniteNum(uv)) return '—';
    var rounded = Math.round(uv * 10) / 10;
    var cat = 'Низкий';
    if (uv >= 11) cat = 'Экстр.';
    else if (uv >= 8) cat = 'Очень выс.';
    else if (uv >= 6) cat = 'Высокий';
    else if (uv >= 3) cat = 'Средний';
    return rounded + ' · ' + cat;
  }

  function esc(str) {
    return String(str === null || str === undefined ? '' : str).replace(/[&<>'"]/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch];
    });
  }

  function safeUrl(raw) {
    if (typeof raw !== 'string') return '';
    try {
      var u = new URL(raw);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (e) {
      return '';
    }
  }

  function formatPressureTrend(trend) {
    if (trend === 'up') return '↑ растёт';
    if (trend === 'down') return '↓ падает';
    if (trend === 'steady') return '→ стабильно';
    return '';
  }

  function computeSolarEphemeris(utcMs) {
    var rad = Math.PI / 180;
    var deg = 180 / Math.PI;
    var jd = utcMs / 86400000 + 2440587.5;
    var T = (jd - 2451545.0) / 36525.0;
    var L0 = ((280.46646 + T * (36000.76983 + 0.0003032 * T)) % 360 + 360) % 360;
    var M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
    var e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
    var Mr = M * rad;
    var C = Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
      Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) +
      Math.sin(3 * Mr) * 0.000289;
    var trueLon = L0 + C;
    var omega = 125.04 - 1934.136 * T;
    var appLon = trueLon - 0.00569 - 0.00478 * Math.sin(omega * rad);
    var eps0 = 23 + (26 + (21.448 - T * (46.815 + T * (0.00059 - 0.001813 * T))) / 60) / 60;
    var eps = eps0 + 0.00256 * Math.cos(omega * rad);
    var declRad = Math.asin(Math.max(-1, Math.min(1, Math.sin(eps * rad) * Math.sin(appLon * rad))));
    var declDeg = declRad * deg;
    var y = Math.pow(Math.tan((eps / 2) * rad), 2);
    var L0r = L0 * rad;
    var eotMin = 4 * deg * (
      y * Math.sin(2 * L0r) -
      2 * e * Math.sin(Mr) +
      4 * e * y * Math.sin(Mr) * Math.cos(2 * L0r) -
      0.5 * y * y * Math.sin(4 * L0r) -
      1.25 * e * e * Math.sin(2 * Mr)
    );
    return {
      declRad: declRad,
      declDeg: declDeg,
      eotMin: eotMin
    };
  }

  function solarDeclinationDeg(dateUtc) {
    if (!(dateUtc instanceof Date) || Number.isNaN(dateUtc.getTime())) return 0;
    return computeSolarEphemeris(dateUtc.getTime()).declDeg;
  }

  function equationOfTimeMin(dateUtc) {
    if (!(dateUtc instanceof Date) || Number.isNaN(dateUtc.getTime())) return 0;
    return computeSolarEphemeris(dateUtc.getTime()).eotMin;
  }

  function parseLocalIsoToUtcMs(curTimeIso, utcOffsetSec) {
    if (typeof curTimeIso !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(curTimeIso.trim());
    if (!m) return null;
    var yyyy = Number(m[1]);
    var mm = Number(m[2]);
    var dd = Number(m[3]);
    var hh = m[4] !== undefined ? Number(m[4]) : 12;
    var mi = m[5] !== undefined ? Number(m[5]) : 0;
    var offSec = isFiniteNum(utcOffsetSec) ? utcOffsetSec : 0;
    return Date.UTC(yyyy, mm - 1, dd, hh, mi) - offSec * 1000;
  }

  function getCityNowIso(utcOffsetSec, fallbackTimeIso, nowMs) {
    if (isFiniteNum(utcOffsetSec)) {
      var baseMs = isFiniteNum(nowMs) ? nowMs : Date.now();
      var d = new Date(baseMs + utcOffsetSec * 1000);
      var yyyy = d.getUTCFullYear();
      var mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      var dd = String(d.getUTCDate()).padStart(2, '0');
      var hh = String(d.getUTCHours()).padStart(2, '0');
      var mi = String(d.getUTCMinutes()).padStart(2, '0');
      return yyyy + '-' + mm + '-' + dd + 'T' + hh + ':' + mi;
    }
    return typeof fallbackTimeIso === 'string' ? fallbackTimeIso : '';
  }

  function getSolarPosition(latDeg, lonDeg, curTimeIso, utcOffsetSec) {
    if (!isFiniteNum(latDeg)) return null;
    var curMin = parseMinutesOfDay(curTimeIso);
    if (curMin === null) return null;
    var tzHours = isFiniteNum(utcOffsetSec)
      ? (utcOffsetSec / 3600)
      : (isFiniteNum(lonDeg) ? Math.round(lonDeg / 15) : 0);
    var lon = isFiniteNum(lonDeg) ? lonDeg : tzHours * 15;
    var utcMs = parseLocalIsoToUtcMs(curTimeIso, tzHours * 3600);
    if (utcMs === null) return null;

    var rad = Math.PI / 180;
    var deg = 180 / Math.PI;
    var eph = computeSolarEphemeris(utcMs);
    var declRad = eph.declRad;
    var latRad = latDeg * rad;

    var trueSolarMin = (((curMin + eph.eotMin + 4 * lon - tzHours * 60) % 1440) + 1440) % 1440;
    var hourAngleDeg = trueSolarMin / 4 - 180;
    var haRad = hourAngleDeg * rad;

    var sinGeomAlt = Math.max(-1, Math.min(1,
      Math.sin(latRad) * Math.sin(declRad) +
      Math.cos(latRad) * Math.cos(declRad) * Math.cos(haRad)
    ));
    var geomAltDeg = Math.asin(sinGeomAlt) * deg;

    var refrDeg = 0;
    if (geomAltDeg > 85) {
      refrDeg = 0;
    } else if (geomAltDeg > 5) {
      var t = Math.tan(geomAltDeg * rad);
      refrDeg = (58.1 / t - 0.07 / (t * t * t) + 0.000086 / Math.pow(t, 5)) / 3600;
    } else if (geomAltDeg > -0.575) {
      var h = geomAltDeg;
      refrDeg = (1735 + h * (-518.2 + h * (103.4 + h * (-12.79 + h * 0.711)))) / 3600;
    }
    var altitudeDeg = Math.round((geomAltDeg + refrDeg) * 10) / 10;

    var east = -Math.cos(declRad) * Math.sin(haRad);
    var north = Math.cos(latRad) * Math.sin(declRad) - Math.sin(latRad) * Math.cos(declRad) * Math.cos(haRad);
    var azimuthDeg = Math.round((((Math.atan2(east, north) * deg) + 360) % 360) * 10) / 10;
    var compassRu = windDirectionText(azimuthDeg);

    var noonSin = Math.max(-1, Math.min(1, Math.sin(latRad) * Math.sin(declRad) + Math.cos(latRad) * Math.cos(declRad)));
    var midSin = Math.max(-1, Math.min(1, Math.sin(latRad) * Math.sin(declRad) - Math.cos(latRad) * Math.cos(declRad)));
    var noonAltitudeDeg = Math.round((Math.asin(noonSin) * deg) * 10) / 10;
    var midnightAltitudeDeg = Math.round((Math.asin(midSin) * deg) * 10) / 10;

    var denom = Math.cos(latRad) * Math.cos(declRad);
    var cosH0 = Math.abs(denom) > 1e-6
      ? (Math.sin(-0.833 * rad) - Math.sin(latRad) * Math.sin(declRad)) / denom
      : 0;
    var solarNoonMin = (((720 - 4 * lon - eph.eotMin + tzHours * 60) % 1440) + 1440) % 1440;

    var twilightPhase = 'night';
    var twilightLabelRu = '';
    if (geomAltDeg >= -0.833) {
      twilightPhase = 'day';
    } else if (geomAltDeg >= -6) {
      twilightPhase = 'civil';
      twilightLabelRu = 'сумерки';
    } else if (geomAltDeg >= -12) {
      twilightPhase = 'nautical';
      twilightLabelRu = 'нав. сумерки';
    } else if (geomAltDeg >= -18) {
      twilightPhase = 'astronomical';
      twilightLabelRu = 'астр. сумерки';
    }

    return {
      altitudeDeg: altitudeDeg,
      geomAltitudeDeg: Math.round(geomAltDeg * 10) / 10,
      azimuthDeg: azimuthDeg,
      compassRu: compassRu,
      hourAngleDeg: Math.round(hourAngleDeg * 10) / 10,
      declinationDeg: Math.round(eph.declDeg * 100) / 100,
      eotMin: Math.round(eph.eotMin * 10) / 10,
      noonAltitudeDeg: noonAltitudeDeg,
      midnightAltitudeDeg: midnightAltitudeDeg,
      cosH0: cosH0,
      solarNoonMin: Math.round(solarNoonMin),
      twilightPhase: twilightPhase,
      twilightLabelRu: twilightLabelRu,
      orbitCenterY: -Math.sin(latRad) * Math.sin(declRad),
      orbitRx: Math.cos(declRad),
      orbitRy: Math.abs(Math.cos(latRad) * Math.cos(declRad)),
      sunX: Math.cos(declRad) * Math.sin(haRad),
      sunY: -sinGeomAlt
    };
  }

  function getSolarAltitudeDeg(latDeg, lonDeg, curTimeIso, utcOffsetSec) {
    var pos = getSolarPosition(latDeg, lonDeg, curTimeIso, utcOffsetSec);
    return pos ? pos.altitudeDeg : null;
  }

  function getAstroPolarStateForDate(latDeg, dateUtc) {
    if (!isFiniteNum(latDeg)) return 'normal';
    var rad = Math.PI / 180;
    var declDeg = solarDeclinationDeg(dateUtc);
    var denom = Math.cos(latDeg * rad) * Math.cos(declDeg * rad);
    if (Math.abs(denom) < 1e-6) return 'normal';
    var cosH0 = (Math.sin(-0.833 * rad) - Math.sin(latDeg * rad) * Math.sin(declDeg * rad)) / denom;
    if (cosH0 > 1) return 'polar-night';
    if (cosH0 < -1) return 'polar-day';
    return 'normal';
  }

  function formatDaysRu(n) {
    var num = Math.max(0, Math.round(Number(n) || 0));
    var mod100 = num % 100;
    var mod10 = num % 10;
    if (mod100 >= 11 && mod100 <= 14) return num + ' дней';
    if (mod10 === 1) return num + ' день';
    if (mod10 >= 2 && mod10 <= 4) return num + ' дня';
    return num + ' дней';
  }

  function findPolarTransitionDate(latDeg, startDateIso, currentPolarState, dailyList) {
    if (currentPolarState !== 'polar-night' && currentPolarState !== 'polar-day') return null;
    var baseDate = parseIsoDateUtc(startDateIso);
    if (!baseDate) return null;
    var baseMs = baseDate.getTime();
    var baseIso = baseDate.toISOString().slice(0, 10);

    if (Array.isArray(dailyList)) {
      for (var di = 0; di < dailyList.length; di++) {
        var d = dailyList[di];
        if (!d || typeof d.date !== 'string' || d.date <= baseIso) continue;
        var dl = isFiniteNum(d.daylightSec) ? d.daylightSec : null;
        var flipped = (currentPolarState === 'polar-night' && dl !== null && dl > 0) ||
          (currentPolarState === 'polar-day' && dl !== null && dl < 86340);
        if (flipped) {
          var targetDt = parseIsoDateUtc(d.date);
          var diffDays = targetDt ? Math.max(1, Math.round((targetDt.getTime() - baseMs) / 86400000)) : di;
          return {
            dateIso: d.date,
            daysUntil: diffDays,
            sunriseHHMM: extractHHMM(d.sunrise),
            sunsetHHMM: extractHHMM(d.sunset)
          };
        }
      }
    }

    if (!isFiniteNum(latDeg)) return null;
    for (var i = 1; i <= 200; i++) {
      var dt = new Date(baseMs + i * 86400000 + 43200000);
      if (getAstroPolarStateForDate(latDeg, dt) !== currentPolarState) {
        return {
          dateIso: dt.toISOString().slice(0, 10),
          daysUntil: i,
          sunriseHHMM: '',
          sunsetHHMM: ''
        };
      }
    }
    return null;
  }

  function buildAstroFields(solarPos) {
    if (!solarPos) {
      return {
        altitudeDeg: null,
        geomAltitudeDeg: null,
        azimuthDeg: null,
        compassRu: '',
        hourAngleDeg: null,
        noonAltitudeDeg: null,
        midnightAltitudeDeg: null,
        twilightPhase: 'night',
        twilightLabelRu: '',
        orbitCenterY: 0,
        orbitRx: 1,
        orbitRy: 1,
        sunX: 0,
        sunY: 1,
        hasAstroProj: false
      };
    }
    return {
      altitudeDeg: solarPos.altitudeDeg,
      geomAltitudeDeg: solarPos.geomAltitudeDeg,
      azimuthDeg: solarPos.azimuthDeg,
      compassRu: solarPos.compassRu,
      hourAngleDeg: solarPos.hourAngleDeg,
      noonAltitudeDeg: solarPos.noonAltitudeDeg,
      midnightAltitudeDeg: solarPos.midnightAltitudeDeg,
      twilightPhase: solarPos.twilightPhase,
      twilightLabelRu: solarPos.twilightLabelRu,
      orbitCenterY: solarPos.orbitCenterY,
      orbitRx: solarPos.orbitRx,
      orbitRy: solarPos.orbitRy,
      sunX: solarPos.sunX,
      sunY: solarPos.sunY,
      hasAstroProj: true
    };
  }

  function getSunProgress(curTimeIso, sunriseIso, sunsetIso, daylightSec, daylightDeltaMin, opts) {
    var options = opts || {};
    var curMin = parseMinutesOfDay(curTimeIso);
    var riseMin = parseMinutesOfDay(sunriseIso);
    var setMin = parseMinutesOfDay(sunsetIso);
    var solarPos = getSolarPosition(options.lat, options.lon, curTimeIso, options.utcOffsetSec);
    var astro = buildAstroFields(solarPos);
    var cityClockLabel = extractHHMM(curTimeIso);
    var isPolarNight = (isFiniteNum(daylightSec) && daylightSec <= 0) ||
      (riseMin !== null && setMin !== null && riseMin === setMin && typeof sunriseIso === 'string' && sunriseIso === sunsetIso);
    var isPolarDay = !isPolarNight && isFiniteNum(daylightSec) && daylightSec >= 86340;

    if (isPolarNight) {
      var pnPhase = curMin !== null ? (curMin / 1440) : 0.5;
      var pnOrbitAngle = solarPos
        ? Math.atan2(-solarPos.sunY, solarPos.sunX)
        : (Math.PI / 2 - (pnPhase - 0.5) * Math.PI * 2);
      if (pnOrbitAngle > 0) pnOrbitAngle = solarPos && solarPos.sunX >= 0 ? 0 : -Math.PI;
      var pnTr = findPolarTransitionDate(options.lat, curTimeIso || sunriseIso, 'polar-night', options.daily);
      var pnNextLabel = pnTr
        ? ('Первый восход ' + formatDayShort(pnTr.dateIso) + ' (через ' + formatDaysRu(pnTr.daysUntil) + ')')
        : '';
      if (!solarPos) {
        var pnHaDeg = (pnPhase - 0.5) * 360;
        var pnHaRad = (pnHaDeg * Math.PI) / 180;
        astro.hourAngleDeg = pnHaDeg;
        astro.orbitCenterY = 0.56;
        astro.orbitRx = 0.88;
        astro.orbitRy = 0.34;
        astro.sunX = 0.88 * Math.sin(pnHaRad);
        astro.sunY = 0.56 - 0.34 * Math.cos(pnHaRad);
      }
      return Object.assign({
        progress: 0,
        nightProgress: pnPhase,
        orbitAngleRad: pnOrbitAngle,
        cityClockLabel: cityClockLabel,
        isDaylight: false,
        polarState: 'polar-night',
        polarNextDateIso: pnTr ? pnTr.dateIso : '',
        polarNextDays: pnTr ? pnTr.daysUntil : null,
        polarNextLabel: pnNextLabel,
        sunriseLabel: '—',
        sunsetLabel: '—',
        remainingLabel: 'Полярная ночь',
        durationLabel: '',
        deltaLabel: '',
        summaryLabel: pnTr
          ? ('Полярная ночь · первый восход ' + formatDayShort(pnTr.dateIso) + ' (через ' + formatDaysRu(pnTr.daysUntil) + ')')
          : 'Полярная ночь · солнце за горизонтом'
      }, astro);
    }

    if (isPolarDay) {
      var pdPhase = curMin !== null ? (curMin / 1440) : 0.5;
      var pdOrbitAngle = solarPos
        ? Math.atan2(-solarPos.sunY, solarPos.sunX)
        : (Math.PI / 2 - (pdPhase - 0.5) * Math.PI * 2);
      var pdTr = findPolarTransitionDate(options.lat, curTimeIso || sunriseIso, 'polar-day', options.daily);
      var pdNextLabel = pdTr
        ? ('Первый закат ' + formatDayShort(pdTr.dateIso) + ' (через ' + formatDaysRu(pdTr.daysUntil) + ')')
        : '';
      if (!solarPos) {
        var pdHaDeg = (pdPhase - 0.5) * 360;
        var pdHaRad = (pdHaDeg * Math.PI) / 180;
        astro.hourAngleDeg = pdHaDeg;
        astro.orbitCenterY = -0.56;
        astro.orbitRx = 0.88;
        astro.orbitRy = 0.34;
        astro.sunX = 0.88 * Math.sin(pdHaRad);
        astro.sunY = -0.56 - 0.34 * Math.cos(pdHaRad);
      }
      return Object.assign({
        progress: Math.max(0.05, Math.min(0.95, pdPhase)),
        nightProgress: 0,
        orbitAngleRad: pdOrbitAngle,
        cityClockLabel: cityClockLabel,
        isDaylight: true,
        polarState: 'polar-day',
        polarNextDateIso: pdTr ? pdTr.dateIso : '',
        polarNextDays: pdTr ? pdTr.daysUntil : null,
        polarNextLabel: pdNextLabel,
        sunriseLabel: '24ч',
        sunsetLabel: '—',
        remainingLabel: 'Полярный день',
        durationLabel: '24ч 00м',
        deltaLabel: '',
        summaryLabel: pdTr
          ? ('Полярный день · первый закат ' + formatDayShort(pdTr.dateIso) + ' (через ' + formatDaysRu(pdTr.daysUntil) + ')')
          : 'Полярный день · солнце не заходит (24ч)'
      }, astro);
    }

    var durationMin = isFiniteNum(daylightSec)
      ? Math.round(daylightSec / 60)
      : (riseMin !== null && setMin !== null && setMin > riseMin ? setMin - riseMin : null);
    var durationLabel = durationMin !== null ? formatDurationMinutes(durationMin) : '';
    var deltaLabel = '';
    if (isFiniteNum(daylightDeltaMin) && daylightDeltaMin !== 0) {
      deltaLabel = (daylightDeltaMin > 0 ? '+' : '−') + Math.abs(daylightDeltaMin) + ' мин';
    }
    var sunriseLabel = extractHHMM(sunriseIso);
    var sunsetLabel = extractHHMM(sunsetIso);

    if (curMin === null || riseMin === null || setMin === null || setMin <= riseMin) {
      var fallbackParts = [];
      if (durationLabel) fallbackParts.push('день ' + durationLabel + (deltaLabel ? ' (' + deltaLabel + ')' : ''));
      return Object.assign({
        progress: 0,
        nightProgress: 0.5,
        orbitAngleRad: -Math.PI / 2,
        cityClockLabel: cityClockLabel,
        isDaylight: false,
        polarState: 'normal',
        polarNextDateIso: '',
        polarNextDays: null,
        polarNextLabel: '',
        sunriseLabel: sunriseLabel,
        sunsetLabel: sunsetLabel,
        remainingLabel: '',
        durationLabel: durationLabel,
        deltaLabel: deltaLabel,
        summaryLabel: fallbackParts.join(' · ')
      }, astro);
    }

    var isDaylight = curMin >= riseMin && curMin <= setMin;
    var progress = 0;
    var nightProgress = 0;
    var orbitAngleRad = Math.PI;
    var remainingLabel = '';
    if (isDaylight) {
      progress = Math.max(0, Math.min(1, (curMin - riseMin) / (setMin - riseMin)));
      orbitAngleRad = Math.PI * (1 - progress);
      remainingLabel = 'До заката ' + formatDurationMinutes(setMin - curMin);
    } else {
      progress = curMin < riseMin ? 0 : 1;
      var nightDur = Math.max(1, 1440 - (setMin - riseMin));
      var sinceSet = curMin >= setMin ? (curMin - setMin) : (1440 - setMin + curMin);
      nightProgress = Math.max(0, Math.min(1, sinceSet / nightDur));
      orbitAngleRad = -Math.PI * nightProgress;
      var toRise = curMin < riseMin ? (riseMin - curMin) : (1440 - curMin + riseMin);
      remainingLabel = 'До рассвета ' + formatDurationMinutes(toRise);
    }

    if (solarPos) {
      var rawAng = Math.atan2(-solarPos.sunY, solarPos.sunX);
      if (isDaylight) {
        orbitAngleRad = rawAng >= 0 ? rawAng : (solarPos.sunX >= 0 ? 0 : Math.PI);
      } else {
        orbitAngleRad = rawAng <= 0 ? rawAng : (solarPos.sunX >= 0 ? 0 : -Math.PI);
      }
    } else {
      var midday = (riseMin + setMin) / 2;
      var fbHaDeg = (((curMin - midday) / 4 + 540) % 360) - 180;
      var fbHaRad = (fbHaDeg * Math.PI) / 180;
      var h0Rad = Math.max(0.05, Math.min(Math.PI - 0.05, ((setMin - riseMin) / 1440) * Math.PI));
      astro.hourAngleDeg = Math.round(fbHaDeg * 10) / 10;
      astro.orbitRx = 0.94;
      astro.orbitRy = 0.70;
      astro.orbitCenterY = 0.70 * Math.cos(h0Rad);
      astro.sunX = astro.orbitRx * Math.sin(fbHaRad);
      astro.sunY = astro.orbitCenterY - astro.orbitRy * Math.cos(fbHaRad);
    }

    var summaryParts = [];
    if (remainingLabel) summaryParts.push(remainingLabel);
    if (durationLabel) summaryParts.push('день ' + durationLabel + (deltaLabel ? ' (' + deltaLabel + ')' : ''));

    return Object.assign({
      progress: progress,
      nightProgress: nightProgress,
      orbitAngleRad: orbitAngleRad,
      cityClockLabel: cityClockLabel,
      isDaylight: isDaylight,
      polarState: 'normal',
      polarNextDateIso: '',
      polarNextDays: null,
      polarNextLabel: '',
      sunriseLabel: sunriseLabel,
      sunsetLabel: sunsetLabel,
      remainingLabel: remainingLabel,
      durationLabel: durationLabel,
      deltaLabel: deltaLabel,
      summaryLabel: summaryParts.join(' · ')
    }, astro);
  }

  var MOON_PHASE_NAMES = [
    { name: 'Новолуние', short: 'Новолуние' },
    { name: 'Растущий серп', short: 'Растущ.' },
    { name: 'Первая четверть', short: '1-я четв.' },
    { name: 'Растущая луна', short: 'Растущ.' },
    { name: 'Полнолуние', short: 'Полнолуние' },
    { name: 'Убывающая луна', short: 'Убывающ.' },
    { name: 'Последняя четверть', short: '3-я четв.' },
    { name: 'Стареющий серп', short: 'Стареющ.' }
  ];

  function getMoonPhase(isoDateOrTime, utcOffsetSec) {
    var ms = null;
    if (typeof isoDateOrTime === 'string' && /T\d{2}:\d{2}/.test(isoDateOrTime)) {
      ms = parseLocalIsoToUtcMs(isoDateOrTime, utcOffsetSec);
    }
    if (ms === null) {
      var dt = typeof isoDateOrTime === 'string' ? parseIsoDateUtc(isoDateOrTime) : null;
      ms = dt ? (dt.getTime() + 12 * 3600 * 1000) : Date.now();
    }
    var refNewMoonMs = Date.UTC(2000, 0, 6, 18, 14, 0);
    var synodicMs = 29.53058867 * 86400000;
    var age = (((ms - refNewMoonMs) % synodicMs) + synodicMs) % synodicMs;
    var frac = age / synodicMs;
    var phaseIndex = Math.floor((frac * 8) + 0.5) % 8;
    var illumination = Math.round(((1 - Math.cos(frac * Math.PI * 2)) / 2) * 100);
    var meta = MOON_PHASE_NAMES[phaseIndex];
    return {
      phaseIndex: phaseIndex,
      illumination: illumination,
      nameRu: meta.name,
      shortRu: meta.short
    };
  }

  function buildWeatherBriefing(weather, aqi) {
    if (!weather || !weather.current) return { summary: '', chips: [] };
    var cur = weather.current;
    var hourly = Array.isArray(weather.hourly) ? weather.hourly : [];
    var daily = Array.isArray(weather.daily) ? weather.daily : [];
    var chips = [];
    var summaryParts = [];

    // 1. Precipitation timing in next 12 hours
    var precipSlotIdx = -1;
    var isSnow = false;
    var isDrizzle = false;
    var hasFreezing = cur.weatherCode === 56 || cur.weatherCode === 57 || cur.weatherCode === 66 || cur.weatherCode === 67;
    var hasPrecipAny = false;
    var minH = isFiniteNum(cur.temp) ? cur.temp : Infinity;
    var maxH = isFiniteNum(cur.temp) ? cur.temp : -Infinity;
    var maxGust12 = isFiniteNum(cur.windGustsMs) ? cur.windGustsMs : 0;

    for (var i = 0; i < hourly.length; i++) {
      var h = hourly[i];
      if (isFiniteNum(h.temp)) {
        if (h.temp < minH) minH = h.temp;
        if (h.temp > maxH) maxH = h.temp;
      }
      if (isFiniteNum(h.windGustsMs) && h.windGustsMs > maxGust12) {
        maxGust12 = h.windGustsMs;
      }
      if (h.weatherCode === 56 || h.weatherCode === 57 || h.weatherCode === 66 || h.weatherCode === 67) {
        hasFreezing = true;
      }
      var wetSlot = (isFiniteNum(h.precipProb) && h.precipProb >= 45) || (isFiniteNum(h.precipMm) && h.precipMm >= 0.3);
      if (wetSlot) {
        hasPrecipAny = true;
        if (precipSlotIdx === -1) {
          precipSlotIdx = i;
          var curHasPrecipCode = Core_isSnowCode(cur.weatherCode) || Core_isLiquidPrecipCode(cur.weatherCode);
          var codeToUse = (i === 0 && curHasPrecipCode) ? cur.weatherCode : h.weatherCode;
          isSnow = Core_isSnowCode(codeToUse) || (!Core_isLiquidPrecipCode(codeToUse) && isFiniteNum(h.temp) && h.temp <= 0.5);
          isDrizzle = !isSnow && Core_isDrizzleCode(codeToUse);
        }
      }
    }

    if (precipSlotIdx === 0) {
      var nowLabel = isSnow ? 'Сейчас снег' : (isDrizzle ? 'Сейчас морось' : 'Сейчас дождь');
      chips.push({ text: nowLabel, tone: 'info' });
      summaryParts.push(
        isSnow
          ? 'Ожидается снег, одевайтесь теплее.'
          : (isDrizzle ? 'Идёт морось — пригодится капюшон или зонт.' : 'Идут осадки — пригодится зонт.')
      );
    } else if (precipSlotIdx > 0) {
      var whenTime = hourly[precipSlotIdx].label;
      chips.push({ text: (isSnow ? 'Снег с ' : (isDrizzle ? 'Морось с ' : 'Дождь с ')) + whenTime, tone: 'info' });
      summaryParts.push(
        isSnow
          ? ('Снег возможен около ' + whenTime + ' — одевайтесь теплее.')
          : (isDrizzle ? ('Морось вероятна с ' + whenTime + ' — пригодится капюшон или зонт.') : ('Дождь вероятен с ' + whenTime + ' — возьмите зонт.'))
      );
    }

    // 2. Black ice / freezing rain risk
    var hasRecentWet = isFiniteNum(cur.recentPrecipMm) && cur.recentPrecipMm >= 0.3;
    var hasFogMoisture = (cur.weatherCode === 45 || cur.weatherCode === 48) || (isFiniteNum(cur.humidity) && cur.humidity >= 90 && minH <= 0.5);
    var hasWet = hasPrecipAny || (isFiniteNum(cur.precipProb) && cur.precipProb >= 35) || hasRecentWet || hasFogMoisture;
    var crossesZero = hasWet && minH <= 0.5 && maxH >= -1.0 && (minH < maxH || (minH <= 0.3 && maxH >= -0.3));
    if (hasFreezing || crossesZero) {
      chips.push({ text: 'Возможна гололедица', tone: 'warn' });
      if (!summaryParts.length) {
        summaryParts.push('Осторожно на дорогах: температура около 0° после осадков.');
      }
    }

    // 3. Sharp tomorrow temperature swing
    if (daily.length >= 2 && isFiniteNum(daily[0].tempMax) && isFiniteNum(daily[1].tempMax)) {
      var diff = Math.round(daily[1].tempMax - daily[0].tempMax);
      if (diff <= -6) {
        chips.push({ text: 'Завтра холоднее на ' + Math.abs(diff) + '°', tone: 'warn' });
        summaryParts.push('Завтра заметно похолодает (на ' + Math.abs(diff) + '°).');
      } else if (diff >= 6) {
        chips.push({ text: 'Завтра теплее на ' + diff + '°', tone: 'info' });
        summaryParts.push('Завтра станет теплее на ' + diff + '°.');
      }
    }

    // 4. Strong gusts
    var gustThresholdHit = (isFiniteNum(cur.windGustsMs) && cur.windGustsMs >= 13) || maxGust12 >= 15;
    if (gustThresholdHit) {
      var peakGust = Math.round(Math.max(isFiniteNum(cur.windGustsMs) ? cur.windGustsMs : 0, maxGust12));
      chips.push({ text: 'Порывы до ' + peakGust + ' м/с', tone: 'warn' });
      if (summaryParts.length < 2) {
        summaryParts.push('Ветрено, порывы до ' + peakGust + ' м/с.');
      }
    }

    // 5. Yesterday temperature comparison
    if (isFiniteNum(cur.yesterdayTempDelta) && Math.abs(cur.yesterdayTempDelta) >= 3) {
      var yText = 'На ' + Math.abs(cur.yesterdayTempDelta) + '° ' + (cur.yesterdayTempDelta > 0 ? 'теплее' : 'холоднее') + ', чем вчера';
      chips.push({ text: yText, tone: 'info' });
      if (!summaryParts.length) {
        summaryParts.push('Сегодня ' + yText.charAt(0).toLowerCase() + yText.slice(1) + '.');
      }
    }

    // 6. Rapid pressure shift
    if (isFiniteNum(cur.pressureDeltaHpa) && Math.abs(cur.pressureDeltaHpa) >= 2.5) {
      chips.push({ text: cur.pressureDeltaHpa < 0 ? 'Давление падает' : 'Давление растёт', tone: 'info' });
    }

    // 7. High UV
    var peakUv = Math.max(isFiniteNum(cur.uvIndex) ? cur.uvIndex : 0, (daily[0] && isFiniteNum(daily[0].uvMax)) ? daily[0].uvMax : 0);
    if (peakUv >= 6) {
      chips.push({ text: 'Высокий УФ · SPF', tone: 'warn' });
    }

    // 8. Poor AQI
    if (aqi && isFiniteNum(aqi.level) && aqi.level >= 4) {
      chips.push({ text: 'Плохой воздух', tone: 'danger' });
      if (summaryParts.length < 2) {
        summaryParts.push('Качество воздуха снижено — сократите время на улице.');
      }
    }

    if (!summaryParts.length) {
      if (isFiniteNum(cur.temp) && cur.temp <= -10) {
        summaryParts.push('Морозно и без резких осадков — выбирайте тёплую одежду.');
      } else if (isFiniteNum(cur.temp) && cur.temp >= 25) {
        summaryParts.push('Тёплая погода без резких перепадов — не забывайте о воде.');
      } else {
        summaryParts.push('Спокойная погода без резких осадков и сильных порывов.');
      }
    }

    return {
      summary: summaryParts[0],
      chips: chips.slice(0, 3)
    };
  }

  function buildOutfitAdvice(weather, aqi) {
    if (!weather || !weather.current) return '';
    var cur = weather.current;
    var hourly = Array.isArray(weather.hourly) ? weather.hourly : [];
    var daily = Array.isArray(weather.daily) ? weather.daily : [];
    var feels = isFiniteNum(cur.feelsLike) ? cur.feelsLike : (isFiniteNum(cur.temp) ? cur.temp : null);

    var base = 'Одевайтесь по сезону';
    if (feels !== null) {
      if (feels <= -15) base = 'Тёплый пуховик, шапка, шарф и варежки';
      else if (feels <= -5) base = 'Зимняя куртка, шапка и тёплая обувь';
      else if (feels <= 3) base = 'Тёплая куртка или пальто и шапка';
      else if (feels <= 10) base = 'Демисезонная куртка или утеплённый плащ';
      else if (feels <= 17) base = 'Лёгкая куртка, ветровка или плотный свитер';
      else if (feels <= 23) base = 'Футболка с лёгкой кофтой или рубашкой';
      else if (feels <= 28) base = 'Лёгкая дышащая одежда';
      else base = 'Лёгкая светлая одежда и головной убор';
    }

    var next6 = hourly.slice(0, 6);
    var hasRain6 = false;
    var hasSnow6 = false;
    var maxGust6 = isFiniteNum(cur.windGustsMs) ? cur.windGustsMs : 0;

    if (Core_isSnowCode(cur.weatherCode)) hasSnow6 = true;
    else if (Core_isLiquidPrecipCode(cur.weatherCode)) hasRain6 = true;

    for (var i = 0; i < next6.length; i++) {
      var h = next6[i];
      if (!h) continue;
      if (isFiniteNum(h.windGustsMs) && h.windGustsMs > maxGust6) maxGust6 = h.windGustsMs;
      var wet = (isFiniteNum(h.precipProb) && h.precipProb >= 45) || (isFiniteNum(h.precipMm) && h.precipMm >= 0.3);
      if (wet) {
        if (Core_isSnowCode(h.weatherCode) || (!Core_isLiquidPrecipCode(h.weatherCode) && isFiniteNum(h.temp) && h.temp <= 0.5)) {
          hasSnow6 = true;
        } else {
          hasRain6 = true;
        }
      }
    }

    var extras = [];
    if (hasRain6) extras.push('возьмите зонт');
    else if (hasSnow6) extras.push('нескользкая обувь');

    if (maxGust6 >= 12) extras.push('защита от ветра');

    var peakUv = Math.max(isFiniteNum(cur.uvIndex) ? cur.uvIndex : 0, (daily[0] && isFiniteNum(daily[0].uvMax)) ? daily[0].uvMax : 0);
    if (peakUv >= 6) extras.push('очки и SPF');

    if (aqi && isFiniteNum(aqi.level) && aqi.level >= 4) extras.push('меньше времени у дорог');

    if (!extras.length) return 'Совет: ' + base + '.';
    return 'Совет: ' + base + ' · ' + extras.slice(0, 2).join(', ') + '.';
  }

  function medianNum(arr) {
    var nums = [];
    for (var i = 0; i < arr.length; i++) {
      if (isFiniteNum(arr[i])) nums.push(arr[i]);
    }
    if (!nums.length) return null;
    nums.sort(function (a, b) { return a - b; });
    var mid = Math.floor(nums.length / 2);
    return nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  }

  function modeWmo(codes, precipProb) {
    var list = Array.isArray(codes) ? codes : [];
    if (isFiniteNum(precipProb) && precipProb >= 50) {
      var wetCodes = list.filter(function (c) { return isFiniteNum(c) && c >= 51; });
      if (wetCodes.length) list = wetCodes;
    }
    var counts = Object.create(null);
    var bestCode = 3;
    var bestCount = 0;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!isFiniteNum(c)) continue;
      counts[c] = (counts[c] || 0) + 1;
      if (counts[c] > bestCount || (counts[c] === bestCount && wmoSeverity(c) > wmoSeverity(bestCode))) {
        bestCount = counts[c];
        bestCode = c;
      }
    }
    return bestCode;
  }

  function normalizeExtendedForecast(detRaw, ensRaw, baseDaily6) {
    var byDate = Object.create(null);
    var anchorDate = (Array.isArray(baseDaily6) && baseDaily6[0] && baseDaily6[0].date) ||
      (detRaw && detRaw.daily && Array.isArray(detRaw.daily.time) && detRaw.daily.time[0]) ||
      '';

    if (detRaw && detRaw.daily && Array.isArray(detRaw.daily.time)) {
      var d = detRaw.daily;
      var dTimes = d.time;
      var dMax = Array.isArray(d.temperature_2m_max) ? d.temperature_2m_max : [];
      var dMin = Array.isArray(d.temperature_2m_min) ? d.temperature_2m_min : [];
      var dCodes = Array.isArray(d.weather_code) ? d.weather_code : [];
      var dSunrise = Array.isArray(d.sunrise) ? d.sunrise : [];
      var dSunset = Array.isArray(d.sunset) ? d.sunset : [];
      var dDaylight = Array.isArray(d.daylight_duration) ? d.daylight_duration : [];
      var dUv = Array.isArray(d.uv_index_max) ? d.uv_index_max : [];
      var dPrecip = Array.isArray(d.precipitation_probability_max) ? d.precipitation_probability_max : [];
      var dPrecipSum = Array.isArray(d.precipitation_sum) ? d.precipitation_sum : [];
      var dWindMax = Array.isArray(d.wind_speed_10m_max) ? d.wind_speed_10m_max : [];
      var dGustsMax = Array.isArray(d.wind_gusts_10m_max) ? d.wind_gusts_10m_max : [];

      for (var i = 0; i < dTimes.length; i++) {
        var dt = dTimes[i];
        if (typeof dt !== 'string' || !dt || (anchorDate && dt < anchorDate)) continue;
        var tMax = isFiniteNum(dMax[i]) ? dMax[i] : null;
        var tMin = isFiniteNum(dMin[i]) ? dMin[i] : null;
        var tempAvg = (tMax !== null && tMin !== null) ? (tMin + tMax) / 2 : (tMax !== null ? tMax : tMin);
        byDate[dt] = {
          date: dt,
          tempMin: tMin,
          tempMax: tMax,
          tempAvg: tempAvg,
          weatherCode: isFiniteNum(dCodes[i]) ? dCodes[i] : 3,
          sunrise: typeof dSunrise[i] === 'string' ? dSunrise[i] : '',
          sunset: typeof dSunset[i] === 'string' ? dSunset[i] : '',
          daylightSec: isFiniteNum(dDaylight[i]) ? dDaylight[i] : null,
          uvMax: isFiniteNum(dUv[i]) ? dUv[i] : null,
          precipProb: isFiniteNum(dPrecip[i]) ? Math.round(dPrecip[i]) : null,
          precipSum: isFiniteNum(dPrecipSum[i]) ? Math.round(dPrecipSum[i] * 10) / 10 : null,
          windMax: isFiniteNum(dWindMax[i]) ? dWindMax[i] : null,
          gustsMax: isFiniteNum(dGustsMax[i]) ? dGustsMax[i] : null,
          source: 'forecast',
          parts: []
        };
      }
    }

    if (Array.isArray(baseDaily6)) {
      for (var bi = 0; bi < baseDaily6.length; bi++) {
        var bd = baseDaily6[bi];
        if (!bd || typeof bd.date !== 'string' || !bd.date || (anchorDate && bd.date < anchorDate)) continue;
        byDate[bd.date] = Object.assign({}, bd, { source: 'forecast' });
      }
    }

    var hasEnsemble = false;
    if (ensRaw && ensRaw.daily && Array.isArray(ensRaw.daily.time)) {
      var ed = ensRaw.daily;
      var eTimes = ed.time;
      var keys = Object.keys(ed);
      var maxKeys = keys.filter(function (k) { return k === 'temperature_2m_max' || k.indexOf('temperature_2m_max_member') === 0; });
      var minKeys = keys.filter(function (k) { return k === 'temperature_2m_min' || k.indexOf('temperature_2m_min_member') === 0; });
      var precipKeys = keys.filter(function (k) { return k === 'precipitation_sum' || k.indexOf('precipitation_sum_member') === 0; });
      var codeKeys = keys.filter(function (k) { return k === 'weather_code' || k.indexOf('weather_code_member') === 0; });
      var windKeys = keys.filter(function (k) { return k === 'wind_speed_10m_max' || k.indexOf('wind_speed_10m_max_member') === 0; });

      for (var ei = 0; ei < eTimes.length; ei++) {
        var eDate = eTimes[ei];
        if (typeof eDate !== 'string' || !eDate || (anchorDate && eDate < anchorDate) || byDate[eDate]) continue;

        var eMaxVals = [];
        maxKeys.forEach(function (k) { if (Array.isArray(ed[k]) && isFiniteNum(ed[k][ei])) eMaxVals.push(ed[k][ei]); });
        var eMinVals = [];
        minKeys.forEach(function (k) { if (Array.isArray(ed[k]) && isFiniteNum(ed[k][ei])) eMinVals.push(ed[k][ei]); });
        if (!eMaxVals.length && !eMinVals.length) continue;

        var ePrecipVals = [];
        var wetMembers = 0;
        precipKeys.forEach(function (k) {
          if (Array.isArray(ed[k]) && isFiniteNum(ed[k][ei])) {
            ePrecipVals.push(ed[k][ei]);
            if (ed[k][ei] >= 0.3) wetMembers++;
          }
        });
        var eCodeVals = [];
        codeKeys.forEach(function (k) { if (Array.isArray(ed[k]) && isFiniteNum(ed[k][ei])) eCodeVals.push(ed[k][ei]); });
        var eWindVals = [];
        windKeys.forEach(function (k) { if (Array.isArray(ed[k]) && isFiniteNum(ed[k][ei])) eWindVals.push(ed[k][ei]); });

        var mMax = medianNum(eMaxVals);
        var mMin = medianNum(eMinVals);
        var mAvg = (mMax !== null && mMin !== null) ? (mMin + mMax) / 2 : (mMax !== null ? mMax : mMin);
        var mPrecip = medianNum(ePrecipVals);
        var mProb = ePrecipVals.length ? Math.round((wetMembers / ePrecipVals.length) * 100) : null;
        var mWind = medianNum(eWindVals);

        byDate[eDate] = {
          date: eDate,
          tempMin: mMin,
          tempMax: mMax,
          tempAvg: mAvg,
          weatherCode: eCodeVals.length ? modeWmo(eCodeVals, mProb) : 3,
          sunrise: '',
          sunset: '',
          daylightSec: null,
          uvMax: null,
          precipProb: mProb,
          precipSum: mPrecip !== null ? Math.round(mPrecip * 10) / 10 : null,
          windMax: mWind !== null ? Math.round(mWind * 10) / 10 : null,
          gustsMax: null,
          source: 'ensemble',
          parts: []
        };
        hasEnsemble = true;
      }
    }

    var sortedDates = Object.keys(byDate).sort().slice(0, 30);
    var days = sortedDates.map(function (dt) { return byDate[dt]; });
    var detDaysCount = days.filter(function (d) { return d.source === 'forecast'; }).length;
    return {
      days: days,
      totalDays: days.length,
      detDaysCount: detDaysCount,
      hasEnsemble: hasEnsemble
    };
  }

  function isCoordinateName(name) {
    return typeof name === 'string' && /^\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*$/.test(name);
  }

  function isPlaceholderLocationName(name) {
    if (typeof name !== 'string') return true;
    var t = name.trim();
    return !t || isCoordinateName(t) || t === FALLBACK_LOCATION_NAME;
  }

  function distanceKm(lat1, lon1, lat2, lon2) {
    if (!isFiniteNum(lat1) || !isFiniteNum(lon1) || !isFiniteNum(lat2) || !isFiniteNum(lon2)) {
      return Infinity;
    }
    var toRad = Math.PI / 180;
    var dLat = (lat2 - lat1) * toRad;
    var dLon = (lon2 - lon1) * toRad;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function Core_isSnowCode(code) {
    return (code >= 71 && code <= 77) || code === 85 || code === 86;
  }

  function Core_isDrizzleCode(code) {
    return code >= 51 && code <= 57;
  }

  function Core_isLiquidPrecipCode(code) {
    return (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 95 && code <= 99);
  }

  function normalizeModelConsensus(raw) {
    if (!raw || typeof raw !== 'object' || raw.error || !raw.daily || !Array.isArray(raw.daily.time)) {
      return null;
    }
    var d = raw.daily;
    var times = d.time;
    var days = [];
    var spreads = [];

    for (var i = 0; i < times.length; i++) {
      var date = times[i];
      if (typeof date !== 'string' || !date) continue;
      var models = [];
      var maxVals = [];

      for (var mi = 0; mi < CONSENSUS_MODELS.length; mi++) {
        var m = CONSENSUS_MODELS[mi];
        var maxArr = d['temperature_2m_max_' + m.id];
        var minArr = d['temperature_2m_min_' + m.id];
        var prArr = d['precipitation_sum_' + m.id];

        var tMax = (Array.isArray(maxArr) && isFiniteNum(maxArr[i])) ? Math.round(maxArr[i] * 10) / 10 : null;
        var tMin = (Array.isArray(minArr) && isFiniteNum(minArr[i])) ? Math.round(minArr[i] * 10) / 10 : null;
        var pSum = (Array.isArray(prArr) && isFiniteNum(prArr[i])) ? Math.round(prArr[i] * 10) / 10 : null;

        if (tMax !== null || tMin !== null || pSum !== null) {
          models.push({
            id: m.id,
            label: m.label,
            tempMax: tMax,
            tempMin: tMin,
            precipSum: pSum
          });
          if (tMax !== null) maxVals.push(tMax);
        }
      }

      var minOfMax = maxVals.length ? Math.min.apply(null, maxVals) : null;
      var maxOfMax = maxVals.length ? Math.max.apply(null, maxVals) : null;
      var spreadMaxC = maxVals.length >= 2
        ? Math.round((maxOfMax - minOfMax) * 10) / 10
        : (maxVals.length === 1 ? 0 : null);

      var conf = 'low';
      if (spreadMaxC !== null) {
        if (spreadMaxC <= 2.0) conf = 'high';
        else if (spreadMaxC <= 4.5) conf = 'medium';
        else conf = 'low';
        if (maxVals.length >= 2) spreads.push(spreadMaxC);
      }

      days.push({
        date: date,
        models: models,
        spreadMaxC: spreadMaxC,
        minOfMax: minOfMax,
        maxOfMax: maxOfMax,
        confidence: conf
      });
    }

    if (!days.length) return null;

    var avgSpreadC = null;
    if (spreads.length) {
      var sum = 0;
      for (var si = 0; si < spreads.length; si++) sum += spreads[si];
      avgSpreadC = Math.round((sum / spreads.length) * 10) / 10;
    } else if (days.some(function (day) { return day.spreadMaxC !== null; })) {
      avgSpreadC = 0;
    }

    var overallConf = 'medium';
    var badgeText = 'Средняя согласованность';
    if (avgSpreadC === null) {
      overallConf = 'low';
      badgeText = 'Нет данных моделей';
    } else if (!spreads.length) {
      overallConf = 'medium';
      badgeText = 'Доступна 1 модель';
    } else if (avgSpreadC <= 2.0) {
      overallConf = 'high';
      badgeText = 'Высокий консенсус (Δ ' + avgSpreadC + '°)';
    } else if (avgSpreadC <= 4.5) {
      overallConf = 'medium';
      badgeText = 'Средний консенсус (Δ ' + avgSpreadC + '°)';
    } else {
      overallConf = 'low';
      badgeText = 'Низкий консенсус (Δ ' + avgSpreadC + '°)';
    }

    return {
      days: days,
      overall: {
        confidence: overallConf,
        avgSpreadC: avgSpreadC,
        badgeText: badgeText
      }
    };
  }

  function buildActivityInsights(weather, aqi) {
    if (!weather || !weather.current) return [];
    var cur = weather.current;
    var hourly = Array.isArray(weather.hourly) ? weather.hourly : [];
    var daily = Array.isArray(weather.daily) ? weather.daily : [];

    // 1. Walk window in next 12h
    var bestStart = -1;
    var bestEnd = -1;
    var curStart = -1;
    for (var i = 0; i < hourly.length; i++) {
      var h = hourly[i];
      var isWet = (isFiniteNum(h.precipProb) && h.precipProb >= 40) ||
        (isFiniteNum(h.precipMm) && h.precipMm >= 0.3) ||
        Core_isLiquidPrecipCode(h.weatherCode) ||
        Core_isSnowCode(h.weatherCode);
      var windy = isFiniteNum(h.windSpeedMs) && h.windSpeedMs >= 10;
      var extremeTemp = isFiniteNum(h.temp) && (h.temp <= -18 || h.temp >= 33);
      var comfortable = !isWet && !windy && !extremeTemp;

      if (comfortable) {
        if (curStart === -1) curStart = i;
        if (i - curStart >= bestEnd - bestStart) {
          bestStart = curStart;
          bestEnd = i;
        }
      } else {
        curStart = -1;
      }
    }

    var walkDetail = 'Погода подходит для прогулки';
    var walkTone = 'good';
    if (aqi && isFiniteNum(aqi.level) && aqi.level >= 4) {
      walkDetail = 'Лучше сократить (AQI ' + aqi.europeanAqi + ')';
      walkTone = aqi.level >= 5 ? 'danger' : 'warn';
    } else if (bestStart !== -1 && hourly.length) {
      var sLabel = hourly[bestStart].label === 'Сейчас'
        ? (extractHHMM(hourly[bestStart].timeIso) !== '—' ? extractHHMM(hourly[bestStart].timeIso) : 'Сейчас')
        : hourly[bestStart].label;
      var eLabel = hourly[bestEnd].label === 'Сейчас'
        ? (extractHHMM(hourly[bestEnd].timeIso) !== '—' ? extractHHMM(hourly[bestEnd].timeIso) : 'Сейчас')
        : hourly[bestEnd].label;
      if (bestEnd > bestStart) {
        walkDetail = 'Лучше ' + sLabel + '–' + eLabel;
      } else {
        walkDetail = 'Окно около ' + sLabel;
      }
      walkTone = 'good';
    } else if (hourly.length) {
      walkDetail = 'Осадки или ветер в ближайшие 12 ч';
      walkTone = 'info';
    }

    // 2. Drive safety
    var minH = isFiniteNum(cur.temp) ? cur.temp : Infinity;
    var maxH = isFiniteNum(cur.temp) ? cur.temp : -Infinity;
    var maxGust = isFiniteNum(cur.windGustsMs) ? cur.windGustsMs : 0;
    var hasPrecip12 = Core_isLiquidPrecipCode(cur.weatherCode) || Core_isSnowCode(cur.weatherCode);
    var hasFreezing = cur.weatherCode === 56 || cur.weatherCode === 57 || cur.weatherCode === 66 || cur.weatherCode === 67;
    var hasHeavyPrecip = cur.weatherCode === 65 || cur.weatherCode === 82 || cur.weatherCode === 75 || cur.weatherCode === 86 || cur.weatherCode >= 95;

    for (var j = 0; j < hourly.length; j++) {
      var hj = hourly[j];
      if (isFiniteNum(hj.temp)) {
        if (hj.temp < minH) minH = hj.temp;
        if (hj.temp > maxH) maxH = hj.temp;
      }
      if (isFiniteNum(hj.windGustsMs) && hj.windGustsMs > maxGust) maxGust = hj.windGustsMs;
      if (hj.weatherCode === 56 || hj.weatherCode === 57 || hj.weatherCode === 66 || hj.weatherCode === 67) hasFreezing = true;
      if (hj.weatherCode === 65 || hj.weatherCode === 82 || hj.weatherCode === 75 || hj.weatherCode === 86 || hj.weatherCode >= 95) hasHeavyPrecip = true;
      if ((isFiniteNum(hj.precipProb) && hj.precipProb >= 45) || (isFiniteNum(hj.precipMm) && hj.precipMm >= 0.3)) hasPrecip12 = true;
    }
    var hasRecentWet = isFiniteNum(cur.recentPrecipMm) && cur.recentPrecipMm >= 0.3;
    var hasWet = hasPrecip12 || hasRecentWet || (cur.weatherCode === 45 || cur.weatherCode === 48);
    var crossesZero = hasWet && minH <= 0.5 && maxH >= -1.0 && (minH < maxH || (minH <= 0.3 && maxH >= -0.3));

    var driveDetail = 'Спокойная обстановка';
    var driveTone = 'good';
    if (isFiniteNum(cur.visibilityM) && cur.visibilityM < 1500) {
      driveDetail = 'Туман, видимость ' + convertVisibility(cur.visibilityM);
      driveTone = 'warn';
    } else if (hasFreezing || crossesZero) {
      driveDetail = 'Риск гололедицы на дорогах';
      driveTone = 'danger';
    } else if (hasHeavyPrecip || maxGust >= 14) {
      driveDetail = maxGust >= 14 ? ('Порывы до ' + Math.round(maxGust) + ' м/с') : 'Сильные осадки, дистанция';
      driveTone = 'warn';
    }

    // 3. Meteo sensitivity
    var peakUv = Math.max(isFiniteNum(cur.uvIndex) ? cur.uvIndex : 0, (daily[0] && isFiniteNum(daily[0].uvMax)) ? daily[0].uvMax : 0);
    var meteoDetail = 'Стабильный фон';
    var meteoTone = 'good';
    if (isFiniteNum(cur.pressureDeltaHpa) && Math.abs(cur.pressureDeltaHpa) >= 2.5) {
      meteoDetail = (cur.pressureDeltaHpa > 0 ? 'Рост' : 'Спад') + ' давления ' + (cur.pressureDeltaHpa > 0 ? '+' : '') + cur.pressureDeltaHpa + ' гПа';
      meteoTone = 'warn';
    } else if (aqi && isFiniteNum(aqi.level) && aqi.level >= 4) {
      meteoDetail = 'Воздух ' + aqi.label.toLowerCase() + ' (AQI ' + aqi.europeanAqi + ')';
      meteoTone = aqi.level >= 5 ? 'danger' : 'warn';
    } else if (peakUv >= 6) {
      meteoDetail = 'Высокий УФ ' + Math.round(peakUv * 10) / 10 + ' · SPF';
      meteoTone = 'warn';
    }

    return [
      { key: 'walk', label: 'Прогулка', detail: walkDetail, tone: walkTone },
      { key: 'drive', label: 'Дорога', detail: driveDetail, tone: driveTone },
      { key: 'meteo', label: 'Метео', detail: meteoDetail, tone: meteoTone }
    ];
  }

  function buildCityDeepLinkHash(city) {
    if (!city || !isFiniteNum(city.lat) || !isFiniteNum(city.lon)) return '';
    if (Math.abs(city.lat) > 90 || Math.abs(city.lon) > 180) return '';
    var name = typeof city.name === 'string' ? city.name.trim().slice(0, 80) : '';
    if (!name) name = FALLBACK_LOCATION_NAME;
    return '#city=' + city.lat.toFixed(3) + ',' + city.lon.toFixed(3) + ',' + encodeURIComponent(name);
  }

  function parseCityDeepLinkHash(hash) {
    if (typeof hash !== 'string') return null;
    var trimmed = hash.trim();
    if (!trimmed) return null;
    if (trimmed.indexOf('#') === 0) trimmed = trimmed.slice(1);
    var low = trimmed.toLowerCase();
    if (low === 'geo' || low === 'search') return null;
    if (trimmed.indexOf('city=') !== 0) return null;
    var payload = trimmed.slice(5);
    var parts = payload.split(',');
    if (parts.length < 3) return null;
    if (!parts[0].trim() || !parts[1].trim()) return null;
    var lat = Number(parts[0]);
    var lon = Number(parts[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    var rawName = parts.slice(2).join(',');
    var decoded = '';
    try {
      decoded = decodeURIComponent(rawName);
    } catch (e) {
      return null;
    }
    var cleanName = decoded.replace(/[\x00-\x1F\x7F]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!cleanName) return null;
    return {
      name: cleanName,
      country: '',
      lat: lat,
      lon: lon
    };
  }

  function detectCriticalAlerts(weather, aqi) {
    if (!weather || !weather.current) return [];
    var cur = weather.current;
    var alerts = [];
    var code = cur.weatherCode;

    if (code === 56 || code === 57 || code === 66 || code === 67) {
      alerts.push({
        code: 'freezing-rain',
        title: 'Ледяной дождь и гололедица',
        body: 'Высокий риск обледенения на дорогах и тротуарах.'
      });
    }

    var gust = isFiniteNum(cur.windGustsMs) ? cur.windGustsMs : 0;
    if (code === 95 || code === 96 || code === 99 || gust >= 15) {
      alerts.push({
        code: 'storm-wind',
        title: code >= 95 ? 'Гроза и шквалистый ветер' : 'Сильные порывы ветра',
        body: gust >= 15 ? ('Порывы ветра до ' + Math.round(gust) + ' м/с.') : 'Ожидается гроза и усиление ветра.'
      });
    }

    if (isFiniteNum(cur.temp) && cur.temp <= -20) {
      alerts.push({
        code: 'extreme-frost',
        title: 'Сильный мороз (' + Math.round(cur.temp) + '°C)',
        body: 'Ограничьте длительное пребывание на холоде.'
      });
    }

    if (isFiniteNum(cur.temp) && cur.temp >= 35) {
      alerts.push({
        code: 'extreme-heat',
        title: 'Экстремальная жара (+' + Math.round(cur.temp) + '°C)',
        body: 'Избегайте перегрева и пейте больше воды.'
      });
    }

    if (aqi && isFiniteNum(aqi.level) && aqi.level >= 4) {
      alerts.push({
        code: 'poor-air',
        title: 'Плохое качество воздуха (AQI ' + aqi.europeanAqi + ')',
        body: aqi.advice || 'Сократите время на открытом воздухе.'
      });
    }

    return alerts;
  }

  function escapeIcsText(str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/\\/g, '\\\\')
      .replace(/\r?\n/g, '\\n')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,');
  }

  function formatIcsDateCompact(dtUtc) {
    var y = dtUtc.getUTCFullYear();
    var m = String(dtUtc.getUTCMonth() + 1).padStart(2, '0');
    var d = String(dtUtc.getUTCDate()).padStart(2, '0');
    return String(y) + m + d;
  }

  function buildDayIcs(city, day, outfitAdvice) {
    var dateStr = (day && typeof day.date === 'string') ? day.date : '';
    var startDt = parseIsoDateUtc(dateStr) || new Date();
    var endDt = new Date(startDt.getTime() + 86400000);
    var dtStart = formatIcsDateCompact(startDt);
    var dtEnd = formatIcsDateCompact(endDt);

    var now = new Date();
    var stamp = formatIcsDateCompact(now) + 'T' +
      String(now.getUTCHours()).padStart(2, '0') +
      String(now.getUTCMinutes()).padStart(2, '0') +
      String(now.getUTCSeconds()).padStart(2, '0') + 'Z';

    var cityName = (city && typeof city.name === 'string' && city.name.trim()) ? city.name.trim() : FALLBACK_LOCATION_NAME;
    var wmo = day ? getWmoMeta(day.weatherCode, true) : DEFAULT_WMO;
    var tMax = day && isFiniteNum(day.tempMax) ? Math.round(day.tempMax) + '°C' : '—';
    var tMin = day && isFiniteNum(day.tempMin) ? Math.round(day.tempMin) + '°C' : '—';
    var summary = cityName + ': ' + wmo.desc + ' (' + tMax + ' / ' + tMin + ')';

    var descParts = ['Прогноз SkyCast для ' + cityName + ' на ' + (dateStr || dtStart) + '.'];
    descParts.push('Погода: ' + wmo.desc + ', днём ' + tMax + ', ночью ' + tMin + '.');
    if (day && isFiniteNum(day.precipProb)) descParts.push('Вероятность осадков: ' + day.precipProb + '%.');
    if (day && isFiniteNum(day.windMax)) descParts.push('Ветер до ' + Math.round(day.windMax) + ' м/с.');
    if (outfitAdvice) descParts.push(outfitAdvice);

    var uid = 'skycast-' + dtStart + '-' + Math.abs(Math.round((city && isFiniteNum(city.lat) ? city.lat : 0) * 1000)) + '@skycast.pwa';

    return [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//SkyCast//Weather PWA//RU',
      'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT',
      'UID:' + uid,
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + dtStart,
      'DTEND;VALUE=DATE:' + dtEnd,
      'SUMMARY:' + escapeIcsText(summary),
      'DESCRIPTION:' + escapeIcsText(descParts.join(' ')),
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n') + '\r\n';
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Core = {
    APP_VERSION: APP_VERSION,
    FORECAST_DAYS: FORECAST_DAYS,
    FALLBACK_LOCATION_NAME: FALLBACK_LOCATION_NAME,
    WMO_MAP: WMO_MAP,
    AQI_LEVELS: AQI_LEVELS,
    POLLUTANT_META: POLLUTANT_META,
    POLLEN_META: POLLEN_META,
    isFiniteNum: isFiniteNum,
    prefersReducedMotion: prefersReducedMotion,
    getTempBand: getTempBand,
    getWmoMeta: getWmoMeta,
    extractHHMM: extractHHMM,
    formatDayShort: formatDayShort,
    formatWeekdayShort: formatWeekdayShort,
    formatDailyCardTitle: formatDailyCardTitle,
    formatClockFromTimestamp: formatClockFromTimestamp,
    formatPressureTrend: formatPressureTrend,
    solarDeclinationDeg: solarDeclinationDeg,
    equationOfTimeMin: equationOfTimeMin,
    getCityNowIso: getCityNowIso,
    getSolarPosition: getSolarPosition,
    getSolarAltitudeDeg: getSolarAltitudeDeg,
    findPolarTransitionDate: findPolarTransitionDate,
    formatDaysRu: formatDaysRu,
    getSunProgress: getSunProgress,
    getMoonPhase: getMoonPhase,
    buildWeatherBriefing: buildWeatherBriefing,
    buildOutfitAdvice: buildOutfitAdvice,
    buildActivityInsights: buildActivityInsights,
    normalizeExtendedForecast: normalizeExtendedForecast,
    normalizeModelConsensus: normalizeModelConsensus,
    buildCityDeepLinkHash: buildCityDeepLinkHash,
    parseCityDeepLinkHash: parseCityDeepLinkHash,
    detectCriticalAlerts: detectCriticalAlerts,
    buildDayIcs: buildDayIcs,
    coordKey: coordKey,
    isCoordinateName: isCoordinateName,
    isPlaceholderLocationName: isPlaceholderLocationName,
    distanceKm: distanceKm,
    normalizeOpenMeteo: normalizeOpenMeteo,
    normalizeAqi: normalizeAqi,
    getPollutantAssessment: getPollutantAssessment,
    classifyPollutant: classifyPollutant,
    convertTemp: convertTemp,
    convertWind: convertWind,
    windUnit: windUnit,
    convertPressure: convertPressure,
    convertVisibility: convertVisibility,
    windDirectionText: windDirectionText,
    windRotationBucket: windRotationBucket,
    formatUvLabel: formatUvLabel,
    esc: esc,
    safeUrl: safeUrl
  };
})(window);
