(function (root) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var uidSeq = 0;

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function addLinearGrad(defs, id, stops) {
    var g = el('linearGradient', { id: id, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    stops.forEach(function (s) {
      el('stop', { offset: s[0], 'stop-color': s[1] }, g);
    });
    return 'url(#' + id + ')';
  }

  function addSun(svg, cx, cy, r, fillRef) {
    var sunGroup = el('g', { class: 'icon-sun' }, svg);
    el('circle', { cx: cx, cy: cy, r: r * 1.48, fill: '#fbbf24', 'fill-opacity': '0.18' }, sunGroup);
    var rays = el('g', { class: 'icon-rays' }, sunGroup);
    var rayCount = 8;
    for (var i = 0; i < rayCount; i++) {
      var ang = (i * Math.PI * 2) / rayCount;
      var x1 = (cx + Math.cos(ang) * (r + 4)).toFixed(1);
      var y1 = (cy + Math.sin(ang) * (r + 4)).toFixed(1);
      var x2 = (cx + Math.cos(ang) * (r + 8.5)).toFixed(1);
      var y2 = (cy + Math.sin(ang) * (r + 8.5)).toFixed(1);
      el('line', {
        x1: x1, y1: y1, x2: x2, y2: y2,
        stroke: '#f59e0b', 'stroke-width': '3', 'stroke-linecap': 'round'
      }, rays);
    }
    el('circle', { cx: cx, cy: cy, r: r, fill: fillRef }, sunGroup);
  }

  function addMoon(svg, cx, cy, scale, fillRef) {
    var g = el('g', { class: 'icon-moon', transform: 'translate(' + cx + ',' + cy + ') scale(' + scale + ')' }, svg);
    el('path', {
      d: 'M8 -16a18 18 0 1 0 10 31 15 15 0 0 1-10-31z',
      fill: fillRef || '#cbd5e1',
      stroke: 'rgba(100, 116, 139, 0.38)',
      'stroke-width': '1'
    }, g);
    el('circle', { cx: 14, cy: -10, r: 2.1, fill: '#f59e0b', class: 'icon-star' }, g);
    el('circle', { cx: 20, cy: -2, r: 1.5, fill: '#fbbf24', class: 'icon-star-delay' }, g);
  }

  function addCloud(svg, fillRef, dx, dy, scale, cls) {
    var g = el('g', {
      class: cls || 'icon-cloud-front',
      transform: 'translate(' + dx + ',' + dy + ') scale(' + scale + ')'
    }, svg);
    el('path', {
      d: 'M18 46h28c6.6 0 12-5 12-11.2 0-5.7-4.4-10.4-10.1-11.1C46.1 16 39.4 10.5 31.3 10.5c-9.1 0-16.6 7.1-17.1 16.1C8.5 27.8 4 32.8 4 38.7 4 42.9 7.8 46 18 46z',
      fill: fillRef,
      stroke: 'rgba(100, 116, 139, 0.30)',
      'stroke-width': '1.1'
    }, g);
  }

  function addDrops(svg, color, positions, isFreezing) {
    var g = el('g', { class: 'icon-precip' }, svg);
    positions.forEach(function (pos, idx) {
      var dg = el('g', { class: idx % 2 === 0 ? 'icon-drop-1' : 'icon-drop-2' }, g);
      el('line', {
        x1: pos[0], y1: pos[1], x2: pos[0] - 2.5, y2: pos[1] + 8,
        stroke: color, 'stroke-width': '3', 'stroke-linecap': 'round'
      }, dg);
      if (isFreezing) {
        el('circle', { cx: pos[0] - 1.5, cy: pos[1] + 10.5, r: 1.8, fill: '#7dd3fc', stroke: 'rgba(2, 132, 199, 0.45)', 'stroke-width': '0.8' }, dg);
      }
    });
  }

  function addSnow(svg, positions) {
    var g = el('g', { class: 'icon-snow' }, svg);
    positions.forEach(function (pos, idx) {
      el('circle', {
        cx: pos[0], cy: pos[1], r: '3.1',
        fill: idx % 2 === 0 ? '#38bdf8' : '#7dd3fc',
        stroke: 'rgba(2, 132, 199, 0.42)',
        'stroke-width': '0.85',
        class: idx % 2 === 0 ? 'icon-flake-1' : 'icon-flake-2'
      }, g);
    });
  }

  function createWeatherIcon(iconName, label) {
    var uid = 'scwx' + (++uidSeq);
    var svg = el('svg', {
      viewBox: '0 0 64 64',
      fill: 'none',
      class: 'wx-svg wx-' + iconName
    });

    if (label) {
      svg.setAttribute('role', 'img');
      svg.setAttribute('aria-label', label);
    } else {
      svg.setAttribute('aria-hidden', 'true');
    }

    var defs = el('defs', null, svg);
    var gradCache = {};
    function getGrad(key) {
      if (gradCache[key]) return gradCache[key];
      if (key === 's') gradCache[key] = addLinearGrad(defs, uid + 's', [['0%', '#fde68a'], ['100%', '#f59e0b']]);
      else if (key === 'm') gradCache[key] = addLinearGrad(defs, uid + 'm', [['0%', '#f1f5f9'], ['100%', '#94a3b8']]);
      else if (key === 'cl') gradCache[key] = addLinearGrad(defs, uid + 'cl', [['0%', '#e2e8f0'], ['100%', '#94a3b8']]);
      else if (key === 'cm') gradCache[key] = addLinearGrad(defs, uid + 'cm', [['0%', '#cbd5e1'], ['100%', '#64748b']]);
      else if (key === 'cd') gradCache[key] = addLinearGrad(defs, uid + 'cd', [['0%', '#94a3b8'], ['100%', '#475569']]);
      return gradCache[key];
    }

    switch (iconName) {
      case 'clear-day':
        addSun(svg, 32, 32, 13, getGrad('s'));
        break;
      case 'clear-night':
        addMoon(svg, 31, 32, 1.05, getGrad('m'));
        break;
      case 'partly-cloudy-day':
        addSun(svg, 41, 22, 9.5, getGrad('s'));
        addCloud(svg, getGrad('cl'), 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'partly-cloudy-night':
        addMoon(svg, 42, 21, 0.72, getGrad('m'));
        addCloud(svg, getGrad('cm'), 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'fog':
        addCloud(svg, getGrad('cm'), 2, 0, 0.92, 'icon-cloud-back');
        el('line', { x1: 12, y1: 48, x2: 52, y2: 48, stroke: '#64748b', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-1' }, svg);
        el('line', { x1: 18, y1: 55, x2: 46, y2: 55, stroke: '#94a3b8', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-2' }, svg);
        break;
      case 'drizzle':
        addCloud(svg, getGrad('cm'), 2, -2, 0.95, 'icon-cloud-front');
        addDrops(svg, '#3b82f6', [[22, 46], [34, 49], [44, 45]], false);
        break;
      case 'rain':
        addCloud(svg, getGrad('cd'), 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#0ea5e9', [[19, 44], [29, 48], [39, 44], [47, 48]], false);
        break;
      case 'freezing-rain':
        addCloud(svg, getGrad('cd'), 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#0284c7', [[21, 44], [33, 46], [44, 44]], true);
        break;
      case 'snow':
        addCloud(svg, getGrad('cm'), 2, -3, 0.96, 'icon-cloud-front');
        addSnow(svg, [[20, 48], [31, 52], [42, 48], [26, 57], [37, 57]]);
        break;
      case 'thunderstorm':
        addCloud(svg, getGrad('cd'), 2, -4, 0.96, 'icon-cloud-front');
        el('polygon', {
          points: '34,37 25,51 32,51 28,61 42,46 34,46',
          fill: '#f59e0b',
          class: 'icon-bolt'
        }, svg);
        addDrops(svg, '#0ea5e9', [[18, 45], [47, 46]], false);
        break;
      case 'cloudy':
      default:
        addCloud(svg, getGrad('cm'), 12, 2, 0.72, 'icon-cloud-back');
        addCloud(svg, getGrad('cl'), 0, 10, 0.92, 'icon-cloud-front');
        break;
    }

    return svg;
  }

  function createUiIcon(name, size) {
    var s = size || 16;
    var svg = el('svg', {
      width: s,
      height: s,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2.1',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      class: 'ui-svg ui-svg-' + name,
      'aria-hidden': 'true'
    });

    switch (name) {
      case 'sun':
        el('circle', { cx: 12, cy: 12, r: 4, fill: 'currentColor', 'fill-opacity': '0.2' }, svg);
        el('line', { x1: 12, y1: 2, x2: 12, y2: 5 }, svg);
        el('line', { x1: 12, y1: 19, x2: 12, y2: 22 }, svg);
        el('line', { x1: 4.93, y1: 4.93, x2: 7.05, y2: 7.05 }, svg);
        el('line', { x1: 16.95, y1: 16.95, x2: 19.07, y2: 19.07 }, svg);
        el('line', { x1: 2, y1: 12, x2: 5, y2: 12 }, svg);
        el('line', { x1: 19, y1: 12, x2: 22, y2: 12 }, svg);
        el('line', { x1: 4.93, y1: 19.07, x2: 7.05, y2: 16.95 }, svg);
        el('line', { x1: 16.95, y1: 7.05, x2: 19.07, y2: 4.93 }, svg);
        break;
      case 'moon':
        el('path', { d: 'M21 12.79A9 9 0 1 1 11.21 3a7 7 0 0 0 9.79 9.79z', fill: 'currentColor', 'fill-opacity': '0.18' }, svg);
        break;
      case 'star-outline':
        el('polygon', { points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2' }, svg);
        break;
      case 'star-filled':
        el('polygon', {
          points: '12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2',
          fill: 'currentColor'
        }, svg);
        break;
      case 'droplet':
        el('path', { d: 'M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z', fill: 'currentColor', 'fill-opacity': '0.28' }, svg);
        break;
      case 'refresh':
        el('path', { d: 'M21 12a9 9 0 1 1-2.64-6.36' }, svg);
        el('polyline', { points: '21 3 21 9 15 9' }, svg);
        break;
      case 'chevron-down':
        el('polyline', { points: '6 9 12 15 18 9' }, svg);
        break;
      case 'alert':
        el('path', { d: 'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z' }, svg);
        el('line', { x1: 12, y1: 9, x2: 12, y2: 13 }, svg);
        el('line', { x1: 12, y1: 17, x2: 12.01, y2: 17 }, svg);
        break;
      case 'close':
        el('line', { x1: 18, y1: 6, x2: 6, y2: 18 }, svg);
        el('line', { x1: 6, y1: 6, x2: 18, y2: 18 }, svg);
        break;
      case 'compare':
        el('rect', { x: 3, y: 4, width: 7.5, height: 16, rx: 1.5 }, svg);
        el('rect', { x: 13.5, y: 4, width: 7.5, height: 16, rx: 1.5 }, svg);
        break;
      case 'arrow-down':
        el('line', { x1: 12, y1: 4, x2: 12, y2: 19 }, svg);
        el('polyline', { points: '6 13 12 19 18 13' }, svg);
        break;
      case 'share':
        el('circle', { cx: 18, cy: 5, r: 3 }, svg);
        el('circle', { cx: 6, cy: 12, r: 3 }, svg);
        el('circle', { cx: 18, cy: 19, r: 3 }, svg);
        el('line', { x1: '8.59', y1: '13.51', x2: '15.42', y2: '17.49' }, svg);
        el('line', { x1: '15.41', y1: '6.51', x2: '8.59', y2: '10.49' }, svg);
        break;
      case 'bell':
        el('path', { d: 'M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9' }, svg);
        el('path', { d: 'M13.73 21a2 2 0 0 1-3.46 0' }, svg);
        break;
      case 'bell-off':
        el('path', { d: 'M13.73 21a2 2 0 0 1-3.46 0' }, svg);
        el('path', { d: 'M18.63 13A17.89 17.89 0 0 1 18 8' }, svg);
        el('path', { d: 'M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14' }, svg);
        el('path', { d: 'M18 8a6 6 0 0 0-9.33-5' }, svg);
        el('line', { x1: 1, y1: 1, x2: 23, y2: 23 }, svg);
        break;
      case 'calendar':
        el('rect', { x: 3, y: 4, width: 18, height: 18, rx: 2, ry: 2 }, svg);
        el('line', { x1: 16, y1: 2, x2: 16, y2: 6 }, svg);
        el('line', { x1: 8, y1: 2, x2: 8, y2: 6 }, svg);
        el('line', { x1: 3, y1: 10, x2: 21, y2: 10 }, svg);
        break;
      case 'layers':
        el('polygon', { points: '12 2 2 7 12 12 22 7 12 2' }, svg);
        el('polyline', { points: '2 12 12 17 22 12' }, svg);
        el('polyline', { points: '2 17 12 22 22 17' }, svg);
        break;
      case 'crosshair':
        el('circle', { cx: 12, cy: 12, r: 7 }, svg);
        el('circle', { cx: 12, cy: 12, r: 2 }, svg);
        el('line', { x1: 12, y1: 2, x2: 12, y2: 5 }, svg);
        el('line', { x1: 12, y1: 19, x2: 12, y2: 22 }, svg);
        el('line', { x1: 2, y1: 12, x2: 5, y2: 12 }, svg);
        el('line', { x1: 19, y1: 12, x2: 22, y2: 12 }, svg);
        break;
      default:
        break;
    }

    return svg;
  }

  function buildEllipticTrailPath(cx, yc, rx, ry, startHaDeg, endHaDeg) {
    var rad = Math.PI / 180;
    var span = ((endHaDeg - startHaDeg) % 360 + 360) % 360;
    if (span < 0.5) return '';
    var steps = Math.max(2, Math.ceil(span / 5));
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var ha = (startHaDeg + (span * i) / steps) * rad;
      var x = cx + rx * Math.sin(ha);
      var y = yc - ry * Math.cos(ha);
      pts.push((i === 0 ? 'M ' : 'L ') + x.toFixed(1) + ' ' + y.toFixed(1));
    }
    return pts.join(' ');
  }

  function createSolarArc(sunInfo) {
    var uid = 'scsol' + (++uidSeq);
    var cx = 90;
    var cy = 66;
    var R = 46;
    var earthR = 7.5;
    var info = sunInfo || {};
    var polarState = info.polarState || 'normal';
    var isDaylight = Boolean(info.isDaylight);
    var sunAboveHorizon = isDaylight || polarState === 'polar-day';
    var isTwilight = !sunAboveHorizon && (info.twilightPhase === 'civil' || info.twilightPhase === 'nautical');

    var hasProj = typeof info.orbitRx === 'number' && Number.isFinite(info.orbitRx) &&
      typeof info.orbitRy === 'number' && Number.isFinite(info.orbitRy) &&
      typeof info.sunX === 'number' && Number.isFinite(info.sunX) &&
      typeof info.sunY === 'number' && Number.isFinite(info.sunY);

    var yc = cy + R * (typeof info.orbitCenterY === 'number' && Number.isFinite(info.orbitCenterY) ? info.orbitCenterY : 0);
    var rx = Math.max(4, R * (hasProj ? info.orbitRx : 1));
    var ry = Math.max(1.5, R * (hasProj ? info.orbitRy : 1));

    var fallbackAng = typeof info.orbitAngleRad === 'number' && Number.isFinite(info.orbitAngleRad)
      ? info.orbitAngleRad
      : (isDaylight ? Math.PI / 2 : -Math.PI / 2);

    var sx = hasProj ? (cx + R * info.sunX) : (cx + R * Math.cos(fallbackAng));
    var sy = hasProj ? (cy + R * info.sunY) : (cy - R * Math.sin(fallbackAng));

    var haDeg = typeof info.hourAngleDeg === 'number' && Number.isFinite(info.hourAngleDeg)
      ? info.hourAngleDeg
      : ((Math.atan2(sx - cx, yc - sy) * 180) / Math.PI);

    var svg = el('svg', {
      viewBox: '0 0 180 132',
      fill: 'none',
      class: 'solar-arc-svg solar-orbit-svg',
      'aria-hidden': 'true'
    });

    var defs = el('defs', null, svg);
    var clip = el('clipPath', { id: uid + 'clip' }, defs);
    el('circle', { cx: cx, cy: cy, r: R }, clip);

    var clipDay = el('clipPath', { id: uid + 'cday' }, defs);
    el('rect', { x: 0, y: 0, width: 180, height: cy }, clipDay);

    var clipNight = el('clipPath', { id: uid + 'cnight' }, defs);
    el('rect', { x: 0, y: cy, width: 180, height: 132 - cy }, clipNight);

    var clipEarth = el('clipPath', { id: uid + 'cearth' }, defs);
    el('circle', { cx: cx, cy: cy, r: earthR }, clipEarth);

    var daySkyGrad = el('linearGradient', { id: uid + 'dsky', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    el('stop', {
      offset: '0%',
      'stop-color': sunAboveHorizon ? '#38bdf8' : (isTwilight ? '#1e3a8a' : '#0f172a'),
      'stop-opacity': sunAboveHorizon ? '0.26' : (isTwilight ? '0.26' : '0.16')
    }, daySkyGrad);
    el('stop', {
      offset: '100%',
      'stop-color': sunAboveHorizon ? '#f59e0b' : (isTwilight ? '#d97706' : '#1e293b'),
      'stop-opacity': sunAboveHorizon ? '0.16' : (isTwilight ? '0.16' : '0.08')
    }, daySkyGrad);

    var nightSkyGrad = el('linearGradient', { id: uid + 'nsky', x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': isTwilight ? '#1e293b' : '#0f172a', 'stop-opacity': isTwilight ? '0.24' : '0.32' }, nightSkyGrad);
    el('stop', { offset: '16%', 'stop-color': '#0f172a', 'stop-opacity': '0.38' }, nightSkyGrad);
    el('stop', { offset: '34%', 'stop-color': '#091124', 'stop-opacity': '0.46' }, nightSkyGrad);
    el('stop', { offset: '100%', 'stop-color': '#020617', 'stop-opacity': '0.58' }, nightSkyGrad);

    var earthNightGrad = el('radialGradient', { id: uid + 'earthn', cx: '50%', cy: '50%', r: '70%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#1e3a8a' }, earthNightGrad);
    el('stop', { offset: '100%', 'stop-color': '#020617' }, earthNightGrad);

    var earthDayGrad = el('radialGradient', { id: uid + 'earthd', cx: '38%', cy: '32%', r: '72%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#7dd3fc' }, earthDayGrad);
    el('stop', { offset: '55%', 'stop-color': '#0ea5e9' }, earthDayGrad);
    el('stop', { offset: '100%', 'stop-color': '#1d4ed8' }, earthDayGrad);

    var sunCoreGrad = el('radialGradient', { id: uid + 'sunc', cx: '36%', cy: '32%', r: '70%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#fffbeb' }, sunCoreGrad);
    el('stop', { offset: '55%', 'stop-color': '#fde047' }, sunCoreGrad);
    el('stop', { offset: '100%', 'stop-color': '#f59e0b' }, sunCoreGrad);

    var sunNightGrad = el('radialGradient', { id: uid + 'sunn', cx: '36%', cy: '32%', r: '70%' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#fcd34d' }, sunNightGrad);
    el('stop', { offset: '100%', 'stop-color': '#d97706' }, sunNightGrad);

    // Clipped celestial sphere interior
    var sphereClip = el('g', { 'clip-path': 'url(#' + uid + 'clip)' }, svg);
    el('rect', { x: cx - R, y: cy - R, width: R * 2, height: R, fill: 'url(#' + uid + 'dsky)' }, sphereClip);
    el('rect', { x: cx - R, y: cy, width: R * 2, height: R, fill: 'url(#' + uid + 'nsky)' }, sphereClip);

    // Subtle stars in deep night zone
    [
      [63, 89, 0.95, 0.44],
      [117, 88, 0.85, 0.38],
      [75, 102, 1.05, 0.48],
      [106, 101, 0.8, 0.34]
    ].forEach(function (st) {
      el('circle', {
        cx: st[0], cy: st[1], r: st[2],
        fill: '#e2e8f0', 'fill-opacity': st[3]
      }, sphereClip);
    });

    // Faint meridian vertical axis & ±45° altitude ticks
    el('line', {
      x1: cx, y1: cy - R, x2: cx, y2: cy + R,
      stroke: 'currentColor',
      'stroke-opacity': '0.10',
      'stroke-width': '0.8'
    }, sphereClip);
    el('line', {
      x1: cx - 3, y1: (cy - R * 0.707).toFixed(1),
      x2: cx + 3, y2: (cy - R * 0.707).toFixed(1),
      stroke: 'currentColor', 'stroke-opacity': '0.16', 'stroke-width': '0.8'
    }, sphereClip);
    el('line', {
      x1: cx - 3, y1: (cy + R * 0.707).toFixed(1),
      x2: cx + 3, y2: (cy + R * 0.707).toFixed(1),
      stroke: 'currentColor', 'stroke-opacity': '0.16', 'stroke-width': '0.8'
    }, sphereClip);

    // Outer celestial sphere rim
    el('circle', {
      cx: cx, cy: cy, r: R,
      stroke: 'currentColor',
      'stroke-opacity': '0.22',
      'stroke-width': '1.1'
    }, svg);

    // Horizon plane
    el('line', {
      x1: 22, y1: cy, x2: 158, y2: cy,
      stroke: 'currentColor',
      'stroke-opacity': '0.34',
      'stroke-width': '1.2',
      'stroke-linecap': 'round'
    }, svg);

    // East / West cardinal hints
    var eastTxt = el('text', {
      x: 12, y: cy + 3.5,
      'text-anchor': 'middle',
      'font-size': '8',
      'font-weight': '700',
      fill: 'currentColor',
      'fill-opacity': '0.62'
    }, svg);
    eastTxt.textContent = 'В';

    var westTxt = el('text', {
      x: 168, y: cy + 3.5,
      'text-anchor': 'middle',
      'font-size': '8',
      'font-weight': '700',
      fill: 'currentColor',
      'fill-opacity': '0.62'
    }, svg);
    westTxt.textContent = 'З';

    // Exact 3D diurnal ellipse (clipped into above-horizon sunlit arc & below-horizon dashed arc)
    el('ellipse', {
      cx: cx, cy: yc.toFixed(1), rx: rx.toFixed(1), ry: ry.toFixed(1),
      stroke: 'currentColor',
      'stroke-opacity': '0.28',
      'stroke-width': '1.4',
      'stroke-dasharray': '3.5 3.5',
      'clip-path': 'url(#' + uid + 'cnight)'
    }, svg);

    el('ellipse', {
      cx: cx, cy: yc.toFixed(1), rx: rx.toFixed(1), ry: ry.toFixed(1),
      stroke: '#f59e0b',
      'stroke-opacity': sunAboveHorizon ? '0.42' : '0.52',
      'stroke-width': '1.8',
      'clip-path': 'url(#' + uid + 'cday)'
    }, svg);

    // Elapsed diurnal progress arc & horizon sunrise/sunset intersection dots
    var cosH_hor = (yc - cy) / ry;
    if (polarState === 'normal' && Math.abs(cosH_hor) < 0.995) {
      var hHorDeg = (Math.acos(cosH_hor) * 180) / Math.PI;
      var sinH_hor = Math.sqrt(Math.max(0, 1 - cosH_hor * cosH_hor));
      var trailD = '';
      if (isDaylight) {
        var clampedDayHa = Math.max(-hHorDeg, Math.min(hHorDeg, haDeg));
        if ((clampedDayHa - (-hHorDeg)) >= 0.5) {
          trailD = buildEllipticTrailPath(cx, yc, rx, ry, -hHorDeg, clampedDayHa);
        }
      } else {
        var nightDiff = ((haDeg - hHorDeg) % 360 + 360) % 360;
        if (nightDiff > 345) nightDiff = 0;
        if (nightDiff >= 0.5) {
          trailD = buildEllipticTrailPath(cx, yc, rx, ry, hHorDeg, hHorDeg + nightDiff);
        }
      }
      if (trailD) {
        el('path', {
          d: trailD,
          stroke: isDaylight ? '#f59e0b' : '#d97706',
          'stroke-opacity': isDaylight ? '0.95' : '0.62',
          'stroke-width': isDaylight ? '2.4' : '2.0',
          'stroke-linecap': 'round'
        }, svg);
      }
      el('circle', {
        cx: (cx - rx * sinH_hor).toFixed(1), cy: cy, r: '2.4',
        fill: '#f59e0b', 'fill-opacity': '0.90'
      }, svg);
      el('circle', {
        cx: (cx + rx * sinH_hor).toFixed(1), cy: cy, r: '2.4',
        fill: '#94a3b8', 'fill-opacity': '0.90'
      }, svg);
    } else {
      var polarTrailD = buildEllipticTrailPath(cx, yc, rx, ry, haDeg - 90, haDeg);
      if (polarTrailD) {
        el('path', {
          d: polarTrailD,
          stroke: polarState === 'polar-day' ? '#f59e0b' : '#d97706',
          'stroke-opacity': polarState === 'polar-day' ? '0.92' : '0.58',
          'stroke-width': polarState === 'polar-day' ? '2.3' : '1.9',
          'stroke-linecap': 'round'
        }, svg);
      }
    }

    // Noon & midnight culmination reference dots on diurnal ellipse
    el('circle', { cx: cx, cy: (yc - ry).toFixed(1), r: '1.4', fill: '#fbbf24', 'fill-opacity': '0.55' }, svg);
    el('circle', { cx: cx, cy: (yc + ry).toFixed(1), r: '1.4', fill: '#94a3b8', 'fill-opacity': '0.42' }, svg);

    // Dashed sightline from observer at Earth center to current Sun
    el('line', {
      x1: cx, y1: cy, x2: sx.toFixed(1), y2: sy.toFixed(1),
      stroke: sunAboveHorizon ? '#fbbf24' : '#94a3b8',
      'stroke-opacity': sunAboveHorizon ? '0.48' : '0.32',
      'stroke-width': '1',
      'stroke-dasharray': '2.5 2.5'
    }, svg);

    // Mini Earth globe with real-time day/night terminator rotated toward the Sun
    var sunAngleDeg = (Math.atan2(sy - cy, sx - cx) * 180) / Math.PI;
    var earthClipGroup = el('g', { 'clip-path': 'url(#' + uid + 'cearth)' }, svg);
    el('circle', { cx: cx, cy: cy, r: earthR, fill: 'url(#' + uid + 'earthn)' }, earthClipGroup);
    var litHalf = el('g', {
      transform: 'rotate(' + sunAngleDeg.toFixed(1) + ' ' + cx + ' ' + cy + ')'
    }, earthClipGroup);
    el('rect', {
      x: cx, y: cy - earthR - 1, width: earthR + 2, height: (earthR + 1) * 2,
      fill: 'url(#' + uid + 'earthd)'
    }, litHalf);

    el('circle', {
      cx: cx, cy: cy, r: earthR,
      stroke: 'rgba(186, 230, 253, 0.58)',
      'stroke-width': '0.9'
    }, svg);
    el('ellipse', {
      cx: cx, cy: cy, rx: '3.2', ry: (earthR - 0.3).toFixed(1),
      stroke: 'rgba(224, 242, 254, 0.28)',
      'stroke-width': '0.7'
    }, svg);
    el('line', {
      x1: (cx - earthR + 0.4).toFixed(1), y1: cy, x2: (cx + earthR - 0.4).toFixed(1), y2: cy,
      stroke: 'rgba(224, 242, 254, 0.28)',
      'stroke-width': '0.7'
    }, svg);

    // Observer location pin on Earth
    el('circle', { cx: cx, cy: (cy - earthR).toFixed(1), r: '2.8', fill: '#38bdf8', 'fill-opacity': '0.28' }, svg);
    el('circle', { cx: cx, cy: (cy - earthR).toFixed(1), r: '1.5', fill: '#e0f2fe', stroke: '#0284c7', 'stroke-width': '0.6' }, svg);

    // Real-time Sun Orb
    if (sunAboveHorizon) {
      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '11.5',
        fill: '#fbbf24', 'fill-opacity': '0.24'
      }, svg);
      var orbRaysWrap = el('g', {
        transform: 'translate(' + sx.toFixed(1) + ',' + sy.toFixed(1) + ')'
      }, svg);
      var orbRays = el('g', {
        class: 'solar-orb-rays'
      }, orbRaysWrap);
      for (var ri = 0; ri < 8; ri++) {
        var rAng = (ri * Math.PI) / 4;
        el('line', {
          x1: (Math.cos(rAng) * 7.2).toFixed(1),
          y1: (Math.sin(rAng) * 7.2).toFixed(1),
          x2: (Math.cos(rAng) * 9.8).toFixed(1),
          y2: (Math.sin(rAng) * 9.8).toFixed(1),
          stroke: '#fbbf24',
          'stroke-width': '1.3',
          'stroke-linecap': 'round'
        }, orbRays);
      }
      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '5.6',
        fill: 'url(#' + uid + 'sunc)',
        stroke: '#fef3c7',
        'stroke-width': '1.1'
      }, svg);
    } else {
      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '8.8',
        fill: '#f59e0b', 'fill-opacity': '0.18'
      }, svg);
      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '4.6',
        fill: 'url(#' + uid + 'sunn)',
        'fill-opacity': '0.90',
        stroke: '#fde68a',
        'stroke-opacity': '0.75',
        'stroke-width': '0.95'
      }, svg);
    }

    return svg;
  }

  function createMoonPhaseIcon(phaseIndex, size) {
    var s = size || 14;
    var idx = Math.max(0, Math.min(7, Number(phaseIndex) || 0));
    var svg = el('svg', {
      width: s,
      height: s,
      viewBox: '0 0 24 24',
      fill: 'none',
      class: 'ui-svg ui-svg-moon-phase',
      'aria-hidden': 'true'
    });

    el('circle', {
      cx: 12, cy: 12, r: 9,
      stroke: 'currentColor',
      'stroke-width': '1.6',
      'stroke-opacity': '0.65'
    }, svg);

    switch (idx) {
      case 0: // New moon
        el('circle', { cx: 12, cy: 12, r: 7.5, fill: 'currentColor', 'fill-opacity': '0.12' }, svg);
        break;
      case 1: // Waxing crescent
        el('path', { d: 'M12 3a9 9 0 0 1 0 18 5.5 9 0 0 0 0-18z', fill: 'currentColor' }, svg);
        break;
      case 2: // First quarter
        el('path', { d: 'M12 3a9 9 0 0 1 0 18z', fill: 'currentColor' }, svg);
        break;
      case 3: // Waxing gibbous
        el('path', { d: 'M12 3a9 9 0 0 1 0 18 5 9 0 0 1 0-18z', fill: 'currentColor' }, svg);
        break;
      case 4: // Full moon
        el('circle', { cx: 12, cy: 12, r: 8.5, fill: 'currentColor' }, svg);
        break;
      case 5: // Waning gibbous
        el('path', { d: 'M12 3a9 9 0 0 0 0 18 5 9 0 0 0 0-18z', fill: 'currentColor' }, svg);
        break;
      case 6: // Last quarter
        el('path', { d: 'M12 3a9 9 0 0 0 0 18z', fill: 'currentColor' }, svg);
        break;
      case 7: // Waning crescent
      default:
        el('path', { d: 'M12 3a9 9 0 0 0 0 18 5.5 9 0 0 1 0-18z', fill: 'currentColor' }, svg);
        break;
    }

    return svg;
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Icons = {
    createWeatherIcon: createWeatherIcon,
    createUiIcon: createUiIcon,
    createSolarArc: createSolarArc,
    createMoonPhaseIcon: createMoonPhaseIcon
  };
})(window);
