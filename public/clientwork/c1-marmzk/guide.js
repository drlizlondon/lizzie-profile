/* Guide page logic: ticks, own items, notes. Saves on this device only. */
(function () {
  'use strict';
  var root = document.querySelector('[data-guide]');
  if (!root) return;
  var KEY = 'lp23-guide-' + root.getAttribute('data-guide');
  var state = { ticks: {}, added: {}, notes: '', outings: [] };
  var canSave = true;
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) state = Object.assign(state, JSON.parse(raw));
  } catch { canSave = false; }
  if (window.LP23Outings) window.LP23Outings.norm(state);
  var notice = document.getElementById('save-notice');
  function save() {
    if (!canSave) return;
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); }
    catch { canSave = false; showNotice(); }
  }
  function showNotice() { if (notice && !canSave) notice.hidden = false; }
  showNotice();

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function makeItem(id, text, removable, sectionId, idx) {
    var li = el('li', 'row');
    var label = el('label', 'item');
    var box = el('input');
    box.type = 'checkbox';
    box.setAttribute('data-id', id);
    box.checked = !!state.ticks[id];
    label.appendChild(box);
    label.appendChild(el('span', 'txt', text));
    li.appendChild(label);
    if (removable) {
      var rm = el('button', 'rm', 'Remove');
      rm.type = 'button';
      rm.setAttribute('aria-label', 'Remove ' + text);
      rm.addEventListener('click', function () {
        state.added[sectionId].splice(idx, 1);
        delete state.ticks[id];
        save(); renderAdded(sectionId); progress();
      });
      li.appendChild(rm);
    }
    return li;
  }
  function renderAdded(sectionId) {
    var ul = root.querySelector('[data-added="' + sectionId + '"]');
    ul.textContent = '';
    (state.added[sectionId] || []).forEach(function (t, i) {
      ul.appendChild(makeItem('add-' + sectionId + '-' + i + '-' + t, t, true, sectionId, i));
    });
  }
  function progress() {
    var boxes = root.querySelectorAll('input[type=checkbox][data-id]');
    var done = 0;
    boxes.forEach(function (b) { if (b.checked) done++; });
    var out = document.getElementById('progress-text');
    var bar = document.getElementById('progress-bar');
    out.textContent = done + ' of ' + boxes.length + ' packed';
    bar.style.width = boxes.length ? (done / boxes.length * 100).toFixed(0) + '%' : '0';
    bar.parentNode.setAttribute('aria-valuenow', String(done));
    bar.parentNode.setAttribute('aria-valuemax', String(boxes.length));
  }
  root.querySelectorAll('[data-section]').forEach(function (sec) {
    var sid = sec.getAttribute('data-section');
    sec.querySelectorAll('input[type=checkbox][data-id]').forEach(function (b) {
      b.checked = !!state.ticks[b.getAttribute('data-id')];
    });
    renderAdded(sid);
    var form = sec.querySelector('form');
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var inp = form.querySelector('input');
      var v = inp.value.trim();
      if (!v) return;
      (state.added[sid] = state.added[sid] || []).push(v);
      inp.value = '';
      save(); renderAdded(sid); progress();
    });
  });
  root.addEventListener('change', function (ev) {
    var t = ev.target;
    if (t && t.matches && t.matches('input[type=checkbox][data-id]')) {
      if (t.checked) state.ticks[t.getAttribute('data-id')] = true;
      else delete state.ticks[t.getAttribute('data-id')];
      save(); progress();
      if (outingsUi) outingsUi.onTick();
    }
  });
  var outingsUi = null;
  function tickedIds() {
    var ids = [];
    root.querySelectorAll('input[type=checkbox][data-id]').forEach(function (b) { if (b.checked) ids.push(b.getAttribute('data-id')); });
    return ids;
  }
  if (window.LP23Outings) {
    var holder = document.createElement('div');
    var firstSec = root.querySelector('[data-section]');
    firstSec.parentNode.insertBefore(holder, firstSec);
    var panelHolder = document.createElement('div');
    var nb = document.getElementById('notes');
    while (nb && nb.parentNode !== root) nb = nb.parentNode;
    root.insertBefore(panelHolder, nb || null);
    outingsUi = window.LP23Outings.ui({
      mount: holder, mountPanel: panelHolder, state: state, save: save,
      sections: function () {
        return Array.prototype.map.call(root.querySelectorAll('[data-section]'), function (sec) {
          return { id: sec.getAttribute('data-section'), name: sec.querySelector('h2').textContent, starters: function () {
            return Array.prototype.map.call(sec.querySelectorAll('.txt'), function (t) { return t.textContent; });
          } };
        });
      },
      ticked: tickedIds,
      clearTicks: function () {
        state.ticks = {};
        root.querySelectorAll('input[type=checkbox][data-id]').forEach(function (b) { b.checked = false; });
        progress();
      },
      refreshSection: function (sid) { renderAdded(sid); progress(); },
      highlight: function (sid, text) {
        var t = text.trim().toLowerCase();
        var sec = root.querySelector('[data-section="' + sid + '"]');
        if (!sec) return;
        Array.prototype.forEach.call(sec.querySelectorAll('.txt'), function (n) {
          if (n.textContent.trim().toLowerCase() !== t) return;
          var row = n.closest('.row') || n.parentNode;
          row.classList.add('o-flash');
          if (row.scrollIntoView) row.scrollIntoView({ block: 'center', behavior: 'smooth' });
          setTimeout(function () { row.classList.remove('o-flash'); }, 2500);
        });
      }
    });
  }
  var notes = document.getElementById('notes');
  notes.value = state.notes || '';
  notes.addEventListener('input', function () { state.notes = notes.value; save(); });
  progress();
  var dl = document.getElementById('dl'), pr = document.getElementById('print');
  var mine = document.getElementById('mine');
  if (mine) mine.addEventListener('click', function () { window.LP23Look.choose(root.getAttribute('data-guide'), document.getElementById('mylook-slot')); });
  var cv = document.getElementById('covers');
  if (cv) cv.addEventListener('click', function () {
    window.LP23Covers.panel(document.getElementById('covers-slot'), { title: root.querySelector('h1').textContent.replace(/\u00a0/g, ' ').trim(), label: 'Guide', look: root.getAttribute('data-guide') });
  });
  if (pr) pr.addEventListener('click', function () { window.print(); });
  if (dl) dl.addEventListener('click', function () {
    var secs = [];
    root.querySelectorAll('[data-section]').forEach(function (sec) {
      var items = [];
      sec.querySelectorAll('.txt').forEach(function (t) { items.push(t.textContent); });
      secs.push({ name: sec.querySelector('h2').textContent, items: items });
    });
    var title = root.querySelector('h1').textContent;
    var look = root.getAttribute('data-guide');
    window.LP23Export.download(window.LP23Export.slug(title) + '.html', 'text/html',
      window.LP23Export.build({ title: title, look: look, sections: secs, nhs: false, outings: true }));
  });
})();
