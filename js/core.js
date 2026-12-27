(function (root) {
  'use strict';

  var APP_VERSION = '1.3.0';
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

  function normalizeOpenMeteo(raw, cityMeta) {
    if (!raw || typeof raw !== 'object' || !raw.current || !raw.hourly || !raw.daily) {
      throw new Error('Некорректный ответ погодного сервиса');
    }

    var cur = raw.current;
    var hTimes = Array.isArray(raw.hourly.time) ? raw.hourly.time : [];
    var hTemps = Array.isArray(raw.hourly.temperature_2m) ? raw.hourly.temperature_2m : [];
    var hCodes = Array.isArray(raw.hourly.weather_code) ? raw.hourly.weather_code : [];
    var hIsDay = Array.isArray(raw.hourly.is_day) ? raw.hourly.is_day : [];
    var hVis = Array.isArray(raw.hourly.visibility) ? raw.hourly.visibility : [];
    var hPrecip = Array.isArray(raw.hourly.precipitation_probability) ? raw.hourly.precipitation_probability : [];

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

    var hourly = [];
    var endIdx = Math.min(hTimes.length, startIdx + 12);
    for (var j = startIdx; j < endIdx; j++) {
      var hCode = isFiniteNum(hCodes[j]) ? hCodes[j] : 3;
      var hDay = hIsDay.length > j && isFiniteNum(hIsDay[j]) ? hIsDay[j] === 1 : true;
      var isNowSlot = j === startIdx;
      hourly.push({
        timeIso: hTimes[j],
        label: isNowSlot ? 'Сейчас' : extractHHMM(hTimes[j]),
        temp: isNowSlot
          ? (isFiniteNum(cur.temperature_2m) ? cur.temperature_2m : (isFiniteNum(hTemps[j]) ? hTemps[j] : null))
          : (isFiniteNum(hTemps[j]) ? hTemps[j] : null),
        weatherCode: isNowSlot && isFiniteNum(cur.weather_code) ? cur.weather_code : hCode,
        isDay: isNowSlot && isFiniteNum(cur.is_day) ? cur.is_day === 1 : hDay,
        precipProb: isFiniteNum(hPrecip[j]) ? Math.round(hPrecip[j]) : null
      });
    }

    var dTimes = Array.isArray(raw.daily.time) ? raw.daily.time : [];
    var dMax = Array.isArray(raw.daily.temperature_2m_max) ? raw.daily.temperature_2m_max : [];
    var dMin = Array.isArray(raw.daily.temperature_2m_min) ? raw.daily.temperature_2m_min : [];
    var dCodes = Array.isArray(raw.daily.weather_code) ? raw.daily.weather_code : [];
    var dSunrise = Array.isArray(raw.daily.sunrise) ? raw.daily.sunrise : [];
    var dSunset = Array.isArray(raw.daily.sunset) ? raw.daily.sunset : [];
    var dUv = Array.isArray(raw.daily.uv_index_max) ? raw.daily.uv_index_max : [];
    var dPrecip = Array.isArray(raw.daily.precipitation_probability_max) ? raw.daily.precipitation_probability_max : [];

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
        uvMax: isFiniteNum(dUv[k]) ? dUv[k] : null,
        precipProb: isFiniteNum(dPrecip[k]) ? Math.round(dPrecip[k]) : null
      });
    }

    var rawVis = hVis.length > startIdx ? hVis[startIdx] : null;
    var visibilityM = isFiniteNum(rawVis) && rawVis >= 0 ? rawVis : null;
    var rawCurPrecip = hPrecip.length > startIdx ? hPrecip[startIdx] : null;
    var precipProb = isFiniteNum(rawCurPrecip) ? Math.round(rawCurPrecip) : (daily[0] ? daily[0].precipProb : null);
    var uvIndex = isFiniteNum(cur.uv_index) ? cur.uv_index : (daily[0] ? daily[0].uvMax : null);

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
        pressureHpa: isFiniteNum(cur.surface_pressure) ? cur.surface_pressure : null,
        windSpeedMs: isFiniteNum(cur.wind_speed_10m) ? cur.wind_speed_10m : null,
        windDeg: isFiniteNum(cur.wind_direction_10m) ? cur.wind_direction_10m : null,
        clouds: isFiniteNum(cur.cloud_cover) ? Math.round(cur.cloud_cover) : null,
        weatherCode: isFiniteNum(cur.weather_code) ? cur.weather_code : 3,
        isDay: isFiniteNum(cur.is_day) ? cur.is_day === 1 : true,
        visibilityM: visibilityM,
        precipProb: precipProb,
        uvIndex: uvIndex,
        sunrise: daily[0] ? daily[0].sunrise : '',
        sunset: daily[0] ? daily[0].sunset : '',
        timeIso: curTimeIso
      },
      hourly: hourly,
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