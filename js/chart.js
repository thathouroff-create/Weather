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
  var isDragging = false;
  var activePointerId = null;

  function prefersReducedMotion() {
    if (root.SkyCast && root.SkyCast.Core && typeof root.SkyCast.Core.prefersReducedMotion === 'function') {
      return root.SkyCast.Core.prefersReducedMotion();
    }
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
    if (days.length > 7) {
      // Extended 16d/30d mode: subtle ensemble divider + sparse collision-free labels & pill X-axis
      var detCount = typeof lastState.detDaysCount === 'number' ? lastState.detDaysCount : 16;
      if (days.length > 16 && detCount > 0 && detCount < days.length) {
        var divX = (maxPts[detCount - 1].x + maxPts[detCount].x) / 2;
        ctx.save();
        ctx.strokeStyle = colors.grid;
        ctx.lineWidth = 1.2;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(divX, padT + 4);
        ctx.lineTo(divX, padT + plotH);
        ctx.stroke();
        ctx.font = '600 9.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillStyle = colors.muted;
        if (divX + 54 < w - padR) {
          ctx.fillText('ансамбль', divX + 5, padT + 2);
        }
        ctx.restore();
      }

      var extStride = days.length >= 24 ? 5 : 3;
      var warmIdx = 0;
      var coldIdx = 0;
      for (var ek = 0; ek < days.length; ek++) {
        if (maxPts[ek].v !== null && (maxPts[warmIdx].v === null || maxPts[ek].v > maxPts[warmIdx].v)) warmIdx = ek;
        if (minPts[ek].v !== null && (minPts[coldIdx].v === null || minPts[ek].v < minPts[coldIdx].v)) coldIdx = ek;

        var isSelExt = ek === selectedIndex;
        if (isSelExt) {
          ctx.beginPath();
          ctx.arc(maxPts[ek].x, maxPts[ek].y, 11, 0, Math.PI * 2);
          ctx.fillStyle = colors.halo;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(minPts[ek].x, minPts[ek].y, 8.5, 0, Math.PI * 2);
          ctx.fillStyle = colors.halo;
          ctx.fill();
        }

        if (isSelExt || ek === 0 || ek === days.length - 1 || ek % extStride === 0 || ek === warmIdx || ek === coldIdx) {
          ctx.beginPath();
          ctx.arc(maxPts[ek].x, maxPts[ek].y, isSelExt ? 6 : 3.4, 0, Math.PI * 2);
          ctx.fillStyle = colors.maxLine;
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = colors.pointBorder;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(minPts[ek].x, minPts[ek].y, isSelExt ? 4.8 : 2.8, 0, Math.PI * 2);
          ctx.fillStyle = colors.minLine;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = colors.pointBorder;
          ctx.stroke();
        }
      }

      // Collision-free max temp labels (selected + warmest) & selected min temp
      var placedExtTemps = [];
      var extTempCands = [selectedIndex];
      if (warmIdx !== selectedIndex) extTempCands.push(warmIdx);
      for (var eti = 0; eti < extTempCands.length; eti++) {
        var idxT = extTempCands[eti];
        var isSelT = idxT === selectedIndex;
        var lblT = maxPts[idxT].v === null ? '—°' : maxPts[idxT].v + '°';
        ctx.font = isSelT ? '800 13px system-ui, -apple-system, sans-serif' : '700 11px system-ui, -apple-system, sans-serif';
        var twExt = ctx.measureText(lblT).width;
        var tcxExt = clampedLabelX(maxPts[idxT].x, twExt / 2, padL - 4, w - padR + 4);
        var boxExt = { left: tcxExt - twExt / 2, right: tcxExt + twExt / 2 };
        var collExt = false;
        for (var pe = 0; pe < placedExtTemps.length; pe++) {
          if (boxesOverlap(boxExt, placedExtTemps[pe], 8)) { collExt = true; break; }
        }
        if (!collExt || isSelT) {
          placedExtTemps.push(boxExt);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'bottom';
          ctx.fillStyle = isSelT ? colors.text : colors.muted;
          ctx.fillText(lblT, tcxExt, maxPts[idxT].y - (isSelT ? 10 : 7));
        }
      }

      // Selected min temp label below min curve if room
      var selMinTxt = minPts[selectedIndex].v === null ? '' : (minPts[selectedIndex].v + '°');
      if (selMinTxt && minPts[selectedIndex].y + 18 < padT + plotH) {
        ctx.font = '700 11px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.fillStyle = colors.minLine;
        var smW = ctx.measureText(selMinTxt).width;
        var smX = clampedLabelX(minPts[selectedIndex].x, smW / 2, padL - 4, w - padR + 4);
        ctx.fillText(selMinTxt, smX, minPts[selectedIndex].y + 8);
      }

      var extAxisItems = days.map(function (dItem) {
        return { label: Core.formatDayShort(dItem.date) };
      });
      var extAxisLayout = computeAxisLabelLayout(extAxisItems, maxPts, selectedIndex, {
        minX: padL - 6,
        maxX: w - padR + 4,
        stride: w < 420 ? 6 : 5,
        minGap: 10,
        measureFn: function (lbl, isBold) {
          ctx.font = isBold ? '800 11px system-ui, -apple-system, sans-serif' : '600 10.5px system-ui, -apple-system, sans-serif';
          return ctx.measureText(lbl).width;
        }
      });

      var extBaseY = padT + plotH;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.muted;
      for (var eai = 0; eai < extAxisLayout.ticks.length; eai++) {
        var etk = extAxisLayout.ticks[eai];
        ctx.fillText(etk.label, etk.x, extBaseY + 10);
      }

      if (extAxisLayout.selected) {
        var esb = extAxisLayout.selected;
        var epW = esb.width + 10;
        var epH = 16;
        ctx.fillStyle = lastState.isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(2, 132, 199, 0.14)';
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(esb.x - epW / 2, extBaseY + 7.5, epW, epH, 999);
        } else {
          ctx.rect(esb.x - epW / 2, extBaseY + 7.5, epW, epH);
        }
        ctx.fill();
        ctx.font = '800 11px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = colors.text;
        ctx.fillText(esb.label, esb.x, extBaseY + 10);
      }
    } else {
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
    }

    lastState._pts = maxPts;
    return stillAnimating;
  }

  function boxesOverlap(a, b, gap) {
    var g = typeof gap === 'number' ? gap : 0;
    return !(a.right + g <= b.left || b.right + g <= a.left);
  }

  function clampedLabelX(x, halfW, minX, maxX) {
    var lo = minX + halfW;
    var hi = maxX - halfW;
    if (lo > hi) return (minX + maxX) / 2;
    return Math.max(lo, Math.min(hi, x));
  }

  function computeAxisLabelLayout(items, pts, selIdx, opts) {
    var options = opts || {};
    var minX = typeof options.minX === 'number' ? options.minX : 0;
    var maxX = typeof options.maxX === 'number' ? options.maxX : 360;
    var stride = typeof options.stride === 'number' && options.stride >= 1 ? options.stride : 4;
    var minGap = typeof options.minGap === 'number' ? options.minGap : 10;
    var measureFn = typeof options.measureFn === 'function'
      ? options.measureFn
      : function (lbl) { return String(lbl || '').length * 6.5; };

    if (!Array.isArray(items) || !items.length || !Array.isArray(pts) || pts.length !== items.length) {
      return { selected: null, ticks: [] };
    }

    var safeSel = Math.max(0, Math.min(items.length - 1, Number(selIdx) || 0));
    var placed = [];

    function makeBox(idx, padX) {
      var lbl = String(items[idx].label || '');
      var w = measureFn(lbl, idx === safeSel);
      var half = w / 2 + (padX || 0);
      var cx = clampedLabelX(pts[idx].x, half, minX, maxX);
      return {
        index: idx,
        label: lbl,
        x: cx,
        left: cx - half,
        right: cx + half,
        width: w
      };
    }

    var selectedBox = makeBox(safeSel, 5);
    placed.push(selectedBox);

    var candidates = [];
    for (var i = 0; i < items.length; i++) {
      if (i === safeSel) continue;
      if (i === 0 || i % stride === 0 || i === items.length - 1) {
        candidates.push(i);
      }
    }

    var ticks = [];
    for (var ci = 0; ci < candidates.length; ci++) {
      var cIdx = candidates[ci];
      var box = makeBox(cIdx, 0);
      var collides = false;
      for (var pi = 0; pi < placed.length; pi++) {
        if (boxesOverlap(box, placed[pi], minGap)) {
          collides = true;
          break;
        }
      }
      if (!collides) {
        placed.push(box);
        ticks.push(box);
      }
    }

    return { selected: selectedBox, ticks: ticks };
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

    // Precipitation probability & mm bars at bottom of plot area (skip <25% trace noise)
    var barMaxH = plotH * 0.36;
    var barW = Math.max(5, Math.min(14, pointSpanW / Math.max(1, items.length) * 0.56));
    var baseY = padT + plotH;
    var peakBarIdx = -1;
    var peakRatio = -1;
    var barCapColor = lastState.isDark ? 'rgba(56, 189, 248, 0.80)' : 'rgba(2, 132, 199, 0.75)';
    for (var bi = 0; bi < pts.length; bi++) {
      var pObj = pts[bi];
      if (pObj.prob < 25 && pObj.mm < 0.2) continue;
      var ratio = Math.max(pObj.prob / 100, Math.min(1, pObj.mm / 4));
      var bh = Math.max(6, barMaxH * ratio);
      var bx = pObj.x - barW / 2;
      var by = baseY - bh;
      ctx.fillStyle = bi === selectedIndex
        ? (lastState.isDark ? 'rgba(56, 189, 248, 0.54)' : 'rgba(2, 132, 199, 0.44)')
        : (lastState.isDark ? 'rgba(56, 189, 248, 0.28)' : 'rgba(2, 132, 199, 0.22)');
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(bx, by, barW, bh, [3, 3, 0, 0]);
      } else {
        ctx.rect(bx, by, barW, bh);
      }
      ctx.fill();

      ctx.fillStyle = barCapColor;
      ctx.fillRect(bx, by, barW, 1.5);

      if (ratio > peakRatio) {
        peakRatio = ratio;
        peakBarIdx = bi;
      }
    }

    // Highlight selected bar's peak label if it also has >= 25% / >= 0.2mm, else use max peak
    var labelBarIdx = (pts[selectedIndex] && (pts[selectedIndex].prob >= 25 || pts[selectedIndex].mm >= 0.2))
      ? selectedIndex
      : peakBarIdx;
    if (labelBarIdx >= 0) {
      var lbObj = pts[labelBarIdx];
      var lbRatio = Math.max(lbObj.prob / 100, Math.min(1, lbObj.mm / 4));
      var lbHeight = Math.max(6, barMaxH * lbRatio);
      var barTopY = baseY - lbHeight;
      if (barTopY - 14 > lbObj.y + 10) {
        var barTxt = lbObj.prob >= 25 ? (Math.round(lbObj.prob) + '%') : (lbObj.mm.toFixed(1) + ' мм');
        ctx.save();
        ctx.font = '700 9.5px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = lastState.isDark ? '#7dd3fc' : '#0369a1';
        var lbCx = clampedLabelX(lbObj.x, ctx.measureText(barTxt).width / 2, padL, w - padR);
        ctx.fillText(barTxt, lbCx, barTopY - 3);
        ctx.restore();
      }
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

    // Points & collision-free temperature labels
    var stride = w < 420 ? 4 : 3;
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
    }

    // Reserve selected temp label first, then maxIdx / minIdx only if >=8px horizontal separation
    var placedTemps = [];
    var tempCandidates = [selectedIndex];
    if (maxIdx !== selectedIndex) tempCandidates.push(maxIdx);
    if (minIdx !== selectedIndex && minIdx !== maxIdx) tempCandidates.push(minIdx);
    for (var ti = 0; ti < tempCandidates.length; ti++) {
      var tIdx = tempCandidates[ti];
      var isSelTemp = tIdx === selectedIndex;
      var tStr = pts[tIdx].v === null ? '—°' : pts[tIdx].v + '°';
      ctx.font = isSelTemp ? '800 13px system-ui, -apple-system, sans-serif' : '700 11px system-ui, -apple-system, sans-serif';
      var tw = ctx.measureText(tStr).width;
      var tcx = clampedLabelX(pts[tIdx].x, tw / 2, padL - 4, w - padR + 4);
      var tBox = { left: tcx - tw / 2, right: tcx + tw / 2 };
      var tCollide = false;
      for (var pti = 0; pti < placedTemps.length; pti++) {
        if (boxesOverlap(tBox, placedTemps[pti], 8)) {
          tCollide = true;
          break;
        }
      }
      if (!tCollide || isSelTemp) {
        placedTemps.push(tBox);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillStyle = isSelTemp ? colors.text : colors.muted;
        ctx.fillText(tStr, tcx, pts[tIdx].y - (isSelTemp ? 10 : 7));
      }
    }

    // Collision-free X-axis time labels with selected highlight pill
    var axisLayout = computeAxisLabelLayout(items, pts, selectedIndex, {
      minX: padL - 6,
      maxX: w - padR + 4,
      stride: stride,
      minGap: 10,
      measureFn: function (lbl, isBold) {
        ctx.font = isBold ? '800 11px system-ui, -apple-system, sans-serif' : '600 10.5px system-ui, -apple-system, sans-serif';
        return ctx.measureText(lbl).width;
      }
    });

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.font = '600 10.5px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = colors.muted;
    for (var ai = 0; ai < axisLayout.ticks.length; ai++) {
      var tk = axisLayout.ticks[ai];
      ctx.fillText(tk.label, tk.x, baseY + 10);
    }

    if (axisLayout.selected) {
      var sb = axisLayout.selected;
      var pillW = sb.width + 10;
      var pillH = 16;
      var pillX = sb.x - pillW / 2;
      var pillY = baseY + 7.5;
      ctx.fillStyle = lastState.isDark ? 'rgba(56, 189, 248, 0.18)' : 'rgba(2, 132, 199, 0.14)';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') {
        ctx.roundRect(pillX, pillY, pillW, pillH, 999);
      } else {
        ctx.rect(pillX, pillY, pillW, pillH);
      }
      ctx.fill();

      ctx.font = '800 11px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = colors.text;
      ctx.fillText(sb.label, sb.x, baseY + 10);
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

  function handlePointerDown(ev) {
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;
    isDragging = true;
    activePointerId = ev.pointerId;
    if (ev.pointerType === 'mouse' && boundCanvas && typeof boundCanvas.setPointerCapture === 'function') {
      try {
        boundCanvas.setPointerCapture(ev.pointerId);
      } catch (e) {
        // ignore pointer capture failure
      }
    }
    var best = findNearestIndex(ev.clientX);
    if (best !== -1) {
      commitSelection(best);
    }
  }

  function handlePointerMove(ev) {
    if (!isDragging || ev.pointerId !== activePointerId) return;
    var best = findNearestIndex(ev.clientX);
    if (best !== -1) {
      commitSelection(best);
    }
  }

  function handlePointerEnd(ev) {
    if (!isDragging) return;
    if (ev.type !== 'lostpointercapture' && ev.pointerId !== activePointerId) return;
    isDragging = false;
    activePointerId = null;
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
      boundCanvas.removeEventListener('pointerdown', handlePointerDown);
      boundCanvas.removeEventListener('pointermove', handlePointerMove);
      boundCanvas.removeEventListener('pointerup', handlePointerEnd);
      boundCanvas.removeEventListener('pointercancel', handlePointerEnd);
      boundCanvas.removeEventListener('lostpointercapture', handlePointerEnd);
      boundCanvas.removeEventListener('keydown', handleKeyDown);
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
      resizeObserver = null;
    }
    isDragging = false;
    activePointerId = null;
    boundCanvas = canvas;
    boundCanvas.addEventListener('click', handleClick);
    boundCanvas.addEventListener('pointerdown', handlePointerDown);
    boundCanvas.addEventListener('pointermove', handlePointerMove);
    boundCanvas.addEventListener('pointerup', handlePointerEnd);
    boundCanvas.addEventListener('pointercancel', handlePointerEnd);
    boundCanvas.addEventListener('lostpointercapture', handlePointerEnd);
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
      window.removeEventListener('resize', scheduleDraw);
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
    var maxDays = typeof options.maxDays === 'number'
      ? options.maxDays
      : (days.length > 6 ? Math.min(30, days.length) : (root.SkyCast.Core.FORECAST_DAYS || 6));
    lastState = {
      mode: 'daily',
      days: days.slice(0, maxDays),
      detDaysCount: typeof options.detDaysCount === 'number' ? options.detDaysCount : 16,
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
    redraw: scheduleDraw,
    computeAxisLabelLayout: computeAxisLabelLayout
  };
})(window);
