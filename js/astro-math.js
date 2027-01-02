(function () {
  'use strict';

  window.SkyCast = window.SkyCast || {};

  var DEG = Math.PI / 180;
  var RAD = 180 / Math.PI;
  var AXIAL_TILT_DEG = 23.439;
  var SYNODIC_MS = 29.53058867 * 86400000;
  var REF_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

  var MOON_PHASES = [
    { name: 'Новолуние', short: 'Новолун.' },
    { name: 'Растущий серп', short: 'Растущ.' },
    { name: 'Первая четверть', short: '1-я четв.' },
    { name: 'Растущая луна', short: 'Растущ.' },
    { name: 'Полнолуние', short: 'Полнолуние' },
    { name: 'Убывающая луна', short: 'Убывающ.' },
    { name: 'Последняя четверть', short: '3-я четв.' },
    { name: 'Стареющий серп', short: 'Стареющ.' }
  ];

  function normalize360(deg) {
    var r = deg % 360;
    return r < 0 ? r + 360 : r;
  }

  function normalizeLon180(deg) {
    var r = ((deg + 180) % 360 + 360) % 360 - 180;
    return r === -180 ? 180 : r;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function toUtcMs(utcMs) {
    return (typeof utcMs === 'number' && Number.isFinite(utcMs)) ? utcMs : Date.now();
  }

  function toJulianDate(ms) {
    return ms / 86400000 + 2440587.5;
  }

  function gmstDegrees(jd) {
    var d = jd - 2451545.0;
    var t = d / 36525.0;
    return normalize360(
      280.46061837 +
      360.98564736629 * d +
      0.000387933 * t * t -
      (t * t * t) / 38710000
    );
  }

  function computeSunEphemeris(ms) {
    var jd = toJulianDate(ms);
    var d = jd - 2451545.0;
    var g = normalize360(357.529 + 0.98560028 * d);
    var q = normalize360(280.459 + 0.98564736 * d);
    var gRad = g * DEG;
    var eclipticLonDeg = normalize360(q + 1.915 * Math.sin(gRad) + 0.020 * Math.sin(2 * gRad));
    var epsDeg = 23.4393 - 0.00000036 * d;
    var epsRad = epsDeg * DEG;
    var lRad = eclipticLonDeg * DEG;
    var declDeg = Math.asin(clamp(Math.sin(epsRad) * Math.sin(lRad), -1, 1)) * RAD;
    var raDeg = normalize360(Math.atan2(Math.cos(epsRad) * Math.sin(lRad), Math.cos(lRad)) * RAD);
    var eotDeg = normalizeLon180(q - raDeg);
    var eotMin = eotDeg * 4;
    var distAu = 1.00014 - 0.01671 * Math.cos(gRad) - 0.00014 * Math.cos(2 * gRad);

    return {
      jd: jd,
      d: d,
      gDeg: g,
      eclipticLonDeg: eclipticLonDeg,
      epsDeg: epsDeg,
      declDeg: declDeg,
      raDeg: raDeg,
      eotMin: eotMin,
      distAu: distAu
    };
  }

  function getSubsolarPoint(utcMs) {
    var ms = toUtcMs(utcMs);
    var eph = computeSunEphemeris(ms);
    var declDeg = eph.declDeg;
    var eotMin = eph.eotMin;

    var core = window.SkyCast && window.SkyCast.Core;
    if (core && typeof core.solarDeclinationDeg === 'function' && typeof core.equationOfTimeMin === 'function') {
      var dt = new Date(ms);
      var coreDecl = core.solarDeclinationDeg(dt);
      var coreEot = core.equationOfTimeMin(dt);
      if (Number.isFinite(coreDecl)) declDeg = coreDecl;
      if (Number.isFinite(coreEot)) eotMin = coreEot;
    }

    var gmstDeg = gmstDegrees(eph.jd);
    var utHours = (((ms % 86400000) + 86400000) % 86400000) / 3600000;
    var lonDeg = normalizeLon180(-(utHours - 12 + eotMin / 60) * 15);

    return {
      latDeg: Math.round(declDeg * 1000) / 1000,
      lonDeg: Math.round(lonDeg * 1000) / 1000,
      declDeg: Math.round(declDeg * 1000) / 1000,
      eotMin: Math.round(eotMin * 100) / 100,
      gmstDeg: Math.round(gmstDeg * 1000) / 1000
    };
  }

  function getSublunarPoint(utcMs) {
    var ms = toUtcMs(utcMs);
    var jd = toJulianDate(ms);
    var d = jd - 2451545.0;

    // Low-precision Meeus lunar position (~1 deg accuracy)
    var L0 = normalize360(218.316 + 13.176396 * d);
    var M = normalize360(134.963 + 13.064993 * d);
    var F = normalize360(93.272 + 13.229350 * d);
    var D = normalize360(297.850 + 12.190749 * d);
    var Ms = normalize360(357.529 + 0.985600 * d);

    var mRad = M * DEG;
    var fRad = F * DEG;
    var dRad = D * DEG;
    var msRad = Ms * DEG;

    var eclipticLonDeg = normalize360(
      L0 +
      6.289 * Math.sin(mRad) +
      1.274 * Math.sin(2 * dRad - mRad) +
      0.658 * Math.sin(2 * dRad) +
      0.214 * Math.sin(2 * mRad) -
      0.186 * Math.sin(msRad) -
      0.114 * Math.sin(2 * fRad)
    );

    var eclipticLatDeg =
      5.128 * Math.sin(fRad) +
      0.280 * Math.sin(mRad + fRad) +
      0.277 * Math.sin(mRad - fRad) +
      0.173 * Math.sin(2 * dRad - fRad);

    var distKm =
      385001 -
      20905 * Math.cos(mRad) -
      3699 * Math.cos(2 * dRad - mRad) -
      2956 * Math.cos(2 * dRad) -
      570 * Math.cos(2 * mRad);
    var distEarthRadii = distKm / 6371;

    var epsRad = (23.4393 - 0.00000036 * d) * DEG;
    var lRad = eclipticLonDeg * DEG;
    var bRad = eclipticLatDeg * DEG;

    var sinDec = Math.sin(bRad) * Math.cos(epsRad) + Math.cos(bRad) * Math.sin(epsRad) * Math.sin(lRad);
    var decDeg = Math.asin(clamp(sinDec, -1, 1)) * RAD;
    var y = Math.sin(lRad) * Math.cos(epsRad) - Math.tan(bRad) * Math.sin(epsRad);
    var x = Math.cos(lRad);
    var raDeg = normalize360(Math.atan2(y, x) * RAD);

    var gmstDeg = gmstDegrees(jd);
    var lonDeg = normalizeLon180(raDeg - gmstDeg);

    // Synodic phase aligned with Core.getMoonPhase
    var age = (((ms - REF_NEW_MOON_MS) % SYNODIC_MS) + SYNODIC_MS) % SYNODIC_MS;
    var phaseFrac = age / SYNODIC_MS;
    var phaseIndex = Math.floor((phaseFrac * 8) + 0.5) % 8;
    var illumination = Math.round(((1 - Math.cos(phaseFrac * Math.PI * 2)) / 2) * 100);
    var meta = MOON_PHASES[phaseIndex];

    return {
      latDeg: Math.round(decDeg * 1000) / 1000,
      lonDeg: Math.round(lonDeg * 1000) / 1000,
      eclipticLonDeg: Math.round(eclipticLonDeg * 100) / 100,
      eclipticLatDeg: Math.round(eclipticLatDeg * 100) / 100,
      phaseFrac: Math.round(phaseFrac * 10000) / 10000,
      illumination: illumination,
      nameRu: meta.name,
      shortRu: meta.short,
      distEarthRadii: Math.round(distEarthRadii * 100) / 100
    };
  }

  function getSunEarthOrbitState(utcMs) {
    var ms = toUtcMs(utcMs);
    var eph = computeSunEphemeris(ms);
    var sunLon = eph.eclipticLonDeg;
    var earthLon = normalize360(sunLon + 180);
    var seasonLabelRu;
    var seasonShortRu;

    if (sunLon < 90) {
      seasonLabelRu = 'Астрономическая весна (с 20 мар)';
      seasonShortRu = 'Весна (с 20 мар)';
    } else if (sunLon < 180) {
      seasonLabelRu = 'Астрономическое лето (с 21 июн)';
      seasonShortRu = 'Лето (с 21 июн)';
    } else if (sunLon < 270) {
      seasonLabelRu = 'Астрономическая осень (с 22 сен)';
      seasonShortRu = 'Осень (с 22 сен)';
    } else {
      seasonLabelRu = 'Астрономическая зима (с 21 дек)';
      seasonShortRu = 'Зима (с 21 дек)';
    }

    var distAu = Math.round(eph.distAu * 1000) / 1000;
    var perihelionNote;
    var perihelionShortRu;
    if (eph.distAu <= 0.986) {
      perihelionNote = 'Вблизи перигелия (' + distAu + ' а.е.)';
      perihelionShortRu = 'перигелий (' + distAu + ' а.е.)';
    } else if (eph.distAu >= 1.014) {
      perihelionNote = 'Вблизи афелия (' + distAu + ' а.е.)';
      perihelionShortRu = 'афелий (' + distAu + ' а.е.)';
    } else {
      perihelionNote = distAu + ' а.е. от Солнца';
      perihelionShortRu = distAu + ' а.е.';
    }

    return {
      earthOrbitAngleRad: earthLon * DEG,
      sunEclipticLonDeg: Math.round(sunLon * 100) / 100,
      axialTiltDeg: AXIAL_TILT_DEG,
      seasonLabelRu: seasonLabelRu,
      seasonShortRu: seasonShortRu,
      perihelionNote: perihelionNote,
      perihelionShortRu: perihelionShortRu
    };
  }

  function sunIlluminationCos(latDeg, lonDeg, subLatDeg, subLonDeg) {
    if (!Number.isFinite(latDeg) || !Number.isFinite(lonDeg) ||
        !Number.isFinite(subLatDeg) || !Number.isFinite(subLonDeg)) {
      return 0;
    }
    var lat1 = latDeg * DEG;
    var lat2 = subLatDeg * DEG;
    var dLon = (lonDeg - subLonDeg) * DEG;
    return clamp(
      Math.sin(lat1) * Math.sin(lat2) + Math.cos(lat1) * Math.cos(lat2) * Math.cos(dLon),
      -1,
      1
    );
  }

  window.SkyCast.AstroMath = {
    AXIAL_TILT_DEG: AXIAL_TILT_DEG,
    normalizeLon180: normalizeLon180,
    getSubsolarPoint: getSubsolarPoint,
    getSublunarPoint: getSublunarPoint,
    getSunEarthOrbitState: getSunEarthOrbitState,
    sunIlluminationCos: sunIlluminationCos
  };
})();
