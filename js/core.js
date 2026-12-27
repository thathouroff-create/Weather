(function (root) {
  'use strict';

  var APP_VERSION = '1.4.2';
  var FORECAST_DAYS = 6;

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

  var WIND_DIRS = ['С', 'СВ', 'В', 'ЮВ', 'Ю', 'ЮЗ', 'З', 'СЗ'];

  var WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
  var MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

  function isFiniteNum(v) {
    return typeof v === 'number' && Number.isFinite(v);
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
      var isDayPart = b.key === 'morning' || b.key === 'day'
        ? true
        : (b.key === 'night' ? false : (b.isDays.length ? b.isDays[0] : false));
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

    var daily = [];
    var dayCount = Math.min(FORECAST_DAYS, dTimes.length);
    for (var k = 0; k < dayCount; k++) {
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
    var name = typeof safeMeta.name === 'string' && safeMeta.name.trim()
      ? safeMeta.name.trim()
      : (lat.toFixed(2) + ', ' + lon.toFixed(2));

    return {
      city: {
        name: name,
        country: typeof safeMeta.country === 'string' ? safeMeta.country : '',
        lat: lat,
        lon: lon,
        timezone: typeof raw.timezone === 'string' ? raw.timezone : ''
      },
      current: {
        temp: isFiniteNum(cur.temperature_2m) ? cur.temperature_2m : null,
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
        components.push({
          key: k,
          label: metaItem.label,
          title: metaItem.title,
          hint: metaItem.hint,
          unit: metaItem.unit,
          value: Math.round(val * 10) / 10,
          level: assessment.level,
          statusLabel: assessment.statusLabel,
          badgeClass: assessment.badgeClass,
          levelClass: assessment.dotClass,
          normMax: assessment.normMax,
          isWithinNorm: assessment.isWithinNorm
        });
      }
    });

    var meta = AQI_LEVELS[level];
    return {
      europeanAqi: Math.round(euAqi),
      level: level,
      label: meta.label,
      badgeClass: meta.badgeClass,
      advice: meta.advice,
      components: components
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

  function getSunProgress(curTimeIso, sunriseIso, sunsetIso, daylightSec, daylightDeltaMin) {
    var curMin = parseMinutesOfDay(curTimeIso);
    var riseMin = parseMinutesOfDay(sunriseIso);
    var setMin = parseMinutesOfDay(sunsetIso);
    var isPolarNight = (isFiniteNum(daylightSec) && daylightSec <= 0) ||
      (riseMin !== null && setMin !== null && riseMin === setMin && typeof sunriseIso === 'string' && sunriseIso === sunsetIso);
    var isPolarDay = !isPolarNight && isFiniteNum(daylightSec) && daylightSec >= 86340;

    if (isPolarNight) {
      return {
        progress: 0,
        isDaylight: false,
        polarState: 'polar-night',
        sunriseLabel: '—',
        sunsetLabel: '—',
        remainingLabel: 'Полярная ночь',
        durationLabel: '',
        deltaLabel: '',
        summaryLabel: 'Полярная ночь · солнце за горизонтом'
      };
    }

    if (isPolarDay) {
      var polarProg = curMin !== null ? Math.max(0.05, Math.min(0.95, curMin / 1440)) : 0.5;
      return {
        progress: polarProg,
        isDaylight: true,
        polarState: 'polar-day',
        sunriseLabel: '24ч',
        sunsetLabel: '—',
        remainingLabel: 'Полярный день',
        durationLabel: '24ч 00м',
        deltaLabel: '',
        summaryLabel: 'Полярный день · солнце не заходит (24ч)'
      };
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
      return {
        progress: 0,
        isDaylight: false,
        polarState: 'normal',
        sunriseLabel: sunriseLabel,
        sunsetLabel: sunsetLabel,
        remainingLabel: '',
        durationLabel: durationLabel,
        deltaLabel: deltaLabel,
        summaryLabel: fallbackParts.join(' · ')
      };
    }

    var isDaylight = curMin >= riseMin && curMin <= setMin;
    var progress = 0;
    var remainingLabel = '';
    if (isDaylight) {
      progress = Math.max(0, Math.min(1, (curMin - riseMin) / (setMin - riseMin)));
      remainingLabel = 'До заката ' + formatDurationMinutes(setMin - curMin);
    } else {
      progress = curMin < riseMin ? 0 : 1;
      var toRise = curMin < riseMin ? (riseMin - curMin) : (1440 - curMin + riseMin);
      remainingLabel = 'До рассвета ' + formatDurationMinutes(toRise);
    }

    var summaryParts = [];
    if (remainingLabel) summaryParts.push(remainingLabel);
    if (durationLabel) summaryParts.push('день ' + durationLabel + (deltaLabel ? ' (' + deltaLabel + ')' : ''));

    return {
      progress: progress,
      isDaylight: isDaylight,
      polarState: 'normal',
      sunriseLabel: sunriseLabel,
      sunsetLabel: sunsetLabel,
      remainingLabel: remainingLabel,
      durationLabel: durationLabel,
      deltaLabel: deltaLabel,
      summaryLabel: summaryParts.join(' · ')
    };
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

  function getMoonPhase(isoDateOrTime) {
    var dt = null;
    if (typeof isoDateOrTime === 'string') {
      dt = parseIsoDateUtc(isoDateOrTime);
    }
    var ms = dt ? (dt.getTime() + 12 * 3600 * 1000) : Date.now();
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
          isSnow = Core_isSnowCode(h.weatherCode) || (isFiniteNum(h.temp) && h.temp <= 0.5);
        }
      }
    }

    if (precipSlotIdx === 0) {
      var nowLabel = isSnow ? 'Сейчас снег' : 'Сейчас дождь';
      chips.push({ text: nowLabel, tone: 'info' });
      summaryParts.push(isSnow ? 'Ожидается снег, одевайтесь теплее.' : 'Идут осадки — пригодится зонт.');
    } else if (precipSlotIdx > 0) {
      var whenTime = hourly[precipSlotIdx].label;
      chips.push({ text: (isSnow ? 'Снег с ' : 'Дождь с ') + whenTime, tone: 'info' });
      summaryParts.push((isSnow ? 'Снег возможен около ' : 'Дождь вероятен с ') + whenTime + ' — возьмите зонт.');
    }

    // 2. Black ice / freezing rain risk
    var crossesZero = minH <= 0.5 && maxH >= -2.5 && minH < 0.5 && (hasPrecipAny || (isFiniteNum(cur.precipProb) && cur.precipProb >= 35));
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

    // 5. Rapid pressure shift
    if (isFiniteNum(cur.pressureDeltaHpa) && Math.abs(cur.pressureDeltaHpa) >= 2.5) {
      chips.push({ text: cur.pressureDeltaHpa < 0 ? 'Давление падает' : 'Давление растёт', tone: 'info' });
    }

    // 6. High UV
    var peakUv = Math.max(isFiniteNum(cur.uvIndex) ? cur.uvIndex : 0, (daily[0] && isFiniteNum(daily[0].uvMax)) ? daily[0].uvMax : 0);
    if (peakUv >= 6) {
      chips.push({ text: 'Высокий УФ · SPF', tone: 'warn' });
    }

    // 7. Poor AQI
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

  function Core_isSnowCode(code) {
    return (code >= 71 && code <= 77) || code === 85 || code === 86;
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Core = {
    APP_VERSION: APP_VERSION,
    FORECAST_DAYS: FORECAST_DAYS,
    WMO_MAP: WMO_MAP,
    AQI_LEVELS: AQI_LEVELS,
    POLLUTANT_META: POLLUTANT_META,
    getTempBand: getTempBand,
    getWmoMeta: getWmoMeta,
    extractHHMM: extractHHMM,
    formatDayShort: formatDayShort,
    formatWeekdayShort: formatWeekdayShort,
    formatDailyCardTitle: formatDailyCardTitle,
    formatClockFromTimestamp: formatClockFromTimestamp,
    formatPressureTrend: formatPressureTrend,
    getSunProgress: getSunProgress,
    getMoonPhase: getMoonPhase,
    buildWeatherBriefing: buildWeatherBriefing,
    coordKey: coordKey,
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
