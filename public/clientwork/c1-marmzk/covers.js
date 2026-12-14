/* Cover maker: draws post and story covers in a canvas. No libraries, no remote assets.
   Text is only what she typed (title, optional subtitle, optional handle) plus the type label. */
(function () {
  'use strict';
  var SIZES = {
    post: { w: 1080, h: 1350, top: 110, bottom: 1240, side: 64, maxTitle: 150 },
    story: { w: 1080, h: 1920, top: 260, bottom: 1660, side: 64, maxTitle: 170 }
  };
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
  /* Pure: fit text into maxW x maxH. Returns {lines, size, height, truncated}. */
  function layout(o) {
    var text = String(o.text || '').trim();
    if (!text) return { lines: [], size: 0, height: 0, truncated: false };
    var lh = o.lineHeight || 1.08, ml = o.maxLines || 4, m = o.measure, size, lines;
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
      }
      if (fits) return { lines: lines, size: size, height: lines.length * size * lh, truncated: false };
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
    return { lines: lines, size: size, height: lines.length * size * lh, truncated: truncated };
  }
  /* Pure: where everything goes for one cover. */
  function plan(kind, spec, measure, measureSub) {
    var Z = SIZES[kind], maxW = Z.w - 2 * Z.side, lab = 30, handleH = 60;
    var sub = layout({ text: spec.subtitle, maxW: maxW, maxH: 3 * 44 * 1.2, maxSize: 44, minSize: 28, maxLines: 3, lineHeight: 1.2, measure: measureSub || measure });
    var subReserve = sub.lines.length ? sub.height + 40 : 0;
    var availTitle = Z.bottom - Z.top - 90 - handleH - subReserve;
    var title = layout({ text: spec.title, maxW: maxW, maxH: availTitle, maxSize: Z.maxTitle, minSize: 40, maxLines: 4, lineHeight: 1.08, measure: measure });
    var block = title.height + subReserve;
    var yTitle = Math.max(Z.top + 90, Z.top + 90 + (availTitle + subReserve - block) / 2);
    return { z: Z, maxW: maxW, labelY: Z.top + lab, title: title, titleY: yTitle, sub: sub, subY: yTitle + title.height + 40,
      handleY: Z.bottom, handle: String(spec.handle || '').trim() };
  }
  var LOOKS = {
    a: { serif: 'Didot,"Bodoni 72","Playfair Display",Georgia,"Times New Roman",serif', sans: '"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif' },
    b: { sans: 'system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif' },
    c: { sans: 'ui-rounded,"Trebuchet MS",system-ui,sans-serif', hand: '"Bradley Hand","Segoe Print","Comic Sans MS",cursive' }
  };
  function draw(canvas, kind, look, spec) {
    var Z = SIZES[kind], ctx = canvas.getContext('2d');
    canvas.width = Z.w; canvas.height = Z.h;
    var F = LOOKS[look] || LOOKS.a;
    var titleFont = look === 'a' ? function (s) { return '400 ' + s + 'px ' + F.serif; }
      : look === 'b' ? function (s) { return '900 ' + s + 'px ' + F.sans; }
      : function (s) { return '700 ' + s + 'px ' + F.sans; };
    var subFont = look === 'a' ? function (s) { return 'italic 400 ' + s + 'px ' + F.serif; }
      : function (s) { return (look === 'b' ? '700 ' : '400 ') + s + 'px ' + F.sans; };
    var up = look === 'b';
    var tx = function (t) { return up ? t.toUpperCase() : t; };
    var m2 = function (fontFn) { return function (t, s) { ctx.font = fontFn(s); return ctx.measureText(t).width; }; };
    var P = plan(kind, { title: tx(spec.title), subtitle: spec.subtitle, handle: spec.handle }, m2(titleFont), m2(subFont));
    var x = Z.side, ink, accent, subInk, labFont, labInk;
    if (look === 'a') {
      ctx.fillStyle = '#f8f5ee'; ctx.fillRect(0, 0, Z.w, Z.h);
      ctx.strokeStyle = '#141210'; ctx.lineWidth = 1.5; ctx.strokeRect(36, 36, Z.w - 72, Z.h - 72);
      ctx.strokeStyle = '#6b1f2a'; ctx.lineWidth = 1; ctx.strokeRect(48, 48, Z.w - 96, Z.h - 96);
      ink = '#141210'; accent = '#6b1f2a'; subInk = '#4a443d'; labInk = accent;
      labFont = '400 36px ' + F.sans;
    } else if (look === 'b') {
      ctx.fillStyle = '#2b4bff'; ctx.fillRect(0, 0, Z.w, Z.h);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 14; ctx.strokeRect(20, 20, Z.w - 40, Z.h - 40);
      ink = '#ffffff'; accent = '#ffd23f'; subInk = '#ffd23f'; labInk = '#111';
      labFont = '800 36px ' + F.sans;
    } else {
      var g = ctx.createLinearGradient(0, 0, Z.w, Z.h);
      g.addColorStop(0, '#e9dcff'); g.addColorStop(.6, '#ffe3ee'); g.addColorStop(1, '#d9f5e8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, Z.w, Z.h);
      ctx.fillStyle = '#ffffff'; ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(40, 40, Z.w - 80, Z.h - 80, 64); else ctx.rect(40, 40, Z.w - 80, Z.h - 80);
      ctx.fill();
      ctx.fillStyle = '#fff6b8'; ctx.beginPath(); ctx.arc(Z.w - 150, Z.top - 60, 46, 0, Math.PI * 2); ctx.fill();
      ink = '#4a3b57'; accent = '#8b5fbf'; subInk = '#8b5fbf'; labInk = accent;
      labFont = '700 56px ' + F.hand;
    }
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    // label
    var label = look === 'a' || look === 'b' ? spec.label.toUpperCase() : spec.label;
    ctx.font = labFont;
    if ('letterSpacing' in ctx && look !== 'c') ctx.letterSpacing = '6px';
    if (look === 'b') {
      var lw = ctx.measureText(label).width;
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(x - 14, P.labelY - 42, lw + 28, 62);
    }
    ctx.fillStyle = labInk;
    if ('letterSpacing' in ctx && look !== 'c') ctx.letterSpacing = '6px';
    ctx.fillText(label, x, P.labelY);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // title
    ctx.fillStyle = ink; ctx.font = titleFont(P.title.size);
    P.title.lines.forEach(function (l, i) { ctx.fillText(l, x, P.titleY + P.title.size * 1.08 * (i + 0.85)); });
    // subtitle
    if (P.sub.lines.length) {
      if (look === 'a') { ctx.fillStyle = accent; ctx.fillRect(x, P.subY - 24, 120, 2); }
      ctx.fillStyle = subInk; ctx.font = subFont(P.sub.size);
      P.sub.lines.forEach(function (l, i) { ctx.fillText(l, x, P.subY + P.sub.size * 1.2 * (i + 0.85)); });
    }
    // handle
    if (P.handle) {
      ctx.fillStyle = look === 'b' ? '#fff' : ink; ctx.font = (look === 'a' ? '400 ' : '700 ') + '30px ' + F.sans;
      ctx.fillText(P.handle, x, P.handleY);
    }
    return P;
  }
  function download(canvas, name) {
    canvas.toBlob(function (blob) {
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    }, 'image/png');
  }
  /* opts: {title, label, look}. Builds the panel inside slot. */
  function panel(slot, o) {
    slot.textContent = '';
    var wrapEl = document.createElement('div'); wrapEl.className = 'covers-panel';
    wrapEl.style.cssText = 'border-top:1px solid currentColor;padding:14px 0;margin:14px 0';
    function field(id, label, ph) {
      var l = document.createElement('label'); l.setAttribute('for', id); l.textContent = label;
      l.style.cssText = 'display:block;margin:10px 0 4px;font-size:13px';
      var i = document.createElement('input'); i.type = 'text'; i.id = id; i.placeholder = ph; i.value = '';
      i.style.cssText = 'width:100%;min-height:48px;padding:8px 10px;font:inherit;font-size:16px;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0';
      wrapEl.appendChild(l); wrapEl.appendChild(i); return i;
    }
    var h = document.createElement('p'); h.textContent = 'Covers'; h.style.cssText = 'margin:0;font-weight:700;font-size:18px';
    wrapEl.appendChild(h);
    var sub = field('cv-sub', 'Subtitle (optional)', "e.g. what's inside");
    var hd = field('cv-handle', 'Your handle (optional)', 'e.g. @yourname');
    var cells = {};
    [['post', 'Post cover (1080 x 1350)'], ['story', 'Story cover (1080 x 1920)']].forEach(function (k) {
      var c = document.createElement('canvas'); c.style.cssText = 'display:block;width:100%;max-width:340px;height:auto;margin:14px 0 6px;border:1px solid #ccc';
      c.setAttribute('role', 'img'); c.setAttribute('aria-label', k[1]);
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Download ' + k[0] + ' cover';
      b.style.cssText = 'min-height:48px;padding:0 16px;font:inherit;font-size:16px;cursor:pointer;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0';
      b.addEventListener('click', function () {
        download(c, window.LP23Export.slug(o.title) + '-' + k[0] + '.png');
      });
      var cap = document.createElement('p'); cap.textContent = k[1]; cap.style.cssText = 'margin:0;font-size:12px';
      wrapEl.appendChild(cap); wrapEl.appendChild(c); wrapEl.appendChild(b); cells[k[0]] = c;
    });
    function render() {
      var spec = { title: o.title, subtitle: sub.value, handle: hd.value, label: o.label };
      draw(cells.post, 'post', o.look, spec); draw(cells.story, 'story', o.look, spec);
    }
    sub.addEventListener('input', render); hd.addEventListener('input', render);
    slot.appendChild(wrapEl);
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(render);
  }
  window.LP23Covers = { layout: layout, plan: plan, draw: draw, panel: panel, SIZES: SIZES };
})();
