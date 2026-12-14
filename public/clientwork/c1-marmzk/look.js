/* "This is my look": saves the choice in the studio's own storage key. */
(function () {
  'use strict';
  var KEY = 'lp23-studio';
  var NAMES = { a: 'Editorial', b: 'Bold', c: 'Soft', d: 'Mum life' };
  function read(st) {
    try { var r = st.getItem(KEY); return r ? JSON.parse(r) : {}; } catch { return null; }
  }
  /* Returns true when the choice was saved on this device. */
  function pick(look, st) {
    if (!NAMES[look]) return false;
    var cur = read(st);
    if (cur === null || typeof cur !== 'object') return false;
    cur.look = look; cur.picked = true;
    try { st.setItem(KEY, JSON.stringify(cur)); return true; } catch { return false; }
  }
  function picked(st) {
    var cur = read(st);
    return cur && cur.picked && NAMES[cur.look] ? cur.look : null;
  }
  function line(look) { return 'I picked ' + NAMES[look]; }
  function store() { try { return window.localStorage; } catch { return null; } }
  function panel(slot, look, saved) {
    var old = slot.querySelector('.mylook-panel');
    if (old) old.remove();
    var d = document.createElement('div');
    d.className = 'mylook-panel'; d.setAttribute('role', 'status');
    d.style.cssText = 'border:1px solid currentColor;padding:14px 16px;margin:14px 0;background:transparent;border-radius:0;text-align:left';
    var h = document.createElement('p');
    h.style.cssText = 'margin:0 0 6px;font-weight:700;font-size:18px';
    h.textContent = 'Your look: ' + NAMES[look];
    var s = document.createElement('p');
    s.style.cssText = 'margin:0 0 8px;font-size:14px';
    s.textContent = saved ? 'Send Lizzie this line:' : 'This device could not save your choice. Send Lizzie this line:';
    var q = document.createElement('p');
    q.style.cssText = 'margin:0 0 10px;font-size:16px;font-style:italic';
    q.textContent = line(look);
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Copy';
    b.style.cssText = 'min-height:48px;min-width:96px;padding:0 16px;font:inherit;font-size:16px;cursor:pointer;border:1px solid currentColor;background:transparent;color:inherit;border-radius:0';
    var m = document.createElement('span'); m.style.cssText = 'margin-left:10px;font-size:13px';
    b.addEventListener('click', function () {
      var ok = function () { m.textContent = 'Copied'; };
      var fb = function () {
        var t = document.createElement('textarea'); t.value = line(look); t.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(t); t.focus(); t.select();
        var good = false; try { good = document.execCommand('copy'); } catch { good = false; }
        document.body.removeChild(t); m.textContent = good ? 'Copied' : 'Could not copy';
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(line(look)).then(ok, fb); else fb();
    });
    d.appendChild(h); d.appendChild(s); d.appendChild(q); d.appendChild(b); d.appendChild(m);
    slot.appendChild(d);
    if (d.scrollIntoView) d.scrollIntoView({ block: 'nearest' });
  }
  function choose(look, slot) {
    var st = store();
    panel(slot, look, !!st && pick(look, st));
    document.dispatchEvent(new CustomEvent('lp23-look-picked', { detail: look }));
  }
  window.LP23Look = { NAMES: NAMES, pick: pick, picked: picked, line: line, panel: panel, choose: choose, store: store };
})();
