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
    var sunFill = addLinearGrad(defs, uid + 's', [['0%', '#fde68a'], ['100%', '#f59e0b']]);
    var moonFill = addLinearGrad(defs, uid + 'm', [['0%', '#f1f5f9'], ['100%', '#94a3b8']]);
    var cloudLight = addLinearGrad(defs, uid + 'cl', [['0%', '#e2e8f0'], ['100%', '#94a3b8']]);
    var cloudMid = addLinearGrad(defs, uid + 'cm', [['0%', '#cbd5e1'], ['100%', '#64748b']]);
    var cloudDark = addLinearGrad(defs, uid + 'cd', [['0%', '#94a3b8'], ['100%', '#475569']]);

    switch (iconName) {
      case 'clear-day':
        addSun(svg, 32, 32, 13, sunFill);
        break;
      case 'clear-night':
        addMoon(svg, 31, 32, 1.05, moonFill);
        break;
      case 'partly-cloudy-day':
        addSun(svg, 41, 22, 9.5, sunFill);
        addCloud(svg, cloudLight, 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'partly-cloudy-night':
        addMoon(svg, 42, 21, 0.72, moonFill);
        addCloud(svg, cloudMid, 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'fog':
        addCloud(svg, cloudMid, 2, 0, 0.92, 'icon-cloud-back');
        el('line', { x1: 12, y1: 48, x2: 52, y2: 48, stroke: '#64748b', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-1' }, svg);
        el('line', { x1: 18, y1: 55, x2: 46, y2: 55, stroke: '#94a3b8', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-2' }, svg);
        break;
      case 'drizzle':
        addCloud(svg, cloudMid, 2, -2, 0.95, 'icon-cloud-front');
        addDrops(svg, '#3b82f6', [[22, 46], [34, 49], [44, 45]], false);
        break;
      case 'rain':
        addCloud(svg, cloudDark, 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#0ea5e9', [[19, 44], [29, 48], [39, 44], [47, 48]], false);
        break;
      case 'freezing-rain':
        addCloud(svg, cloudDark, 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#0284c7', [[21, 44], [33, 46], [44, 44]], true);
        break;
      case 'snow':
        addCloud(svg, cloudMid, 2, -3, 0.96, 'icon-cloud-front');
        addSnow(svg, [[20, 48], [31, 52], [42, 48], [26, 57], [37, 57]]);
        break;
      case 'thunderstorm':
        addCloud(svg, cloudDark, 2, -4, 0.96, 'icon-cloud-front');
        el('polygon', {
          points: '34,37 25,51 32,51 28,61 42,46 34,46',
          fill: '#f59e0b',
          class: 'icon-bolt'
        }, svg);
        addDrops(svg, '#0ea5e9', [[18, 45], [47, 46]], false);
        break;
      case 'cloudy':
      default:
        addCloud(svg, cloudMid, 12, 2, 0.72, 'icon-cloud-back');
        addCloud(svg, cloudLight, 0, 10, 0.92, 'icon-cloud-front');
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
      default:
        break;
    }

    return svg;
  }

  function createSolarArc(sunInfo) {
    var svg = el('svg', {
      viewBox: '0 0 180 62',
      fill: 'none',
      class: 'solar-arc-svg',
      'aria-hidden': 'true'
    });

    // Horizon line
    el('line', {
      x1: 14, y1: 52, x2: 166, y2: 52,
      stroke: 'currentColor',
      'stroke-opacity': '0.24',
      'stroke-width': '1.2',
      'stroke-linecap': 'round'
    }, svg);

    // Background dashed sun path
    el('path', {
      d: 'M 18 52 A 72 44 0 0 1 162 52',
      stroke: 'currentColor',
      'stroke-opacity': '0.26',
      'stroke-width': '1.8',
      'stroke-dasharray': '4 4',
      'stroke-linecap': 'round'
    }, svg);

    if (sunInfo && sunInfo.polarState === 'polar-night') {
      el('circle', {
        cx: 90, cy: 57, r: '3.2',
        fill: 'currentColor', 'fill-opacity': '0.38'
      }, svg);
    } else if (sunInfo && sunInfo.polarState === 'polar-day') {
      el('path', {
        d: 'M 18 52 A 72 44 0 0 1 162 52',
        stroke: '#f59e0b',
        'stroke-width': '2.2',
        'stroke-opacity': '0.82',
        'stroke-linecap': 'round'
      }, svg);

      var pDay = Math.max(0.05, Math.min(0.95, Number(sunInfo.progress) || 0.5));
      var aDay = Math.PI * (1 - pDay);
      var dx = 90 + 72 * Math.cos(aDay);
      var dy = 52 - 44 * Math.sin(aDay);

      el('circle', {
        cx: dx.toFixed(1), cy: dy.toFixed(1), r: '8',
        fill: '#fbbf24', 'fill-opacity': '0.26'
      }, svg);

      el('circle', {
        cx: dx.toFixed(1), cy: dy.toFixed(1), r: '4.2',
        fill: '#f59e0b',
        stroke: '#fef3c7',
        'stroke-width': '1.2'
      }, svg);
    } else if (sunInfo && sunInfo.isDaylight) {
      var p = Math.max(0.02, Math.min(0.98, Number(sunInfo.progress) || 0));
      var angle = Math.PI * (1 - p);
      var sx = 90 + 72 * Math.cos(angle);
      var sy = 52 - 44 * Math.sin(angle);

      el('path', {
        d: 'M 18 52 A 72 44 0 0 1 ' + sx.toFixed(1) + ' ' + sy.toFixed(1),
        stroke: '#f59e0b',
        'stroke-width': '2.4',
        'stroke-linecap': 'round'
      }, svg);

      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '8',
        fill: '#fbbf24', 'fill-opacity': '0.26'
      }, svg);

      el('circle', {
        cx: sx.toFixed(1), cy: sy.toFixed(1), r: '4.2',
        fill: '#f59e0b',
        stroke: '#fef3c7',
        'stroke-width': '1.2'
      }, svg);
    } else {
      el('circle', {
        cx: 90, cy: 52, r: '3.2',
        fill: 'currentColor', 'fill-opacity': '0.42'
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
