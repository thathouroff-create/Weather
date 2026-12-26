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

  function addMoon(svg, cx, cy, scale) {
    var g = el('g', { class: 'icon-moon', transform: 'translate(' + cx + ',' + cy + ') scale(' + scale + ')' }, svg);
    el('path', {
      d: 'M8 -16a18 18 0 1 0 10 31 15 15 0 0 1-10-31z',
      fill: '#e2e8f0'
    }, g);
    el('circle', { cx: 14, cy: -10, r: 1.9, fill: '#fde68a', class: 'icon-star' }, g);
    el('circle', { cx: 20, cy: -2, r: 1.4, fill: '#fef3c7', class: 'icon-star-delay' }, g);
  }

  function addCloud(svg, fillRef, dx, dy, scale, cls) {
    var g = el('g', {
      class: cls || 'icon-cloud-front',
      transform: 'translate(' + dx + ',' + dy + ') scale(' + scale + ')'
    }, svg);
    el('path', {
      d: 'M18 46h28c6.6 0 12-5 12-11.2 0-5.7-4.4-10.4-10.1-11.1C46.1 16 39.4 10.5 31.3 10.5c-9.1 0-16.6 7.1-17.1 16.1C8.5 27.8 4 32.8 4 38.7 4 42.9 7.8 46 18 46z',
      fill: fillRef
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
        el('circle', { cx: pos[0] - 1.5, cy: pos[1] + 10.5, r: 1.6, fill: '#e0f2fe' }, dg);
      }
    });
  }

  function addSnow(svg, positions) {
    var g = el('g', { class: 'icon-snow' }, svg);
    positions.forEach(function (pos, idx) {
      el('circle', {
        cx: pos[0], cy: pos[1], r: '3', fill: '#e0f2fe',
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
    var cloudLight = addLinearGrad(defs, uid + 'cl', [['0%', '#f1f5f9'], ['100%', '#cbd5e1']]);
    var cloudMid = addLinearGrad(defs, uid + 'cm', [['0%', '#cbd5e1'], ['100%', '#64748b']]);
    var cloudDark = addLinearGrad(defs, uid + 'cd', [['0%', '#94a3b8'], ['100%', '#475569']]);

    switch (iconName) {
      case 'clear-day':
        addSun(svg, 32, 32, 13, sunFill);
        break;
      case 'clear-night':
        addMoon(svg, 31, 32, 1.05);
        break;
      case 'partly-cloudy-day':
        addSun(svg, 41, 22, 9.5, sunFill);
        addCloud(svg, cloudLight, 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'partly-cloudy-night':
        addMoon(svg, 42, 21, 0.72);
        addCloud(svg, cloudMid, 2, 10, 0.92, 'icon-cloud-front');
        break;
      case 'fog':
        addCloud(svg, cloudMid, 2, 0, 0.92, 'icon-cloud-back');
        el('line', { x1: 12, y1: 48, x2: 52, y2: 48, stroke: '#94a3b8', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-1' }, svg);
        el('line', { x1: 18, y1: 55, x2: 46, y2: 55, stroke: '#cbd5e1', 'stroke-width': '3.5', 'stroke-linecap': 'round', class: 'icon-fog-2' }, svg);
        break;
      case 'drizzle':
        addCloud(svg, cloudMid, 2, -2, 0.95, 'icon-cloud-front');
        addDrops(svg, '#60a5fa', [[22, 46], [34, 49], [44, 45]], false);
        break;
      case 'rain':
        addCloud(svg, cloudDark, 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#38bdf8', [[19, 44], [29, 48], [39, 44], [47, 48]], false);
        break;
      case 'freezing-rain':
        addCloud(svg, cloudDark, 2, -3, 0.96, 'icon-cloud-front');
        addDrops(svg, '#7dd3fc', [[21, 44], [33, 46], [44, 44]], true);
        break;
      case 'snow':
        addCloud(svg, cloudMid, 2, -3, 0.96, 'icon-cloud-front');
        addSnow(svg, [[20, 48], [31, 52], [42, 48], [26, 57], [37, 57]]);
        break;
      case 'thunderstorm':
        addCloud(svg, cloudDark, 2, -4, 0.96, 'icon-cloud-front');
        el('polygon', {
          points: '34,37 25,51 32,51 28,61 42,46 34,46',
          fill: '#facc15',
          class: 'icon-bolt'
        }, svg);
        addDrops(svg, '#38bdf8', [[18, 45], [47, 46]], false);
        break;
      case 'cloudy':
      default:
        addCloud(svg, cloudMid, 12, 2, 0.72, 'icon-cloud-back');
        addCloud(svg, cloudLight, 0, 10, 0.92, 'icon-cloud-front');
        break;
    }

    return svg;
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Icons = {
    createWeatherIcon: createWeatherIcon
  };
})(window);
