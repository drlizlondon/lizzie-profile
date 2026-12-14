/* Studio: fill a template in your own words. No text is written for you. */
(function () {
  'use strict';
  var KEY = 'lp23-studio';
  var TOPICS = window.LP23_TOPICS;
  var LIMIT = 500;
  var FORMATS = [['post', 'Post'], ['checklist', 'Checklist'], ['guide', 'Guide']];
  var TEMPLATES = {
    post: { name: 'Threads post', fields: [
      ['title', 'Title (just for you, not posted)', 'text', 'What is this post about?'],
      ['hook', 'Hook line', 'area', 'What would make another mum stop scrolling?'],
      ['moment', 'The moment', 'area', 'What happened?'],
      ['learned', 'What I learned', 'area', 'What did you learn?'],
      ['question', 'A question for readers', 'text', 'What do you want to ask them?'] ] },
    checklist: { name: 'Checklist', fields: [
      ['title', 'Title', 'text', 'What is this checklist called?'],
      ['who', 'Who it is for', 'text', 'Who will use it?'] ] },
    guide: { name: 'Guide', fields: [
      ['title', 'Title', 'text', 'What is this guide called?'],
      ['problem', 'The problem', 'area', 'What problem were you stuck on?'],
      ['story', 'My story', 'area', 'What happened to you?'],
      ['steps', 'Steps that worked for me', 'area', 'What worked? One step on each line.'],
      ['skip', 'What I would skip', 'area', 'What would you skip next time?'],
      ['takeaway', 'One-line takeaway', 'text', 'If they remember one line, what is it?'] ] }
  };
  var SAMPLE = { title: 'Leaving the house with two under two', label: 'Guide', progress: true,
    items: ['Nappies', 'Wipes', 'Change of clothes', 'Muslin', 'Pram rain cover', 'Snacks', 'Water', 'Phone charger'] };
  var coverMode = false, coverPick = 'blank', coverTitle = '', coverApi = null;
  var S = { look: 'a', plan: {}, drafts: [], cur: null };
  var canSave = true;
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) S = Object.assign(S, JSON.parse(raw));
  } catch { canSave = false; }
  var q = new URLSearchParams(window.location.search).get('look');
  if (q && /^[abcd]$/.test(q) && !S.picked) S.look = q;
  if (!canSave) document.getElementById('save-notice').hidden = false;
  function save() {
    if (!canSave) return;
    try { window.localStorage.setItem(KEY, JSON.stringify(S)); }
    catch { canSave = false; document.getElementById('save-notice').hidden = false; }
  }
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function blank(type) {
    return { id: 'd' + Date.now() + Math.floor(Math.random() * 1000), type: type, area: 0,
      fields: {}, sections: [{ name: '', items: '' }], inList: false };
  }
  var cur = null;
  var i;
  for (i = 0; i < S.drafts.length; i++) if (S.drafts[i].id === S.cur) cur = S.drafts[i];
  if (!cur) cur = blank('post');

  function isEmpty(d) {
    var any = false;
    Object.keys(d.fields).forEach(function (k) { if (String(d.fields[k]).trim()) any = true; });
    d.sections.forEach(function (s) { if (s.name.trim() || s.items.trim()) any = true; });
    return !any;
  }
  function persist() {
    if (!isEmpty(cur)) {
      var found = false;
      S.drafts.forEach(function (d, ix) { if (d.id === cur.id) { S.drafts[ix] = cur; found = true; } });
      if (!found) S.drafts.unshift(cur);
      S.cur = cur.id;
      if (!S.plan[cur.area + '-' + cur.type]) S.plan[cur.area + '-' + cur.type] = true;
    }
    save();
    renderDrafts(); renderPlan();
  }

  /* look switch */
  function renderLooks() {
    document.body.setAttribute('data-look', S.look);
    if ($('covers-slot')) $('covers-slot').textContent = '';
    var box = $('looks'); box.textContent = '';
    [['a', 'Editorial'], ['b', 'Bold'], ['c', 'Soft'], ['d', 'Mum life']].forEach(function (p) {
      var b = el('button', null, p[1]); b.type = 'button';
      b.setAttribute('aria-pressed', S.look === p[0] ? 'true' : 'false');
      b.addEventListener('click', function () { S.look = p[0]; save(); renderLooks(); if (coverMode) renderCoverMode(); });
      box.appendChild(b);
    });
  }
  /* plan strip */
  function renderPlan() {
    var box = $('plan'); box.textContent = '';
    TOPICS.forEach(function (t, ai) {
      var a = el('div', 'area'); a.appendChild(el('b', null, t.area));
      var r = el('div', 'row');
      FORMATS.forEach(function (f) {
        var k = ai + '-' + f[0];
        var c = el('button', 'chip', f[1]); c.type = 'button';
        c.setAttribute('aria-pressed', S.plan[k] ? 'true' : 'false');
        c.addEventListener('click', function () { if (S.plan[k]) delete S.plan[k]; else S.plan[k] = true; save(); renderPlan(); });
        r.appendChild(c);
      });
      a.appendChild(r); box.appendChild(a);
    });
  }
  /* topic picker */
  function renderPicker() {
    var ar = $('area'), sb = $('sub');
    ar.textContent = '';
    TOPICS.forEach(function (t, ai) { var o = el('option', null, t.area); o.value = String(ai); ar.appendChild(o); });
    ar.value = String(cur.area);
    fillSubs();
    ar.onchange = function () { cur.area = Number(ar.value); fillSubs(); persist(); };
    sb.onchange = function () {
      if (sb.value === '') return;
      cur.fields.title = TOPICS[cur.area].subs[Number(sb.value)];
      renderForm(); update(); persist();
    };
  }
  function fillSubs() {
    var sb = $('sub'); sb.textContent = '';
    var o0 = el('option', null, 'Pick a topic'); o0.value = ''; sb.appendChild(o0);
    TOPICS[cur.area].subs.forEach(function (s, si) { var o = el('option', null, s); o.value = String(si); sb.appendChild(o); });
  }
  /* tabs */
  function renderTabs() {
    var box = $('tabs'); box.textContent = '';
    FORMATS.forEach(function (f) {
      var b = el('button', null, TEMPLATES[f[0]].name); b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', !coverMode && cur.type === f[0] ? 'true' : 'false');
      b.addEventListener('click', function () { coverMode = false; cur.type = f[0]; renderAll(); persist(); });
      box.appendChild(b);
    });
    var cb = el('button', null, 'Cover'); cb.type = 'button'; cb.id = 'tab-cover';
    cb.setAttribute('role', 'tab'); cb.setAttribute('aria-selected', coverMode ? 'true' : 'false');
    cb.addEventListener('click', function () { coverMode = true; renderAll(); });
    box.appendChild(cb);
  }
  /* Cover: pieces she has saved, the sample guide, or just a title. */
  function pieceTitle(d) { return String(d.fields.title || '').trim() || String(d.fields.hook || '').trim(); }
  function piecesList() {
    var out = [];
    S.drafts.forEach(function (d, ix) { var t = pieceTitle(d); if (t) out.push({ v: 'd' + ix, t: t.length > 50 ? t.slice(0, 49) + '…' : t, d: d }); });
    return out;
  }
  function pickedPiece() {
    if (coverPick === 'sample') return { kind: 'sample' };
    var m = /^d(\d+)$/.exec(coverPick);
    if (m && S.drafts[Number(m[1])]) return { kind: 'draft', d: S.drafts[Number(m[1])] };
    return { kind: 'blank' };
  }
  function coverData() {
    var p = pickedPiece();
    if (p.kind === 'sample') return { items: SAMPLE.items.map(function (x) { return { t: x, done: false }; }), total: SAMPLE.items.length, done: 0, progress: true };
    if (p.kind === 'draft' && p.d.type === 'checklist') {
      var items = [];
      p.d.sections.forEach(function (s) { lines(s.items).forEach(function (x) { items.push({ t: x, done: false }); }); });
      return { items: items, total: items.length, done: 0, progress: true };
    }
    if (p.kind === 'draft' && p.d.type === 'guide') {
      var st = lines(p.d.fields.steps).map(function (x) { return { t: x, done: false }; });
      return { items: st, total: st.length, done: 0, progress: false };
    }
    return { items: [], total: 0, done: 0, progress: false };
  }
  function coverText() {
    var p = pickedPiece();
    if (p.kind !== 'draft' || p.d.type !== 'post') return '';
    var b = [];
    ['hook', 'moment', 'learned', 'question'].forEach(function (k) { var v = String(p.d.fields[k] || '').trim(); if (v) b.push(v); });
    return b.join('\n\n');
  }
  function coverLabel() {
    var p = pickedPiece();
    return p.kind === 'sample' ? SAMPLE.label : p.kind === 'draft' ? TEMPLATES[p.d.type].name : 'Cover';
  }
  function renderCoverMode() {
    var box = $('form'); box.textContent = '';
    var l = el('label', 'f', 'Make a cover for…'); l.setAttribute('for', 'cv-piece'); box.appendChild(l);
    var sel = el('select'); sel.id = 'cv-piece';
    var opts = piecesList().concat([{ v: 'sample', t: SAMPLE.title + ' (sample guide)' }, { v: 'blank', t: 'Just a title' }]);
    opts.forEach(function (o) { var op = el('option', null, o.t); op.value = o.v; sel.appendChild(op); });
    if (!opts.some(function (o) { return o.v === coverPick; })) coverPick = 'blank';
    sel.value = coverPick;
    box.appendChild(sel);
    var l2 = el('label', 'f', 'Cover title'); l2.setAttribute('for', 'cv-title'); box.appendChild(l2);
    var ti = el('input'); ti.type = 'text'; ti.id = 'cv-title'; ti.placeholder = 'What is the cover called?'; ti.value = coverTitle; box.appendChild(ti);
    function build() {
      $('covers-slot').textContent = '';
      coverApi = window.LP23Covers.panel($('covers-slot'), { getTitle: function () { return coverTitle; }, label: coverLabel(), look: S.look,
        getItems: coverData, getText: coverText });
    }
    sel.addEventListener('change', function () {
      coverPick = sel.value;
      var p = pickedPiece();
      coverTitle = p.kind === 'sample' ? SAMPLE.title : p.kind === 'draft' ? pieceTitle(p.d) : '';
      ti.value = coverTitle; build();
    });
    ti.addEventListener('input', function () { coverTitle = ti.value; if (coverApi) coverApi.refresh(); });
    build();
  }
  /* form */
  function renderForm() {
    var box = $('form'); box.textContent = '';
    TEMPLATES[cur.type].fields.forEach(function (f) {
      var id = 'f-' + f[0];
      var l = el('label', 'f', f[1]); l.setAttribute('for', id); box.appendChild(l);
      var inp = f[2] === 'area' ? el('textarea') : el('input'); inp.id = id;
      if (f[2] !== 'area') inp.type = 'text';
      inp.placeholder = f[3];
      inp.value = cur.fields[f[0]] || '';
      inp.addEventListener('input', function () { cur.fields[f[0]] = inp.value; update(); persist(); });
      box.appendChild(inp);
    });
    if (cur.type === 'checklist') {
      cur.sections.forEach(function (s, si) {
        var w = el('div', 'sec');
        var l1 = el('label', 'f', 'Section ' + (si + 1) + ' name'); l1.setAttribute('for', 's-n-' + si);
        var n = el('input'); n.type = 'text'; n.id = 's-n-' + si; n.placeholder = 'What is this group called?'; n.value = s.name;
        n.addEventListener('input', function () { s.name = n.value; update(); persist(); });
        var l2 = el('label', 'f', 'Items, one on each line'); l2.setAttribute('for', 's-i-' + si);
        var t = el('textarea'); t.id = 's-i-' + si; t.placeholder = 'What goes in this group?'; t.value = s.items;
        t.addEventListener('input', function () { s.items = t.value; update(); persist(); });
        w.appendChild(l1); w.appendChild(n); w.appendChild(l2); w.appendChild(t); box.appendChild(w);
      });
      var add = el('button', 'btn alt', 'Add a section'); add.type = 'button';
      add.style.marginTop = '10px';
      add.addEventListener('click', function () { cur.sections.push({ name: '', items: '' }); renderForm(); persist(); });
      box.appendChild(add);
    }
  }
  function lines(s) { return String(s || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean); }
  function f(k) { return String(cur.fields[k] || '').trim(); }

  function asText() {
    var out = [];
    if (cur.type === 'post') {
      ['hook', 'moment', 'learned', 'question'].forEach(function (k) { if (f(k)) out.push(f(k)); });
      return out.join('\n\n');
    }
    if (cur.type === 'checklist') {
      if (f('title')) out.push(f('title'));
      if (f('who')) out.push('For: ' + f('who'));
      cur.sections.forEach(function (s) {
        var it = lines(s.items);
        if (!s.name.trim() && !it.length) return;
        var b = [];
        if (s.name.trim()) b.push(s.name.trim());
        it.forEach(function (x) { b.push('- ' + x); });
        out.push(b.join('\n'));
      });
      return out.join('\n\n');
    }
    if (f('title')) out.push(f('title'));
    [['problem', 'The problem'], ['story', 'My story']].forEach(function (p) { if (f(p[0])) out.push(p[1] + '\n' + f(p[0])); });
    var st = lines(f('steps'));
    if (st.length) out.push('Steps that worked for me\n' + st.map(function (x, n) { return (n + 1) + '. ' + x; }).join('\n'));
    [['skip', 'What I would skip'], ['takeaway', 'One-line takeaway']].forEach(function (p) { if (f(p[0])) out.push(p[1] + '\n' + f(p[0])); });
    return out.join('\n\n');
  }
  function update() {
    if (coverMode) return;
    var pv = $('preview'); pv.textContent = '';
    var txt = asText();
    var cnt = $('counter'), cp = $('copy');
    cnt.hidden = cur.type !== 'post';
    if (!txt) {
      pv.appendChild(el('p', 'empty', 'Your ' + TEMPLATES[cur.type].name.toLowerCase() + ' will show here as you type.'));
    } else if (cur.type === 'checklist') {
      if (f('title')) pv.appendChild(el('h3', null, f('title')));
      if (f('who')) pv.appendChild(el('p', null, 'For: ' + f('who')));
      cur.sections.forEach(function (s, si) {
        var it = lines(s.items);
        if (!s.name.trim() && !it.length) return;
        if (s.name.trim()) pv.appendChild(el('h3', null, s.name.trim()));
        it.forEach(function (x, ii) {
          var lab = el('label', 'pitem'); var c = el('input'); c.type = 'checkbox'; c.setAttribute('aria-label', x + ' ' + si + ii);
          lab.appendChild(c); lab.appendChild(el('span', null, x)); pv.appendChild(lab);
        });
      });
    } else if (cur.type === 'guide') {
      if (f('title')) pv.appendChild(el('h3', null, f('title')));
      [['problem', 'The problem'], ['story', 'My story']].forEach(function (p) {
        if (f(p[0])) { pv.appendChild(el('h3', null, p[1])); pv.appendChild(el('p', null, f(p[0]))); } });
      var st = lines(f('steps'));
      if (st.length) { pv.appendChild(el('h3', null, 'Steps that worked for me')); var ol = el('ol'); st.forEach(function (x) { ol.appendChild(el('li', null, x)); }); pv.appendChild(ol); }
      [['skip', 'What I would skip'], ['takeaway', 'One-line takeaway']].forEach(function (p) {
        if (f(p[0])) { pv.appendChild(el('h3', null, p[1])); pv.appendChild(el('p', null, f(p[0]))); } });
    } else {
      pv.appendChild(el('p', null, txt));
    }
    var n = txt.length;
    cnt.textContent = n + ' of ' + LIMIT + ' characters';
    var over = cur.type === 'post' && n > LIMIT;
    cnt.className = 'counter' + (over ? ' over' : '');
    if (over) cnt.textContent += ': too long for Threads, trim ' + (n - LIMIT) + ' to copy';
    cp.disabled = !txt || over;
    $('dl').hidden = cur.type === 'post'; $('print').hidden = cur.type === 'post';
    $('dl').disabled = !txt; $('print').disabled = !txt;
    $('covers').hidden = cur.type === 'post'; $('covers').disabled = !f('title');
    $('covers-slot').textContent = '';
    $('dlposts').hidden = cur.type !== 'post';
    $('dlposts').disabled = !allPosts().length;
    $('copied').textContent = '';
  }
  $('copy').addEventListener('click', function () {
    var txt = asText();
    if (!txt || (cur.type === 'post' && txt.length > LIMIT)) return;
    var done = function () { $('copied').textContent = 'Copied'; };
    var fallback = function () {
      var ta = document.createElement('textarea'); ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch { ok = false; }
      document.body.removeChild(ta);
      $('copied').textContent = ok ? 'Copied' : 'Could not copy: select the text above';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback);
    else fallback();
  });

  function allPosts() {
    var out = [];
    S.drafts.forEach(function (d) {
      if (d.type !== 'post') return;
      var b = [];
      ['hook', 'moment', 'learned', 'question'].forEach(function (k) { var v = String(d.fields[k] || '').trim(); if (v) b.push(v); });
      if (b.length) out.push(b.join('\n\n'));
    });
    return out;
  }
  $('dlposts').addEventListener('click', function () {
    var p = allPosts(); if (!p.length) return;
    window.LP23Export.download('my-threads-posts.txt', 'text/plain', p.join('\n\n----------\n\n') + '\n');
  });
  /* Her real list for the cover: items from the draft, tick states read live from the preview. */
  function coverItems() {
    var items = [], ticks = [];
    if (cur.type === 'checklist') {
      cur.sections.forEach(function (s) { lines(s.items).forEach(function (x) { items.push({ t: x, done: false }); }); });
      Array.prototype.forEach.call($('preview').querySelectorAll('input[type=checkbox]'), function (c, i) { ticks[i] = c.checked; });
      var done = 0;
      items.forEach(function (it, i) { it.done = !!ticks[i]; if (it.done) done++; });
      return { items: items, total: items.length, done: done, progress: true };
    }
    lines(f('steps')).forEach(function (x) { items.push({ t: x, done: false }); });
    return { items: items, total: items.length, done: 0, progress: false };
  }
  $('covers').addEventListener('click', function () {
    if (!f('title')) return;
    window.LP23Covers.panel($('covers-slot'), { title: f('title'), label: TEMPLATES[cur.type].name, look: S.look, getItems: coverItems });
    $('covers-slot').scrollIntoView({ block: 'nearest' });
  });
  $('print').addEventListener('click', function () { window.print(); });
  $('dl').addEventListener('click', function () {
    if (!asText()) return;
    var o = { title: f('title') || 'My ' + TEMPLATES[cur.type].name.toLowerCase(), look: S.look, nhs: true };
    if (cur.type === 'checklist') {
      o.who = f('who');
      o.sections = cur.sections.map(function (s) { return { name: s.name.trim(), items: lines(s.items) }; })
        .filter(function (s) { return s.name || s.items.length; });
    } else {
      o.parts = [];
      [['problem', 'The problem'], ['story', 'My story']].forEach(function (p) { if (f(p[0])) o.parts.push({ h: p[1], p: f(p[0]) }); });
      var st = lines(f('steps')); if (st.length) o.parts.push({ h: 'Steps that worked for me', ol: st });
      [['skip', 'What I would skip'], ['takeaway', 'One-line takeaway']].forEach(function (p) { if (f(p[0])) o.parts.push({ h: p[1], p: f(p[0]) }); });
    }
    window.LP23Export.download(window.LP23Export.slug(o.title) + '.html', 'text/html', window.LP23Export.build(o));
  });

  /* backup and restore */
  function msg(t) { $('backup-msg').textContent = t; }
  $('backup').addEventListener('click', function () {
    var data = window.LP23Backup.build(S, window.LP23Backup.collect(canSave ? window.localStorage : { getItem: function () { return null; } }));
    window.LP23Export.download(window.LP23Backup.fileName(new Date()), 'application/json', JSON.stringify(data, null, 1) + '\n');
    msg('Saved a backup file to your downloads.');
  });
  $('restore').addEventListener('change', function () {
    var file = $('restore').files && $('restore').files[0];
    if (!file) return;
    var fr = new FileReader();
    fr.onload = function () {
      var r = window.LP23Backup.parse(String(fr.result), TOPICS.length);
      $('restore').value = '';
      if (r.error) { msg(r.error); return; }
      if (!window.confirm('Replace what is on this phone now with the backup? This cannot be undone.')) { msg('Nothing was changed.'); return; }
      if (!canSave || !window.LP23Backup.apply(r.data, window.localStorage)) { msg('This device cannot save, so nothing was restored.'); return; }
      S = Object.assign({ look: 'a', plan: {}, drafts: [], cur: null }, JSON.parse(window.localStorage.getItem(KEY)));
      cur = blank('post');
      renderAll();
      msg('Restored ' + S.drafts.length + ' draft' + (S.drafts.length === 1 ? '' : 's') + '.');
    };
    fr.onerror = function () { $('restore').value = ''; msg('That file could not be read. Nothing was changed.'); };
    fr.readAsText(file);
  });
  /* drafts */
  function renderDrafts() {
    var box = $('drafts'); box.textContent = '';
    if (!S.drafts.length) { box.appendChild(el('p', 'small empty', 'No drafts yet. They appear here once you type.')); return; }
    S.drafts.forEach(function (d) {
      var row = el('div', 'draft');
      var t = (d.fields.title || '').trim() || 'Untitled draft';
      row.appendChild(el('span', 't', t + ' (' + TEMPLATES[d.type].name + ')'));
      var open = el('button', 'btn alt', 'Open'); open.type = 'button';
      open.addEventListener('click', function () { coverMode = false; cur = d; S.cur = d.id; save(); renderAll(); window.scrollTo(0, 0); });
      var del = el('button', 'btn alt', 'Delete'); del.type = 'button';
      var armed = false, timer = null;
      del.addEventListener('click', function () {
        if (!armed) { armed = true; del.textContent = 'Tap again to delete'; timer = setTimeout(function () { armed = false; del.textContent = 'Delete'; }, 4000); return; }
        clearTimeout(timer);
        S.drafts = S.drafts.filter(function (x) { return x.id !== d.id; });
        if (cur.id === d.id) { cur = blank(cur.type); S.cur = null; }
        save(); renderAll();
      });
      row.appendChild(open); row.appendChild(del); box.appendChild(row);
    });
  }
  $('new').addEventListener('click', function () { coverMode = false; cur = blank(cur.type); S.cur = null; save(); renderAll(); });
  function renderAll() {
    renderLooks(); renderPlan(); renderPicker(); renderTabs();
    $('pick').hidden = coverMode; $('preview-card').hidden = coverMode;
    if (coverMode) { renderCoverMode(); } else { renderForm(); update(); }
    renderDrafts();
  }
  renderAll();
})();
