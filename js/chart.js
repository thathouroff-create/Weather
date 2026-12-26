(function (root) {
  'use strict';

  var lastState = null;
  var activeIndex = -1;
  var boundCanvas = null;
  var resizeObserver = null;
  var rafId = 0;

  function palette(isDark) {
    if (isDark) {
      return {
        grid: 'rgba(148, 163, 184, 0.14)',
        text: '#cbd5e1',
        muted: '#94a3b8',
        maxLine: '#60a5fa',
        minLine: '#38bdf8',
        fillTop: 'rgba(59, 130, 246, 0.30)',
        fillBottom: 'rgba(59, 130, 246, 0.02)',
        pointBorder: '#0f172a',
        rangeBand: 'rgba(56, 189, 248, 0.12)',
        tooltipBg: 'rgba(15, 23, 42, 0.96)',
        tooltipBorder: 'rgba(96, 165, 250, 0.5)',
        tooltipText: '#f1f5f9'
      };
    }
    return {
      grid: 'rgba(15, 23, 42, 0.09)',
      text: '#1e293b',
      muted: '#475569',
      maxLine: '#1d4ed8',
      minLine: '#0369a1',
      fillTop: 'rgba(37, 99, 235, 0.22)',
      fillBottom: 'rgba(37, 99, 235, 0.02)',
      pointBorder: '#ffffff',
      rangeBand: 'rgba(14, 116, 144, 0.11)',
      tooltipBg: 'rgba(255, 255, 255, 0.97)',
      tooltipBorder: 'rgba(37, 99, 235, 0.35)',
      tooltipText: '#0f172a'
    };
  }

  function traceSmoothLine(ctx, pts) {
    if (!pts.length) return;
    ctx.moveTo(pts[0].x, pts[0].y);
    if (pts.length === 1) return;
    for (var i = 0; i < pts.length - 1; i++) {
      var p0 = pts[i > 0 ? i - 1 : i];
      var p1 = pts[i];
      var p2 = pts[i + 1];
      var p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];
      var cp1x = p1.x + (p2.x - p0.x) / 6;
      var cp1y = p1.y + (p2.y - p0.y) / 6;
      var cp2x = p2.x - (p3.x - p1.x) / 6;
      var cp2y = p2.y - (p3.y - p1.y) / 6;
      ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    }
  }

  function draw() {
    if (!boundCanvas || !lastState || !lastState.days || !lastState.days.length) return;
    var rect = boundCanvas.getBoundingClientRect();
    var w = Math.floor(rect.width);
    var h = Math.floor(rect.height);
    if (w < 60 || h < 80) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (boundCanvas.width !== Math.round(w * dpr) || boundCanvas.height !== Math.round(h * dpr)) {
      boundCanvas.width = Math.round(w * dpr);
      boundCanvas.height = Math.round(h * dpr);
    }

    var ctx = boundCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    var colors = palette(lastState.isDark);
    var Core = root.SkyCast.Core;
    var units = lastState.units;
    var days = lastState.days;

    var maxVals = days.map(function (d) { return Core.convertTemp(d.tempMax, units); });
    var minVals = days.map(function (d) { return Core.convertTemp(d.tempMin, units); });
    var allVals = maxVals.concat(minVals);
    var dataMin = Math.min.apply(null, allVals);
    var dataMax = Math.max.apply(null, allVals);
    var span = dataMax - dataMin;
    if (span < 2) {
      dataMin -= 1.5;
      dataMax += 1.5;
      span = dataMax - dataMin;
    } else {
      dataMin -= span * 0.16;
      dataMax += span * 0.22;
      span = dataMax - dataMin;
    }

    var padL = w < 380 ? 34 : 44;
    var padR = w < 380 ? 18 : 26;
    var padT = 28;
    var padB = 42;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(20, h - padT - padB);

    function yFor(val) {
      return padT + ((dataMax - val) / span) * plotH;
    }

    var maxPts = [];
    var minPts = [];
    for (var i = 0; i < days.length; i++) {
      var x = days.length === 1 ? padL + plotW / 2 : padL + (i / (days.length - 1)) * plotW;
      maxPts.push({ x: x, y: yFor(maxVals[i]), v: maxVals[i] });
      minPts.push({ x: x, y: yFor(minVals[i]), v: minVals[i] });
    }

    // Horizontal grid
    ctx.font = '600 11px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    var steps = 3;
    for (var s = 0; s <= steps; s++) {
      var gv = dataMin + (span * s) / steps;
      var gy = yFor(gv);
      ctx.strokeStyle = colors.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(w - padR, gy);
      ctx.stroke();

      ctx.fillStyle = colors.muted;
      ctx.fillText(Math.round(gv) + '°', padL - 8, gy);
    }

    // Range band between max and min
    if (maxPts.length > 1) {
      ctx.beginPath();
      traceSmoothLine(ctx, maxPts);
      ctx.lineTo(minPts[minPts.length - 1].x, minPts[minPts.length - 1].y);
      var revMin = minPts.slice().reverse();
      for (var r = 0; r < revMin.length - 1; r++) {
        var mx = (revMin[r].x + revMin[r + 1].x) / 2;
        ctx.quadraticCurveTo(revMin[r].x, revMin[r].y, mx, (revMin[r].y + revMin[r + 1].y) / 2);
      }
      ctx.lineTo(revMin[revMin.length - 1].x, revMin[revMin.length - 1].y);
      ctx.closePath();
      var grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
      grad.addColorStop(0, colors.fillTop);
      grad.addColorStop(1, colors.fillBottom);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Min dashed line
    ctx.save();
    ctx.beginPath();
    traceSmoothLine(ctx, minPts);
    ctx.strokeStyle = colors.minLine;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();

    // Max primary line
    ctx.beginPath();
    traceSmoothLine(ctx, maxPts);
    ctx.strokeStyle = colors.maxLine;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Active vertical guide
    if (activeIndex >= 0 && activeIndex < days.length) {
      ctx.save();
      ctx.strokeStyle = colors.tooltipBorder;
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(maxPts[activeIndex].x, padT - 6);
      ctx.lineTo(maxPts[activeIndex].x, padT + plotH + 4);
      ctx.stroke();
      ctx.restore();
    }

    // Points & labels
    for (var k = 0; k < days.length; k++) {
      var isActive = k === activeIndex;
      // Max point
      ctx.beginPath();
      ctx.arc(maxPts[k].x, maxPts[k].y, isActive ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = colors.maxLine;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colors.pointBorder;
      ctx.stroke();

      // Min point
      ctx.beginPath();
      ctx.arc(minPts[k].x, minPts[k].y, isActive ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.minLine;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.pointBorder;
      ctx.stroke();

      // Temp labels
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = '700 12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.text;
      ctx.fillText(maxPts[k].v + '°', maxPts[k].x, maxPts[k].y - 10);

      // Day label
      ctx.textBaseline = 'top';
      ctx.font = isActive ? '700 12px system-ui, -apple-system, sans-serif' : '600 11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = isActive ? colors.text : colors.muted;
      ctx.fillText(Core.formatWeekdayShort(days[k].date), maxPts[k].x, padT + plotH + 10);
      ctx.font = '500 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.muted;
      ctx.fillText(minPts[k].v + '°', maxPts[k].x, padT + plotH + 25);
    }

    // Hover/touch tooltip pill
    if (activeIndex >= 0 && activeIndex < days.length) {
      var d = days[activeIndex];
      var dayTitle = Core.formatWeekdayShort(d.date) + ', ' + Core.formatDayShort(d.date);
      var line = dayTitle + '  ·  ' + maxVals[activeIndex] + '° / ' + minVals[activeIndex] + '°';
      ctx.font = '600 11px system-ui, -apple-system, sans-serif';
      var tw = ctx.measureText(line).width + 20;
      var th = 24;
      var tx = Math.min(Math.max(maxPts[activeIndex].x - tw / 2, 6), w - tw - 6);
      var ty = 4;
      ctx.fillStyle = colors.tooltipBg;
      ctx.strokeStyle = colors.tooltipBorder;
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(tx, ty, tw, th, 8);
      } else {
        ctx.rect(tx, ty, tw, th);
      }
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = colors.tooltipText;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(line, tx + tw / 2, ty + th / 2);
    }

    // Store geometry for pointer hit-testing
    lastState._pts = maxPts;
  }

  function scheduleDraw() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(function () {
      rafId = 0;
      draw();
    });
  }

  function handlePointerMove(ev) {
    if (!boundCanvas || !lastState || !lastState._pts || !lastState._pts.length) return;
    var rect = boundCanvas.getBoundingClientRect();
    var px = ev.clientX - rect.left;
    var best = 0;
    var bestDist = Infinity;
    for (var i = 0; i < lastState._pts.length; i++) {
      var dist = Math.abs(lastState._pts[i].x - px);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best !== activeIndex) {
      activeIndex = best;
      scheduleDraw();
    }
  }

  function handlePointerLeave() {
    if (activeIndex !== -1) {
      activeIndex = -1;
      scheduleDraw();
    }
  }

  function bindEvents(canvas) {
    if (boundCanvas === canvas) return;
    if (boundCanvas) {
      boundCanvas.removeEventListener('pointermove', handlePointerMove);
      boundCanvas.removeEventListener('pointerleave', handlePointerLeave);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    boundCanvas = canvas;
    boundCanvas.addEventListener('pointermove', handlePointerMove);
    boundCanvas.addEventListener('pointerleave', handlePointerLeave);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(scheduleDraw);
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', scheduleDraw);
    }
  }

  function render(canvas, days, units, isDark) {
    if (!canvas || !Array.isArray(days) || !days.length) return;
    bindEvents(canvas);
    lastState = {
      days: days.slice(0, 5),
      units: units === 'imperial' ? 'imperial' : 'metric',
      isDark: Boolean(isDark),
      _pts: []
    };
    activeIndex = -1;
    scheduleDraw();
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Chart = {
    render: render,
    redraw: scheduleDraw
  };
})(window);
