/* Cover maker: draws post and story covers in a canvas. No libraries, no remote assets.
   Everything runs on this device. A photo she adds is read here and never sent anywhere.
   Text is only what she typed (title, optional subtitle, optional handle) plus the type label,
   and a badge or format chip only when she picks one. */
(function () {
  'use strict';
  var SIZES = {
    post: { w: 1080, h: 1350, top: 110, bottom: 1240, side: 64, maxTitle: 170, phoneW: 460, phoneTop: 676, k: 1, badgeR: 104 },
    story: { w: 1080, h: 1920, top: 260, bottom: 1660, side: 64, maxTitle: 180, phoneW: 600, phoneTop: 940, k: 1.3, badgeR: 116 }
  };
  var MAX_TITLE_LINES = 3;
  var CHIP_H = 64, CHIP_PX = 30, CHIP_FONT = 30;
  var BADGE_OPTIONS = ['By a mum of two under two'];
  var CHIP_OPTIONS = ['Tick it off on your phone', 'Instant download', 'Print as many times'];

  function wrap(text, size, maxW, measure) {
    var words = String(text).split(/\s+/).filter(Boolean), lines = [], line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (!line || measure(t, size) <= maxW) line = t; else { lines.push(line); line = w; }
    });
    if (line) lines.push(line);
    return lines;
  }
  function breakLong(lines, size, maxW, measure) {
    var out = [];
    lines.forEach(function (l) {
      if (measure(l, size) <= maxW) { out.push(l); return; }
      var cur = '';
      for (var i = 0; i < l.length; i++) {
        if (cur && measure(cur + l[i], size) > maxW) { out.push(cur); cur = ''; }
        cur += l[i];
      }
      if (cur) out.push(cur);
    });
    return out;
  }
  function uniform(lines, size, lh, truncated) {
    return {
      lines: lines, size: size, height: lines.length * size * lh, truncated: truncated,
      sizes: lines.map(function () { return size; }),
      ys: lines.map(function (_, i) { return size * lh * (i + 0.85); })
    };
  }
  /* Pure: fit text into maxW x maxH. Returns {lines, size, sizes, ys, height, truncated}. */
  function layout(o) {
    var text = String(o.text || '').trim();
    if (!text) return { lines: [], size: 0, sizes: [], ys: [], height: 0, truncated: false };
    var lh = o.lineHeight || 1.08, ml = o.maxLines || MAX_TITLE_LINES, m = o.measure, size, lines;
    for (size = o.maxSize; size >= o.minSize; size -= 2) {
      lines = wrap(text, size, o.maxW, m);
      var fits = lines.length <= ml && lines.length * size * lh <= o.maxH &&
        lines.every(function (l) { return m(l, size) <= o.maxW; });
      if (fits) {
        var words = function (l) { return l.split(' ').length; };
        if (lines.length > 1 && words(lines[lines.length - 1]) < 2) {
          for (var w = o.maxW * 0.95; w >= o.maxW * 0.6; w -= o.maxW * 0.03) {
            var alt = wrap(text, size, w, m);
            if (alt.length === lines.length && words(alt[alt.length - 1]) >= 2 && alt.every(function (l) { return m(l, size) <= o.maxW; })) { lines = alt; break; }
          }
        }
        return uniform(lines, size, lh, false);
      }
    }
    size = o.minSize;
    lines = breakLong(wrap(text, size, o.maxW, m), size, o.maxW, m);
    var cap = Math.max(1, Math.min(ml, Math.floor(o.maxH / (size * lh))));
    var truncated = lines.length > cap;
    if (truncated) {
      lines = lines.slice(0, cap);
      var last = lines[cap - 1];
      while (last.length > 1 && m(last + '…', size) > o.maxW) last = last.slice(0, -1);
      lines[cap - 1] = last.replace(/\s+$/, '') + '…';
    }
    return uniform(lines, size, lh, truncated);
  }
  /* Pure: Mum life title. First word in script on its own line, the rest in a serif (at most 2 lines). */
  function layoutMum(o) {
    var words = String(o.text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return { lines: [], size: 0, sizes: [], ys: [], height: 0, truncated: false };
    var first = words[0], rest = words.slice(1).join(' ');
    var a2 = null, b2 = null, sMax;
    for (sMax = o.maxScript; sMax >= 40; sMax -= 8) {
      a2 = layout({ text: first, maxW: o.maxW, maxH: 1e9, maxSize: sMax, minSize: Math.min(60, sMax), maxLines: 1, lineHeight: 1, measure: o.measureScript });
      b2 = null;
      if (rest) {
        var left = o.maxH - a2.size * 1.04;
        if (left < 30) continue;
        b2 = layout({ text: rest, maxW: o.maxW, maxH: left, maxSize: Math.min(125, a2.size), minSize: 24, maxLines: 2, lineHeight: 1.1, measure: o.measure });
        if (b2.height > left + 1e-6) continue;
      } else if (a2.size * 1.04 > o.maxH) continue;
      break;
    }
    var lines = a2.lines.concat(b2 ? b2.lines : []);
    var sizes = a2.sizes.concat(b2 ? b2.sizes : []);
    var ys = [], y = 0;
    lines.forEach(function (_, i) { ys.push(y + sizes[i] * 0.8); y += sizes[i] * (i === 0 ? 1.04 : 1.1); });
    return { lines: lines, size: Math.min.apply(null, sizes), sizes: sizes, ys: ys, height: y, truncated: a2.truncated || !!(b2 && b2.truncated) };
  }
  /* Pure: where everything goes for one cover.
     spec: {title, subtitle, handle, photo (bool), badge, chip, script (bool, Mum life), center (bool)} */
  function plan(kind, spec, measure, measureSub, measureScript, measureChip) {
    var Z = SIZES[kind], maxW = Z.w - 2 * Z.side, W = Z.w;
    var mChip = measureChip || measureSub || measure;
    var mode = spec.photo ? 'photo' : 'mock';
    var handle = String(spec.handle || '').trim(), handleReserve = handle ? 70 : 0;
    var sub = layout({ text: spec.subtitle, maxW: maxW, maxH: 3 * 44 * 1.2, maxSize: 44, minSize: 28, maxLines: 3, lineHeight: 1.2, measure: measureSub || measure });
    var subReserve = sub.lines.length ? sub.height + 40 : 0;
    var extraTop = spec.script ? 40 : 0;
    var chipText = String(spec.chip || '').trim(), chip = null;
    if (chipText) {
      var cw = Math.min(maxW, Math.ceil(mChip(chipText, CHIP_FONT)) + 2 * CHIP_PX);
      var cx0 = (spec.center || mode === 'mock') ? Math.round((W - cw) / 2) : Z.side;
      chip = { x: cx0, y: Z.bottom - handleReserve - CHIP_H, w: cw, h: CHIP_H, text: chipText, size: CHIP_FONT };
    }
    var titleTop, titleZoneBottom;
    if (mode === 'photo') {
      titleZoneBottom = (chip ? chip.y : Z.bottom - handleReserve) - 56;
      titleTop = Z.top + 330;
    } else {
      titleTop = Z.top + (spec.script ? 14 : 90);
      titleZoneBottom = Z.phoneTop - 50;
    }
    var availTitle = Math.max(60, titleZoneBottom - titleTop - subReserve - extraTop);
    var title = spec.script
      ? layoutMum({ text: spec.title, maxW: maxW, maxH: availTitle, maxScript: Z.maxTitle, measure: measure, measureScript: measureScript || measure })
      : layout({ text: spec.title, maxW: maxW, maxH: availTitle, maxSize: Z.maxTitle, minSize: 40, maxLines: MAX_TITLE_LINES, lineHeight: 1.08, measure: measure });
    var block = extraTop + title.height + subReserve;
    var blockTop = mode === 'photo' ? titleZoneBottom - block : titleTop + Math.max(0, (availTitle + subReserve + extraTop - block) / 2);
    var titleY = blockTop + extraTop;
    var r = Z.badgeR, badge = null, badgeText = String(spec.badge || '').trim();
    if (badgeText) {
      var inner = layout({ text: badgeText, maxW: 2 * r * 0.78, maxH: 2 * r * 0.66, maxSize: 34, minSize: 18, maxLines: 4, lineHeight: 1.12, measure: mChip });
      var bcx = Math.round(Z.w / 2 + Z.phoneW / 2 - 6), bcy = Z.top + 30 + r;
      if (mode === 'mock') bcy = titleZoneBottom + r + 4;
      else bcx = Z.w - Z.side - r;
      badge = { cx: bcx, cy: bcy, r: r, text: inner };
    }
    var phone = null;
    if (mode === 'mock') phone = { x: Math.round((W - Z.phoneW) / 2), y: Z.phoneTop, w: Z.phoneW, h: Z.h - Z.phoneTop + 200, k: Z.k };
    return {
      z: Z, maxW: maxW, mode: mode, labelY: Z.top + 30, title: title, titleY: titleY, heartY: blockTop + 24,
      sub: sub, subY: titleY + title.height + 40, titleZoneBottom: titleZoneBottom,
      badge: badge, chip: chip, phone: phone, handleY: Z.bottom, handle: handle
    };
  }

  /* ---------- drawing ---------- */
  var SANS = '"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif';
  var STYLES = {
    a: { name: 'Editorial', serif: 'Didot,"Bodoni 72","Playfair Display",Georgia,"Times New Roman",serif', sans: SANS,
      bg: '#f8f5ee', ink: '#141210', accent: '#6b1f2a', subInk: '#4a443d', frame: '#141210', screen: '#fbf8f1', gradRgb: '248,245,238',
      badgeFill: '#6b1f2a', badgeInk: '#f8f5ee', chipFill: '#f8f5ee', chipInk: '#6b1f2a', chipLine: '#6b1f2a', up: false },
    b: { name: 'Bold', serif: 'system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif', sans: 'system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif',
      bg: '#2b4bff', ink: '#ffffff', accent: '#ffd23f', subInk: '#ffd23f', frame: '#111111', screen: '#ffffff', screenInk: '#111111', gradRgb: '43,75,255',
      badgeFill: '#ffd23f', badgeInk: '#111111', chipFill: '#111111', chipInk: '#ffffff', chipLine: '#111111', up: true },
    c: { name: 'Soft', serif: 'ui-rounded,"Trebuchet MS",system-ui,sans-serif', sans: 'ui-rounded,"Trebuchet MS",system-ui,sans-serif',
      bg: '#ffffff', ink: '#4a3b57', accent: '#8b5fbf', subInk: '#8b5fbf', frame: '#4a3b57', screen: '#fdfbff', gradRgb: '255,255,255',
      badgeFill: '#8b5fbf', badgeInk: '#ffffff', chipFill: '#ffffff', chipInk: '#6c4a9c', chipLine: '#8b5fbf', up: false },
    d: { name: 'Mum life', serif: '"Baskerville","Hoefler Text","Palatino Linotype",Palatino,Georgia,serif', sans: SANS,
      script: '"Snell Roundhand","Brush Script MT","Segoe Script",cursive',
      bg: '#fbf3ea', ink: '#4a2f2c', accent: '#c4776c', subInk: '#8a5a52', frame: '#3b2a2a', screen: '#fffaf5', gradRgb: '251,243,234',
      badgeFill: '#c4776c', badgeInk: '#fffaf5', chipFill: '#ffffff', chipInk: '#a85a50', chipLine: '#c4776c', up: false, center: true }
  };
  var STYLE_ORDER = ['a', 'b', 'c', 'd'];

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function heart(ctx, cx, cy, s) {
    ctx.beginPath(); ctx.moveTo(cx, cy + s * 0.5);
    ctx.bezierCurveTo(cx + s * 1.1, cy - s * 0.2, cx + s * 0.55, cy - s * 0.95, cx, cy - s * 0.35);
    ctx.bezierCurveTo(cx - s * 0.55, cy - s * 0.95, cx - s * 1.1, cy - s * 0.2, cx, cy + s * 0.5);
    ctx.closePath();
  }
  function fitText(ctx, text, maxW) {
    if (ctx.measureText(text).width <= maxW) return text;
    var t = text;
    while (t.length > 1 && ctx.measureText(t + '…').width > maxW) t = t.slice(0, -1);
    return t.replace(/\s+$/, '') + '…';
  }
  function paintBackground(ctx, Z, look, T) {
    if (look === 'c') {
      var g = ctx.createLinearGradient(0, 0, Z.w, Z.h);
      g.addColorStop(0, '#e9dcff'); g.addColorStop(0.6, '#ffe3ee'); g.addColorStop(1, '#d9f5e8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, Z.w, Z.h);
      ctx.fillStyle = '#ffffff'; rr(ctx, 40, 40, Z.w - 80, Z.h - 80, 64); ctx.fill();
    } else if (look === 'd') {
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, Z.w, Z.h);
      ctx.fillStyle = '#f6dcd5'; ctx.beginPath(); ctx.arc(-40, Z.top + 80, 330, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f9e6df'; ctx.beginPath(); ctx.arc(Z.w + 60, Z.h - 120, 380, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = T.bg; ctx.fillRect(0, 0, Z.w, Z.h);
    }
  }
  function clipFor(ctx, Z, look) {
    ctx.beginPath();
    if (look === 'a') ctx.rect(48, 48, Z.w - 96, Z.h - 96);
    else if (look === 'b') ctx.rect(20, 20, Z.w - 40, Z.h - 40);
    else if (look === 'c') rr(ctx, 40, 40, Z.w - 80, Z.h - 80, 64);
    else ctx.rect(0, 0, Z.w, Z.h);
    ctx.clip();
  }
  function paintFrame(ctx, Z, look, photo) {
    if (look === 'a') {
      ctx.strokeStyle = photo ? 'rgba(248,245,238,.92)' : '#141210'; ctx.lineWidth = 1.5; ctx.strokeRect(36, 36, Z.w - 72, Z.h - 72);
      ctx.strokeStyle = photo ? 'rgba(248,245,238,.6)' : '#6b1f2a'; ctx.lineWidth = 1; ctx.strokeRect(48, 48, Z.w - 96, Z.h - 96);
    } else if (look === 'b') {
      ctx.strokeStyle = '#111'; ctx.lineWidth = 14; ctx.strokeRect(20, 20, Z.w - 40, Z.h - 40);
    } else if (look === 'c' && photo) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 16; rr(ctx, 32, 32, Z.w - 64, Z.h - 64, 56); ctx.stroke();
    }
  }
  /* Her photo: cover-fit into the top part, warm grade, then a soft fade into a solid ground so the title stays readable. */
  function paintPhoto(ctx, Z, img, P, T) {
    var c = T.gradRgb;
    var fadeEnd = P.titleY - (P.heartOn ? 70 : 24), fadeStart = Math.max(0, fadeEnd - 150), photoH = Math.min(Z.h, fadeEnd + 30);
    ctx.fillStyle = 'rgb(' + c + ')'; ctx.fillRect(0, 0, Z.w, Z.h);
    var iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    var s = Math.max(Z.w / iw, photoH / ih), dw = iw * s, dh = ih * s;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, Z.w, photoH); ctx.clip();
    ctx.drawImage(img, (Z.w - dw) / 2, (photoH - dh) * 0.4, dw, dh);
    ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = 'rgba(255,196,150,0.34)'; ctx.fillRect(0, 0, Z.w, photoH);
    ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(255,214,176,0.07)'; ctx.fillRect(0, 0, Z.w, photoH);
    ctx.restore();
    var g = ctx.createLinearGradient(0, fadeStart, 0, fadeEnd + 30);
    g.addColorStop(0, 'rgba(' + c + ',0)'); g.addColorStop(1, 'rgba(' + c + ',1)');
    ctx.fillStyle = g; ctx.fillRect(0, fadeStart, Z.w, fadeEnd + 30 - fadeStart);
    var g2 = ctx.createLinearGradient(0, 0, 0, 300);
    g2.addColorStop(0, 'rgba(' + c + ',0.5)'); g2.addColorStop(1, 'rgba(' + c + ',0)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, Z.w, 300);
  }
  function paintProps(ctx, P, T) {
    var ph = P.phone, k = ph.k;
    // coffee cup seen from above, beside the phone
    var r = 70 * k, cx = Math.max(P.z.side + r + 10, ph.x - 40 * k), cy = ph.y + 330 * k;
    ctx.save();
    ctx.shadowColor = 'rgba(60,30,20,.22)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 12;
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fbf7f1'; ctx.beginPath(); ctx.arc(cx - 6 * k, cy - 4 * k, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6b4636'; ctx.beginPath(); ctx.arc(cx - 6 * k, cy - 4 * k, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.arc(cx - 18 * k, cy - 16 * k, r * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fbf7f1'; rr(ctx, cx + r * 0.52, cy - 10 * k, r * 0.4, 20 * k, 10 * k); ctx.fill();
    // a sprig on the other side
    var sx = ph.x + ph.w + 22 * k, sy = ph.y + 520 * k;
    ctx.save(); ctx.strokeStyle = T.accent; ctx.fillStyle = T.accent; ctx.globalAlpha = 0.55; ctx.lineWidth = 4 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.quadraticCurveTo(sx + 40 * k, sy - 140 * k, sx + 20 * k, sy - 300 * k); ctx.stroke();
    for (var i = 0; i < 6; i++) {
      var t = (i + 1) / 7, qx = sx + 40 * k * 2 * t * (1 - t) + 20 * k * t * t, qy = sy - 140 * k * 2 * t * (1 - t) - 300 * k * t * t;
      var side = i % 2 ? 1 : -1;
      ctx.save(); ctx.translate(qx, qy); ctx.rotate(side * 0.9 - 0.3);
      ctx.beginPath(); ctx.ellipse(side * 22 * k, 0, 24 * k, 9 * k, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    }
    ctx.restore();
  }
  function paintPhone(ctx, P, T, spec) {
    var ph = P.phone, k = ph.k, w = ph.w, h = ph.h, ink = T.screenInk || T.ink;
    ctx.save();
    ctx.translate(ph.x + w / 2, ph.y); ctx.rotate(-0.05);
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,10,.32)'; ctx.shadowBlur = 56; ctx.shadowOffsetY = 26;
    ctx.fillStyle = T.frame; rr(ctx, -w / 2, 0, w, h, 58 * k); ctx.fill();
    ctx.restore();
    var sx = -w / 2 + 14 * k;
    ctx.fillStyle = T.screen; rr(ctx, sx, 14 * k, w - 28 * k, h - 28 * k, 46 * k); ctx.fill();
    ctx.fillStyle = T.frame; rr(ctx, -60 * k, 24 * k, 120 * k, 30 * k, 15 * k); ctx.fill();
    var left = sx + 28 * k, cw = w - 28 * k - 56 * k, y = 84 * k;
    var tf = function (s) { return '700 ' + s + 'px ' + T.sans; };
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var tl = layout({ text: spec.title, maxW: P.badge ? cw - 120 * k : cw, maxH: 2 * 30 * k * 1.15, maxSize: 30 * k, minSize: 18, maxLines: 2, lineHeight: 1.15,
      measure: function (t, s) { ctx.font = tf(s); return ctx.measureText(t).width; } });
    ctx.fillStyle = ink; ctx.font = tf(tl.size);
    tl.lines.forEach(function (l, i) { ctx.fillText(l, left, y + tl.ys[i]); });
    y += tl.height + (P.badge ? 44 : 18) * k;
    var items = spec.items || [], total = spec.total || items.length, done = 0;
    items.forEach(function (it) { if (it.done) done++; });
    if (spec.progress && total > 0) {
      var all = spec.doneCount != null ? spec.doneCount : done;
      var lab = all + ' of ' + total;
      ctx.font = '600 ' + 20 * k + 'px ' + T.sans; var lw = ctx.measureText(lab).width;
      var bw = cw - lw - 16 * k;
      ctx.fillStyle = 'rgba(0,0,0,.09)'; rr(ctx, left, y, bw, 12 * k, 6 * k); ctx.fill();
      if (all > 0) { ctx.fillStyle = T.accent; rr(ctx, left, y, Math.max(12 * k, bw * all / total), 12 * k, 6 * k); ctx.fill(); }
      ctx.fillStyle = ink; ctx.textBaseline = 'middle'; ctx.fillText(lab, left + bw + 16 * k, y + 6 * k); ctx.textBaseline = 'alphabetic';
      y += 12 * k;
    }
    y += 26 * k;
    items.slice(0, 4).forEach(function (it, i) {
      var rowY = y + i * 60 * k, s = 28 * k, cy = rowY + 30 * k;
      if (i) { ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(left, rowY, cw, 1.5); }
      if (spec.progress) {
        rr(ctx, left, cy - s / 2, s, s, 8 * k);
        if (it.done) { ctx.fillStyle = T.accent; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath(); ctx.moveTo(left + 7 * k, cy + 1 * k); ctx.lineTo(left + 12.5 * k, cy + 7 * k); ctx.lineTo(left + 22 * k, cy - 7 * k); ctx.stroke(); }
        else { ctx.strokeStyle = ink; ctx.lineWidth = 2.5 * k; ctx.stroke(); }
      } else {
        ctx.fillStyle = T.accent; ctx.font = '700 ' + 22 * k + 'px ' + T.sans; ctx.textBaseline = 'middle'; ctx.fillText(String(i + 1), left + 4 * k, cy); ctx.textBaseline = 'alphabetic';
      }
      ctx.font = '400 ' + 24 * k + 'px ' + T.sans; ctx.fillStyle = ink; ctx.textBaseline = 'middle';
      ctx.fillText(fitText(ctx, it.t, cw - s - 18 * k), left + s + 18 * k, cy); ctx.textBaseline = 'alphabetic';
    });
    ctx.restore();
  }
  function paintBadge(ctx, P, T, look) {
    var b = P.badge, bf = function (s) { return (look === 'a' || look === 'd' ? '600 ' : '800 ') + s + 'px ' + T.sans; };
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,10,.25)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8;
    ctx.fillStyle = T.badgeFill; ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = look === 'b' ? '#111' : T.badgeInk; ctx.lineWidth = look === 'b' ? 6 : 2; ctx.globalAlpha = look === 'b' ? 1 : 0.7;
    ctx.beginPath(); ctx.arc(b.cx, b.cy, b.r - (look === 'b' ? 3 : 10), 0, Math.PI * 2);
    if (look === 'd') ctx.setLineDash([2, 8]);
    ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
    ctx.fillStyle = T.badgeInk; ctx.font = bf(b.text.size); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    var top = b.cy - b.text.height / 2;
    b.text.lines.forEach(function (l, i) { ctx.fillText(l, b.cx, top + b.text.ys[i]); });
  }
  function paintChip(ctx, P, T) {
    var c = P.chip;
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,10,.16)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 5;
    ctx.fillStyle = T.chipFill; rr(ctx, c.x, c.y, c.w, c.h, c.h / 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = T.chipLine; ctx.lineWidth = 2.5; rr(ctx, c.x, c.y, c.w, c.h, c.h / 2); ctx.stroke();
    ctx.fillStyle = T.chipInk; ctx.font = '700 ' + c.size + 'px ' + T.sans; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(c.text, c.x + c.w / 2, c.y + c.h / 2 + 1);
    ctx.textBaseline = 'alphabetic';
  }

  /* spec: {title, subtitle, handle, label, photo (image or null), badge, chip, items, total, progress} */
  function draw(canvas, kind, look, spec) {
    var Z = SIZES[kind], ctx = canvas.getContext('2d');
    canvas.width = Z.w; canvas.height = Z.h;
    var T = STYLES[look] || STYLES.a; look = STYLES[look] ? look : 'a';
    var up = T.up, tx = function (t) { return up ? String(t).toUpperCase() : t; };
    var titleFont = look === 'a' ? function (s) { return '400 ' + s + 'px ' + T.serif; }
      : look === 'b' ? function (s) { return '900 ' + s + 'px ' + T.sans; }
      : look === 'd' ? function (s) { return '400 ' + s + 'px ' + T.serif; }
      : function (s) { return '700 ' + s + 'px ' + T.sans; };
    var scriptFont = function (s) { return '400 ' + s + 'px ' + (T.script || T.serif); };
    var subFont = look === 'a' || look === 'd' ? function (s) { return 'italic 400 ' + s + 'px ' + T.serif; }
      : function (s) { return (look === 'b' ? '700 ' : '400 ') + s + 'px ' + T.sans; };
    var m2 = function (fontFn) { return function (t, s) { ctx.font = fontFn(s); return ctx.measureText(t).width; }; };
    var chipText = spec.chip ? tx(spec.chip) : '', badgeText = spec.badge ? tx(spec.badge) : '';
    var chipFont = function (s) { return '700 ' + s + 'px ' + T.sans; };
    var P = plan(kind, { title: tx(spec.title), subtitle: spec.subtitle, handle: spec.handle, photo: !!spec.photo,
      badge: badgeText, chip: chipText, script: look === 'd', center: !!T.center },
      m2(titleFont), m2(subFont), m2(scriptFont), m2(chipFont));
    P.heartOn = look === 'd';
    paintBackground(ctx, Z, look, T);
    if (P.mode === 'photo') {
      ctx.save(); clipFor(ctx, Z, look); paintPhoto(ctx, Z, spec.photo, P, T); ctx.restore();
    } else {
      ctx.save(); clipFor(ctx, Z, look); paintProps(ctx, P, T); paintPhone(ctx, P, T, spec); ctx.restore();
    }
    paintFrame(ctx, Z, look, P.mode === 'photo');
    var center = !!T.center, x = center ? Z.w / 2 : Z.side;
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = center ? 'center' : 'left';
    // label (the template name), left styles only
    if (!center && spec.label && P.mode !== 'photo') {
      var label = look === 'a' || look === 'b' ? spec.label.toUpperCase() : spec.label;
      ctx.font = look === 'a' ? '400 36px ' + T.sans : look === 'b' ? '800 36px ' + T.sans : '700 56px "Bradley Hand","Segoe Print","Comic Sans MS",cursive';
      if ('letterSpacing' in ctx && look !== 'c') ctx.letterSpacing = '6px';
      if (look === 'b') { var lw = ctx.measureText(label).width; ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 14, P.labelY - 42, lw + 28, 62); }
      ctx.fillStyle = look === 'b' ? '#111' : T.accent; ctx.fillText(label, x, P.labelY);
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    }
    // heart above the title (Mum life)
    if (look === 'd' && P.title.lines.length) {
      ctx.strokeStyle = T.accent; ctx.lineWidth = 4; ctx.lineJoin = 'round'; heart(ctx, x, P.heartY, 26); ctx.stroke();
    }
    // title
    ctx.fillStyle = T.ink;
    P.title.lines.forEach(function (l, i) {
      ctx.font = look === 'd' && i === 0 ? scriptFont(P.title.sizes[i]) : titleFont(P.title.sizes[i]);
      if (look === 'd' && i === 0) ctx.fillStyle = T.accent; else ctx.fillStyle = T.ink;
      ctx.fillText(l, x, P.titleY + P.title.ys[i]);
    });
    // subtitle
    if (P.sub.lines.length) {
      if (look === 'a') { ctx.fillStyle = T.accent; ctx.fillRect(x, P.subY - 24, 120, 2); }
      if (look === 'd') { ctx.fillStyle = T.accent; ctx.fillRect(x - 40, P.subY - 24, 80, 2); }
      ctx.fillStyle = T.subInk; ctx.font = subFont(P.sub.size);
      P.sub.lines.forEach(function (l, i) { ctx.fillText(l, x, P.subY + P.sub.size * 1.2 * (i + 0.85)); });
    }
    if (P.badge) paintBadge(ctx, P, T, look);
    if (P.chip) paintChip(ctx, P, T);
    ctx.textAlign = center ? 'center' : 'left';
    if (P.handle) {
      ctx.fillStyle = look === 'b' ? '#fff' : T.ink; ctx.font = (look === 'a' ? '400 ' : '700 ') + '30px ' + T.sans;
      ctx.fillText(P.handle, x, P.handleY);
    }
    ctx.textAlign = 'left';
    return P;
  }
  function download(canvas, name) {
    canvas.toBlob(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  }
  /* Read a chosen picture on this device. Returns a Promise of something drawImage accepts. */
  function readPhoto(file) {
    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(file).catch(function () { return viaReader(file); });
    }
    return viaReader(file);
  }
  function viaReader(file) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var im = new Image();
        im.onload = function () { resolve(im); };
        im.onerror = function () { reject(new Error('unreadable')); };
        im.src = String(fr.result);
      };
      fr.onerror = function () { reject(new Error('unreadable')); };
      fr.readAsDataURL(file);
    });
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  /* The badge choices on offer. None is picked unless she picks it. "{n}" comes from her real list. */
  function badgeChoices(total, progress) {
    var out = [{ v: '', t: 'None' }];
    BADGE_OPTIONS.forEach(function (b) { out.push({ v: b, t: b }); });
    if (total > 0) { var cnt = progress ? plural(total, 'item to tick', 'items to tick') : plural(total, 'step', 'steps'); out.push({ v: cnt, t: cnt }); }
    out.push({ v: '__own', t: 'My own words' });
    return out;
  }
  /* opts: {title, label, look, getItems: function () {items:[{t,done}], total, progress}}. Builds the panel inside slot. */
  function panel(slot, o) {
    slot.textContent = '';
    var wrapEl = document.createElement('div'); wrapEl.className = 'covers-panel';
    wrapEl.style.cssText = 'border-top:1px solid currentColor;padding:14px 0;margin:14px 0';
    var inputCss = 'width:100%;min-height:48px;padding:8px 10px;font:inherit;font-size:16px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0';
    var btnCss = 'min-height:48px;padding:0 16px;font:inherit;font-size:16px;cursor:pointer;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0';
    function lab(id, text) {
      var l = document.createElement('label'); l.setAttribute('for', id); l.textContent = text;
      l.style.cssText = 'display:block;margin:10px 0 4px;font-size:13px'; wrapEl.appendChild(l);
    }
    function field(id, label, ph) {
      lab(id, label);
      var i = document.createElement('input'); i.type = 'text'; i.id = id; i.placeholder = ph; i.value = ''; i.style.cssText = inputCss;
      wrapEl.appendChild(i); return i;
    }
    function select(id, label, opts) {
      lab(id, label);
      var s = document.createElement('select'); s.id = id; s.style.cssText = inputCss;
      opts.forEach(function (p) { var op = document.createElement('option'); op.value = p.v; op.textContent = p.t; s.appendChild(op); });
      wrapEl.appendChild(s); return s;
    }
    var h = document.createElement('p'); h.textContent = 'Covers'; h.style.cssText = 'margin:0;font-weight:700;font-size:18px';
    wrapEl.appendChild(h);
    // style picker
    var st = { look: STYLES[o.look] ? o.look : 'a' };
    var stLab = document.createElement('p'); stLab.textContent = 'Cover style'; stLab.style.cssText = 'margin:12px 0 4px;font-size:13px';
    var stBox = document.createElement('div'); stBox.setAttribute('role', 'group'); stBox.setAttribute('aria-label', 'Cover style'); stBox.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px';
    wrapEl.appendChild(stLab); wrapEl.appendChild(stBox);
    function renderStyles() {
      stBox.textContent = '';
      STYLE_ORDER.forEach(function (k) {
        var b = document.createElement('button'); b.type = 'button'; b.textContent = STYLES[k].name; b.style.cssText = btnCss;
        b.setAttribute('aria-pressed', st.look === k ? 'true' : 'false'); if (st.look === k) b.style.fontWeight = '700';
        b.addEventListener('click', function () { st.look = k; renderStyles(); render(); });
        stBox.appendChild(b);
      });
    }
    // photo
    var photo = null;
    lab('cv-photo', 'Add your photo (optional)');
    var pf = document.createElement('input'); pf.type = 'file'; pf.id = 'cv-photo'; pf.accept = 'image/*'; pf.style.cssText = inputCss + ';padding-top:10px';
    wrapEl.appendChild(pf);
    var pnote = document.createElement('p'); pnote.textContent = 'Your photo stays on this phone. Without one, the cover shows a phone with your list.'; pnote.style.cssText = 'margin:4px 0 0;font-size:12px';
    wrapEl.appendChild(pnote);
    var pmsg = document.createElement('p'); pmsg.setAttribute('role', 'status'); pmsg.style.cssText = 'margin:4px 0 0;font-size:13px'; wrapEl.appendChild(pmsg);
    var rm = document.createElement('button'); rm.type = 'button'; rm.textContent = 'Remove photo'; rm.hidden = true; rm.style.cssText = btnCss + ';margin-top:6px';
    wrapEl.appendChild(rm);
    pf.addEventListener('change', function () {
      var f = pf.files && pf.files[0]; if (!f) return;
      pmsg.textContent = '';
      readPhoto(f).then(function (img) { photo = img; rm.hidden = false; render(); },
        function () { pmsg.textContent = 'That photo could not be read. Try another.'; });
    });
    rm.addEventListener('click', function () { photo = null; pf.value = ''; rm.hidden = true; pmsg.textContent = ''; render(); });
    // badge and chip: none unless she picks one
    var data = o.getItems ? o.getItems() : { items: [], total: 0, progress: true };
    var badgeSel = select('cv-badge', 'Badge (optional)', badgeChoices(data.total, data.progress));
    var own = field('cv-badge-own', 'Your badge words', 'What should the badge say?'); var ownLab = own.previousSibling; own.hidden = true; ownLab.style.display = 'none';
    badgeSel.addEventListener('change', function () { var on = badgeSel.value === '__own'; own.hidden = !on; ownLab.style.display = on ? 'block' : 'none'; render(); });
    own.addEventListener('input', function () { render(); });
    var chipSel = select('cv-chip', 'Format chip (optional)', [{ v: '', t: 'None' }].concat(CHIP_OPTIONS.map(function (c) { return { v: c, t: c }; })));
    chipSel.addEventListener('change', function () { render(); });
    var sub = field('cv-sub', 'Subtitle (optional)', "e.g. what's inside");
    var hd = field('cv-handle', 'Your handle (optional)', 'e.g. @yourname');
    var cells = {};
    [['post', 'Post cover (1080 x 1350)'], ['story', 'Story cover (1080 x 1920)']].forEach(function (k) {
      var c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;max-width:340px;height:auto;margin:14px 0 6px;border:1px solid #ccc';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', k[1]);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Download ' + k[0] + ' cover'; b.style.cssText = btnCss;
      b.addEventListener('click', function () { download(c, window.LP23Export.slug(o.title) + '-' + k[0] + '.png'); });
      var cap = document.createElement('p'); cap.textContent = k[1]; cap.style.cssText = 'margin:0;font-size:12px';
      wrapEl.appendChild(cap); wrapEl.appendChild(c); wrapEl.appendChild(b); cells[k[0]] = c;
    });
    function render() {
      var d = o.getItems ? o.getItems() : { items: [], total: 0, progress: true };
      var badge = badgeSel.value === '__own' ? own.value : badgeSel.value;
      var spec = { title: o.title, subtitle: sub.value, handle: hd.value, label: o.label, photo: photo, badge: badge, chip: chipSel.value,
        items: d.items, total: d.total, progress: d.progress, doneCount: d.done };
      draw(cells.post, 'post', st.look, spec); draw(cells.story, 'story', st.look, spec);
    }
    sub.addEventListener('input', render); hd.addEventListener('input', render);
    renderStyles();
    slot.appendChild(wrapEl);
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(render);
  }
  window.LP23Covers = { layout: layout, layoutMum: layoutMum, plan: plan, draw: draw, panel: panel, badgeChoices: badgeChoices, readPhoto: readPhoto,
    SIZES: SIZES, STYLES: STYLES, STYLE_ORDER: STYLE_ORDER, BADGE_OPTIONS: BADGE_OPTIONS, CHIP_OPTIONS: CHIP_OPTIONS, MAX_TITLE_LINES: MAX_TITLE_LINES };
})();
