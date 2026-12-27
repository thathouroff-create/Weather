(function (root) {
  'use strict';

  var lastState = null;
  var selectedIndex = 0;
  var animX = null;
  var animFromX = 0;
  var animTargetX = 0;
  var animStartTime = 0;
  var ANIM_DURATION_MS = 180;
  var onSelectCallback = null;
  var boundCanvas = null;
  var resizeObserver = null;
  var rafId = 0;
  var lastWidth = 0;
  var lastHeight = 0;

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function palette(isDark) {
    if (isDark) {
      return {
        grid: 'rgba(148, 163, 184, 0.14)',
        text: '#f1f5f9',
        muted: '#94a3b8',
        maxLine: '#60a5fa',
        minLine: '#38bdf8',
        fillTop: 'rgba(59, 130, 246, 0.34)',
        fillBottom: 'rgba(56, 189, 248, 0.04)',
        pointBorder: '#0f172a',
        guide: 'rgba(56, 189, 248, 0.65)',
        halo: 'rgba(56, 189, 248, 0.24)'
      };
    }
    return {
      grid: 'rgba(15, 23, 42, 0.09)',
      text: '#0f172a',
      muted: '#475569',
      maxLine: '#1d4ed8',
      minLine: '#0284c7',
      fillTop: 'rgba(37, 99, 235, 0.24)',
      fillBottom: 'rgba(2, 132, 199, 0.03)',
      pointBorder: '#ffffff',
      guide: 'rgba(29, 78, 216, 0.55)',
      halo: 'rgba(29, 78, 216, 0.18)'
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

  function draw(nowTs) {
    var hasData = lastState && (lastState.mode === 'hourly'
      ? (Array.isArray(lastState.hourly) && lastState.hourly.length)
      : (Array.isArray(lastState.days) && lastState.days.length));
    if (!boundCanvas || !hasData) return false;
    var rect = boundCanvas.getBoundingClientRect();
    var w = Math.floor(rect.width);
    var h = Math.floor(rect.height);
    if (w < 60 || h < 80) return false;
    lastWidth = w;
    lastHeight = h;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (boundCanvas.width !== Math.round(w * dpr) || boundCanvas.height !== Math.round(h * dpr)) {
      boundCanvas.width = Math.round(w * dpr);
      boundCanvas.height = Math.round(h * dpr);
    }

    var ctx = boundCanvas.getContext('2d');
    if (!ctx) return false;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (lastState.mode === 'hourly') {
      return drawHourly(ctx, w, h, nowTs);
    }

    var colors = palette(lastState.isDark);
    var Core = root.SkyCast.Core;
    var days = lastState.days;

    if (selectedIndex >= days.length) selectedIndex = days.length - 1;
    if (selectedIndex < 0) selectedIndex = 0;

    var validVals = [];
    for (var vi = 0; vi < days.length; vi++) {
      if (typeof days[vi].tempMax === 'number' && Number.isFinite(days[vi].tempMax)) validVals.push(days[vi].tempMax);
      if (typeof days[vi].tempMin === 'number' && Number.isFinite(days[vi].tempMin)) validVals.push(days[vi].tempMin);
    }
    if (!validVals.length) return false;

    var dataMin = Math.min.apply(null, validVals);
    var dataMax = Math.max.apply(null, validVals);
    var midVal = (dataMin + dataMax) / 2;
    var span = dataMax - dataMin;
    if (span < 2) {
      dataMin -= 1.5;
      dataMax += 1.5;
      span = dataMax - dataMin;
    } else {
      dataMin -= span * 0.16;
      dataMax += span * 0.24;
      span = dataMax - dataMin;
    }

    var padL = w < 380 ? 34 : 44;
    var padR = w < 380 ? 16 : 24;
    var padT = 26;
    var padB = 44;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(20, h - padT - padB);
    var innerPadX = w < 420 ? 14 : 22;
    var pointSpanW = Math.max(10, plotW - innerPadX * 2);

    function yFor(val) {
      return padT + ((dataMax - val) / span) * plotH;
    }

    var maxPts = [];
    var minPts = [];
    for (var i = 0; i < days.length; i++) {
      var x = days.length === 1 ? padL + plotW / 2 : padL + innerPadX + (i / (days.length - 1)) * pointSpanW;
      var rawMax = (typeof days[i].tempMax === 'number' && Number.isFinite(days[i].tempMax)) ? days[i].tempMax : null;
      var rawMin = (typeof days[i].tempMin === 'number' && Number.isFinite(days[i].tempMin)) ? days[i].tempMin : null;
      var plotMax = rawMax !== null ? rawMax : (rawMin !== null ? rawMin : midVal);
      var plotMin = rawMin !== null ? rawMin : plotMax;
      maxPts.push({ x: x, y: yFor(plotMax), v: Core.convertTemp(rawMax) });
      minPts.push({ x: x, y: yFor(plotMin), v: Core.convertTemp(rawMin) });
    }

    // Smoothly glide guide line X toward selected day
    var targetX = maxPts[selectedIndex].x;
    var stillAnimating = false;
    if (animX === null || prefersReducedMotion()) {
      animX = targetX;
      animTargetX = targetX;
      animStartTime = 0;
    } else if (animStartTime > 0) {
      var elapsed = (nowTs || performance.now()) - animStartTime;
      var t = Math.min(1, Math.max(0, elapsed / ANIM_DURATION_MS));
      var eased = 1 - Math.pow(1 - t, 3);
      animX = animFromX + (targetX - animFromX) * eased;
      if (t < 1) {
        stillAnimating = true;
      } else {
        animX = targetX;
        animStartTime = 0;
      }
    } else {
      animX = targetX;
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
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([5, 4]);
    ctx.stroke();
    ctx.restore();

    // Max solid line
    ctx.beginPath();
    traceSmoothLine(ctx, maxPts);
    ctx.strokeStyle = colors.maxLine;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Clean vertical guide line from selected point down to day axis (never crosses temp label)
    var guideTopY = maxPts[selectedIndex].y + 8;
    ctx.save();
    ctx.strokeStyle = colors.guide;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(animX, guideTopY);
    ctx.lineTo(animX, padT + plotH + 4);
    ctx.stroke();
    ctx.restore();

    // Points & labels
    for (var k = 0; k < days.length; k++) {
      var isSelected = k === selectedIndex;

      if (isSelected) {
        ctx.beginPath();
        ctx.arc(maxPts[k].x, maxPts[k].y, 12, 0, Math.PI * 2);
        ctx.fillStyle = colors.halo;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(minPts[k].x, minPts[k].y, 9, 0, Math.PI * 2);
        ctx.fillStyle = colors.halo;
        ctx.fill();
      }

      // Max point
      ctx.beginPath();
      ctx.arc(maxPts[k].x, maxPts[k].y, isSelected ? 6.5 : 4.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.maxLine;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = colors.pointBorder;
      ctx.stroke();

      // Min point
      ctx.beginPath();
      ctx.arc(minPts[k].x, minPts[k].y, isSelected ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fillStyle = colors.minLine;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = colors.pointBorder;
      ctx.stroke();

      // Max temp label above point
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.font = isSelected ? '800 13px system-ui, -apple-system, sans-serif' : '700 12px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.text;
      ctx.fillText(maxPts[k].v === null ? '—°' : maxPts[k].v + '°', maxPts[k].x, maxPts[k].y - (isSelected ? 11 : 9));

      // Weekday & min temp below axis
      ctx.textBaseline = 'top';
      ctx.font = isSelected ? '800 12px system-ui, -apple-system, sans-serif' : '600 11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = isSelected ? colors.text : colors.muted;
      ctx.fillText(Core.formatWeekdayShort(days[k].date), maxPts[k].x, padT + plotH + 10);
      ctx.font = isSelected ? '700 11px system-ui, -apple-system, sans-serif' : '500 10px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = isSelected ? colors.minLine : colors.muted;
      ctx.fillText(minPts[k].v === null ? '—°' : minPts[k].v + '°', maxPts[k].x, padT + plotH + 25);
    }

    lastState._pts = maxPts;
    return stillAnimating;
  }

  function drawHourly(ctx, w, h, nowTs) {
    var items = lastState.hourly || [];
    if (!items.length) return false;
    var colors = palette(lastState.isDark);
    var Core = root.SkyCast.Core;

    if (selectedIndex >= items.length) selectedIndex = items.length - 1;
    if (selectedIndex < 0) selectedIndex = 0;

    var validVals = [];
    for (var vi = 0; vi < items.length; vi++) {
      if (typeof items[vi].temp === 'number' && Number.isFinite(items[vi].temp)) {
        validVals.push(items[vi].temp);
      }
    }
    if (!validVals.length) return false;

    var dataMin = Math.min.apply(null, validVals);
    var dataMax = Math.max.apply(null, validVals);
    var midVal = (dataMin + dataMax) / 2;
    var span = dataMax - dataMin;
    if (span < 2) {
      dataMin -= 1.5;
      dataMax += 1.5;
      span = dataMax - dataMin;
    } else {
      dataMin -= span * 0.22;
      dataMax += span * 0.24;
      span = dataMax - dataMin;
    }

    var padL = w < 380 ? 34 : 44;
    var padR = w < 380 ? 16 : 24;
    var padT = 26;
    var padB = 42;
    var plotW = Math.max(10, w - padL - padR);
    var plotH = Math.max(20, h - padT - padB);
    var innerPadX = w < 420 ? 12 : 18;
    var pointSpanW = Math.max(10, plotW - innerPadX * 2);

    function yFor(val) {
      return padT + ((dataMax - val) / span) * plotH;
    }

    var pts = [];
    var minIdx = 0;
    var maxIdx = 0;
    for (var i = 0; i < items.length; i++) {
      var x = items.length === 1 ? padL + plotW / 2 : padL + innerPadX + (i / (items.length - 1)) * pointSpanW;
      var rawT = (typeof items[i].temp === 'number' && Number.isFinite(items[i].temp)) ? items[i].temp : null;
      var plotT = rawT !== null ? rawT : midVal;
      if (rawT !== null) {
        if (typeof items[minIdx].temp !== 'number' || rawT < items[minIdx].temp) minIdx = i;
        if (typeof items[maxIdx].temp !== 'number' || rawT > items[maxIdx].temp) maxIdx = i;
      }
      pts.push({
        x: x,
        y: yFor(plotT),
        v: Core.convertTemp(rawT),
        prob: typeof items[i].precipProb === 'number' ? items[i].precipProb : 0,
        mm: typeof items[i].precipMm === 'number' ? items[i].precipMm : 0
      });
    }

    var targetX = pts[selectedIndex].x;
    var stillAnimating = false;
    if (animX === null || prefersReducedMotion()) {
      animX = targetX;
      animTargetX = targetX;
      animStartTime = 0;
    } else if (animStartTime > 0) {
      var elapsed = (nowTs || performance.now()) - animStartTime;
      var t = Math.min(1, Math.max(0, elapsed / ANIM_DURATION_MS));
      var eased = 1 - Math.pow(1 - t, 3);
      animX = animFromX + (targetX - animFromX) * eased;
      if (t < 1) {
        stillAnimating = true;
      } else {
        animX = targetX;
        animStartTime = 0;
      }
    } else {
      animX = targetX;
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

    // Precipitation probability & mm bars at bottom of plot area
    var barMaxH = plotH * 0.36;
    var barW = Math.max(5, Math.min(14, pointSpanW / Math.max(1, items.length) * 0.56));
    var baseY = padT + plotH;
    for (var bi = 0; bi < pts.length; bi++) {
      var pObj = pts[bi];
      if (pObj.prob < 15 && pObj.mm < 0.1) continue;
      var ratio = Math.max(pObj.prob / 100, Math.min(1, pObj.mm / 4));
      var bh = Math.max(4, barMaxH * ratio);
      var bx = pObj.x - barW / 2;
      var by = baseY - bh;
      ctx.fillStyle = bi === selectedIndex
        ? (lastState.isDark ? 'rgba(56, 189, 248, 0.52)' : 'rgba(2, 132, 199, 0.42)')
        : (lastState.isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.20)');
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, barW, bh, [3, 3, 0, 0]);
      } else {
        ctx.rect(bx, by, barW, bh);
      }
      ctx.fill();
    }

    // Smooth temperature area fill
    if (pts.length > 1) {
      ctx.beginPath();
      traceSmoothLine(ctx, pts);
      ctx.lineTo(pts[pts.length - 1].x, baseY);
      ctx.lineTo(pts[0].x, baseY);
      ctx.closePath();
      var grad = ctx.createLinearGradient(0, padT, 0, baseY);
      grad.addColorStop(0, colors.fillTop);
      grad.addColorStop(1, colors.fillBottom);
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // Temperature curve
    ctx.beginPath();
    traceSmoothLine(ctx, pts);
    ctx.strokeStyle = colors.maxLine;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Vertical glide guide line
    ctx.save();
    ctx.strokeStyle = colors.guide;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(animX, pts[selectedIndex].y + 8);
    ctx.lineTo(animX, baseY + 4);
    ctx.stroke();
    ctx.restore();

    // Points & adaptive labels
    var stride = w < 380 ? 4 : 3;
    for (var k = 0; k < items.length; k++) {
      var isSel = k === selectedIndex;
      if (isSel) {
        ctx.beginPath();
        ctx.arc(pts[k].x, pts[k].y, 11, 0, Math.PI * 2);
        ctx.fillStyle = colors.halo;
        ctx.fill();
      }

      if (isSel || k % stride === 0 || k === items.length - 1) {
        ctx.beginPath();
        ctx.arc(pts[k].x, pts[k].y, isSel ? 6 : 3.5, 0, Math.PI * 2);
        ctx.fillStyle = colors.maxLine;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = colors.pointBorder;
        ctx.stroke();
      }

      var showTempLabel = isSel || (k === maxIdx && Math.abs(k - selectedIndex) >= 2) || (k === minIdx && Math.abs(k - selectedIndex) >= 2 && minIdx !== maxIdx);
      if (showTempLabel) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.font = isSel ? '800 13px system-ui, -apple-system, sans-serif' : '700 11px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = isSel ? colors.text : colors.muted;
        ctx.fillText(pts[k].v === null ? '—°' : pts[k].v + '°', pts[k].x, pts[k].y - (isSel ? 10 : 7));
      }

      var showTimeLabel = isSel || (k % stride === 0 && Math.abs(k - selectedIndex) >= 2) || (k === items.length - 1 && Math.abs(k - selectedIndex) >= 2);
      if (showTimeLabel) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = isSel ? '800 11.5px system-ui, -apple-system, sans-serif' : '600 10.5px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = isSel ? colors.text : colors.muted;
        ctx.fillText(items[k].label, pts[k].x, baseY + 10);
      }
    }

    lastState._pts = pts;
    return stillAnimating;
  }

  function frameStep(ts) {
    rafId = 0;
    var more = draw(ts);
    if (more) {
      rafId = requestAnimationFrame(frameStep);
    }
  }

  function scheduleDraw() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(frameStep);
  }

  function startGlideTo(newIndex) {
    if (lastState && lastState._pts && lastState._pts[newIndex]) {
      animFromX = animX !== null ? animX : lastState._pts[newIndex].x;
      animTargetX = lastState._pts[newIndex].x;
      animStartTime = prefersReducedMotion() ? 0 : performance.now();
    } else {
      animX = null;
      animStartTime = 0;
    }
    scheduleDraw();
  }

  function findNearestIndex(clientX) {
    if (!boundCanvas || !lastState || !lastState._pts || !lastState._pts.length) return -1;
    var rect = boundCanvas.getBoundingClientRect();
    var px = clientX - rect.left;
    var best = 0;
    var bestDist = Infinity;
    for (var i = 0; i < lastState._pts.length; i++) {
      var dist = Math.abs(lastState._pts[i].x - px);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  function commitSelection(idx) {
    var list = lastState ? (lastState.mode === 'hourly' ? lastState.hourly : lastState.days) : null;
    if (!list || !list.length) return;
    var clamped = Math.max(0, Math.min(list.length - 1, idx));
    if (clamped === selectedIndex) return;
    selectedIndex = clamped;
    startGlideTo(clamped);
    if (typeof onSelectCallback === 'function') {
      onSelectCallback(clamped);
    }
  }

  function handleClick(ev) {
    var best = findNearestIndex(ev.clientX);
    if (best !== -1) {
      commitSelection(best);
    }
  }

  function handleKeyDown(ev) {
    var list = lastState ? (lastState.mode === 'hourly' ? lastState.hourly : lastState.days) : null;
    if (!list || !list.length) return;
    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      commitSelection(selectedIndex + 1);
    } else if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      commitSelection(selectedIndex - 1);
    } else if (ev.key === 'Home') {
      ev.preventDefault();
      commitSelection(0);
    } else if (ev.key === 'End') {
      ev.preventDefault();
      commitSelection(list.length - 1);
    }
  }

  function bindEvents(canvas) {
    if (boundCanvas === canvas) return;
    if (boundCanvas) {
      boundCanvas.removeEventListener('click', handleClick);
      boundCanvas.removeEventListener('keydown', handleKeyDown);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    boundCanvas = canvas;
    boundCanvas.addEventListener('click', handleClick);
    boundCanvas.addEventListener('keydown', handleKeyDown);
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(function () {
        if (!boundCanvas) return;
        var r = boundCanvas.getBoundingClientRect();
        var w = Math.floor(r.width);
        var h = Math.floor(r.height);
        if (w === lastWidth && h === lastHeight) return;
        lastWidth = w;
        lastHeight = h;
        animX = null;
        animStartTime = 0;
        scheduleDraw();
      });
      resizeObserver.observe(canvas);
    } else {
      window.addEventListener('resize', scheduleDraw);
    }
  }

  function setSelected(index) {
    var list = lastState ? (lastState.mode === 'hourly' ? lastState.hourly : lastState.days) : null;
    if (!list || !list.length) return;
    var clamped = Math.max(0, Math.min(list.length - 1, Number(index) || 0));
    if (clamped !== selectedIndex) {
      selectedIndex = clamped;
      startGlideTo(clamped);
    }
  }

  function render(canvas, days, isDark, opts) {
    if (!canvas || !Array.isArray(days) || !days.length) return;
    bindEvents(canvas);
    var options = opts || {};
    if (typeof options.onSelect === 'function') {
      onSelectCallback = options.onSelect;
    }
    if (typeof options.selectedIndex === 'number') {
      selectedIndex = Math.max(0, Math.min(days.length - 1, options.selectedIndex));
    } else if (selectedIndex >= days.length) {
      selectedIndex = 0;
    }
    animX = null;
    animStartTime = 0;
    var maxDays = root.SkyCast.Core.FORECAST_DAYS || 6;
    lastState = {
      mode: 'daily',
      days: days.slice(0, maxDays),
      hourly: [],
      isDark: Boolean(isDark),
      _pts: []
    };
    scheduleDraw();
  }

  function renderHourly(canvas, hourly24, isDark, opts) {
    if (!canvas || !Array.isArray(hourly24) || !hourly24.length) return;
    bindEvents(canvas);
    var options = opts || {};
    if (typeof options.onSelect === 'function') {
      onSelectCallback = options.onSelect;
    }
    var slice = hourly24.slice(0, 24);
    if (typeof options.selectedIndex === 'number') {
      selectedIndex = Math.max(0, Math.min(slice.length - 1, options.selectedIndex));
    } else if (selectedIndex >= slice.length) {
      selectedIndex = 0;
    }
    animX = null;
    animStartTime = 0;
    lastState = {
      mode: 'hourly',
      days: [],
      hourly: slice,
      isDark: Boolean(isDark),
      _pts: []
    };
    scheduleDraw();
  }

  root.SkyCast = root.SkyCast || {};
  root.SkyCast.Chart = {
    render: render,
    renderHourly: renderHourly,
    setSelected: setSelected,
    redraw: scheduleDraw
  };
})(window);
