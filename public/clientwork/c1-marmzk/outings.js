/* Day by day: "Going out today", "How did it go?", "How you're doing".
   One implementation. The guide pages use it directly; export.js embeds its source
   (LP23Outings.source) so a downloaded guide works offline with the same code.
   Everything is on this device only. The numbers shown are counted from her own ratings. */
(function () {
  'use strict';
  function factory() {
    var CAP = 200;
    var SHOWN = 14;
    var RATINGS = { ok: 'Everything packed', small: 'Forgot something small', important: 'Forgot something important' };
    var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var DEFAULT_SECTION = 'before-you-go';
    function two(n) { return (n < 10 ? '0' : '') + n; }
    function isoDate(d) { return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); }
    function label(iso) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
      if (!m) return '';
      var d = new Date(+m[1], +m[2] - 1, +m[3]);
      return DAYS[d.getDay()] + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
    }
    function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
    function strs(a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string'; }); }
    function outingOk(o) {
      return isObj(o) && typeof o.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.where === 'string' &&
        strs(o.ticked) && strs(o.forgot) && (o.rating === null || o.rating === 'skipped' || RATINGS[o.rating] !== undefined);
    }
    /* Makes sure a saved guide state has an outings list. Old saves without one load fine. */
    function norm(state) {
      if (!isObj(state.ticks)) state.ticks = {};
      if (!isObj(state.added)) state.added = {};
      if (typeof state.notes !== 'string') state.notes = '';
      state.outings = Array.isArray(state.outings) ? state.outings.filter(outingOk).slice(-CAP) : [];
      return state;
    }
    function current(state, today) {
      for (var i = state.outings.length - 1; i >= 0; i--) {
        var o = state.outings[i];
        if (o.date === today && o.rating === null) return o;
      }
      return null;
    }
    /* The outing whose "How did it go?" card is shown: the oldest unrated one from an earlier day,
       otherwise today's. */
    function pending(state, today) {
      for (var i = 0; i < state.outings.length; i++) {
        var o = state.outings[i];
        if (o.rating === null && o.date < today) return o;
      }
      return current(state, today);
    }
    function find(state, id) {
      for (var i = 0; i < state.outings.length; i++) if (state.outings[i].id === id) return state.outings[i];
      return null;
    }
    function newId(state, today) {
      var n = 1;
      while (find(state, today + '-' + n)) n++;
      return today + '-' + n;
    }
    /* Starts an outing dated today. Returns {outing, created}. A second tap the same day shows the same outing.
       A new outing clears the ticks only; her own added items and notes stay. */
    function begin(state, today, where) {
      var cur = current(state, today);
      if (cur) return { outing: cur, created: false };
      var o = { id: newId(state, today), date: today, where: String(where || '').trim(), ticked: [], rating: null, forgot: [] };
      state.ticks = {};
      state.outings.push(o);
      if (state.outings.length > CAP) state.outings = state.outings.slice(-CAP);
      return { outing: o, created: true };
    }
    function setTicked(state, today, ids) {
      var cur = current(state, today);
      if (cur) cur.ticked = ids.slice();
      return cur;
    }
    function rate(state, id, rating) {
      var o = find(state, id);
      if (!o || (RATINGS[rating] === undefined && rating !== 'skipped')) return false;
      o.rating = rating;
      return true;
    }
    function has(list, text) {
      var t = text.trim().toLowerCase();
      return list.some(function (x) { return String(x).trim().toLowerCase() === t; });
    }
    /* Finds the section (any section) whose list already has this item, case-insensitive and trimmed.
       sections = [{id, name, items:[texts on the page]}]. Returns the section or null. */
    function locate(state, text, sections) {
      var t = String(text || '').trim();
      if (!t) return null;
      for (var i = 0; i < sections.length; i++) {
        if (has(sections[i].items || [], t) || has(state.added[sections[i].id] || [], t)) return sections[i];
      }
      return null;
    }
    /* Records what she forgot and, unless it is already on ANY section's list, adds it to sectionId.
       Returns 'added', 'exists' (already on a list: still counted as forgotten, not added again) or 'empty'. */
    function forget(state, id, text, sectionId, sections) {
      var o = find(state, id);
      var t = String(text || '').trim();
      if (!o || !t) return 'empty';
      o.forgot.push(t);
      if (locate(state, t, sections || [])) return 'exists';
      state.added[sectionId] = (state.added[sectionId] || []).concat([t]);
      return 'added';
    }
    /* Counts from her own ratings only. */
    function stats(state) {
      var dots = state.outings.slice(-SHOWN);
      var rated = 0, ok = 0;
      dots.forEach(function (o) {
        if (RATINGS[o.rating] === undefined) return;
        rated++;
        if (o.rating === 'ok') ok++;
      });
      var counts = {}, order = [];
      state.outings.forEach(function (o) {
        o.forgot.forEach(function (f) {
          var k = f.trim().toLowerCase();
          if (!k) return;
          if (!counts[k]) { counts[k] = { name: f.trim(), count: 0 }; order.push(k); }
          counts[k].count++;
        });
      });
      var forgotten = order.map(function (k) { return counts[k]; });
      forgotten.sort(function (a, b) { return b.count - a.count || (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1); });
      return { dots: dots, rated: rated, ok: ok, forgotten: forgotten.slice(0, 3) };
    }
    function dotLabel(o) {
      var r = RATINGS[o.rating] ? RATINGS[o.rating] : (o.rating === 'skipped' ? 'Not rated' : 'Not rated yet');
      return label(o.date) + (o.where ? ', ' + o.where : '') + ': ' + r;
    }

    var CSS = '.outings{margin:18px 0;text-align:left}.outings *{box-sizing:border-box}' +
      '.o-card{border:var(--o-border,1px solid currentColor);border-radius:var(--o-radius,0);background:var(--o-bg,transparent);padding:16px;margin:12px 0;box-shadow:var(--o-shadow,none)}' +
      '.o-card h2,.o-card h3{margin:0 0 6px;font-size:22px;border:0;background:none;padding:0;text-transform:none}' +
      '.o-card p{margin:0 0 8px}.o-date{font-size:14px;margin:0 0 8px}' +
      '.o-btn{display:block;width:100%;min-height:52px;margin:8px 0 0;padding:0 16px;font:inherit;font-size:18px;line-height:1.2;cursor:pointer;text-align:center;border:var(--o-btn-border,2px solid currentColor);border-radius:var(--o-btn-radius,var(--o-radius,0));background:var(--o-accent,currentColor);color:var(--o-on-accent,#fff);letter-spacing:normal;text-transform:none}' +
      '.o-btn.o-alt{background:transparent;color:inherit}' +
      '.o-btn.o-text{background:transparent;border-color:transparent;color:inherit;text-decoration:underline;min-height:44px;font-size:15px}' +
      '.o-field,.o-select{display:block;width:100%;min-height:48px;margin:8px 0 0;padding:0 12px;font:inherit;font-size:16px;color:inherit;background:var(--o-input,#fff);border:var(--o-input-border,1px solid currentColor);border-radius:var(--o-input-radius,0)}' +
      '.o-lab{display:block;font-size:14px;margin-top:8px}' +
      '.o-msg{margin:8px 0 0;font-size:15px}' +
      '.o-dots{display:flex;flex-wrap:wrap;margin:6px 0 4px}' +
      '.o-dot{width:36px;min-height:44px;padding:0;border:0;background:transparent;cursor:pointer;display:flex;align-items:center;justify-content:center;color:inherit;font:inherit}' +
      '.o-dot i{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal;font-weight:700;font-size:14px;line-height:1;border:2px solid currentColor}' +
      '.o-dot .ok{background:#2e7d4f;border-color:#2e7d4f;color:#fff}.o-dot .small{background:#e8a935;border-color:#e8a935;color:#2b1a00}.o-dot .important{background:#b3261e;border-color:#b3261e;color:#fff}' +
      '.o-dot .none{background:transparent;border-style:dashed;opacity:.7}' +
      '.o-dot:focus-visible,.o-btn:focus-visible{outline:3px solid currentColor;outline-offset:2px}' +
      '.o-big{font-size:18px;margin:6px 0}.o-list{margin:4px 0 0;padding-left:20px}' +
      '.o-flash{background:#ffe08a !important;outline:3px solid currentColor;outline-offset:2px;color:#2b1a00}@media print{.outings{display:none}}';

    /* host: {mount, state, save(), sections():[{id,name,starters():[text]}], ticked():[ids], clearTicks(), refreshSection(id), today?:()=>iso} */
    function ui(host) {
      var doc = document;
      if (!doc.getElementById('o-style')) {
        var st = doc.createElement('style');
        st.id = 'o-style'; st.textContent = CSS;
        doc.head.appendChild(st);
      }
      var state = host.state;
      var forgotId = null, openId = null, msg = '', picked = '', shownDot = '';
      var root = doc.createElement('div');
      root.className = 'outings';
      host.mount.appendChild(root);
      var panelRoot = root;
      if (host.mountPanel) { panelRoot = doc.createElement('div'); panelRoot.className = 'outings'; host.mountPanel.appendChild(panelRoot); }
      function today() { return host.today ? host.today() : isoDate(new Date()); }
      function el(tag, cls, text) {
        var n = doc.createElement(tag);
        if (cls) n.className = cls;
        if (text != null) n.textContent = text;
        return n;
      }
      function btn(text, cls, fn) {
        var b = el('button', 'o-btn ' + (cls || ''), text);
        b.type = 'button';
        b.addEventListener('click', fn);
        return b;
      }
      function goCard(cur) {
        var c = el('div', 'o-card');
        c.setAttribute('data-o', 'go');
        if (cur) {
          c.appendChild(el('h2', '', 'Out today'));
          c.appendChild(el('p', 'o-date', label(cur.date)));
          var wl = el('label', 'o-lab', 'Where to? (optional)');
          wl.setAttribute('for', 'o-where');
          var wi = el('input', 'o-field');
          wi.type = 'text'; wi.id = 'o-where'; wi.autocomplete = 'off'; wi.value = cur.where;
          wi.setAttribute('maxlength', '60');
          wi.addEventListener('input', function () { cur.where = wi.value.trim(); host.save(); });
          c.appendChild(wl); c.appendChild(wi);
          c.appendChild(el('p', 'o-msg', 'Tick things off as they go in the bag.'));
          return c;
        }
        c.appendChild(el('h2', '', 'Day by day'));
        c.appendChild(el('p', 'o-date', 'Today, ' + label(today())));
        c.appendChild(btn('Going out today', '', function () {
          var r = begin(state, today(), '');
          if (r.created) host.clearTicks();
          host.save(); render();
        }));
        return c;
      }
      function rateCard(o) {
        var c = el('div', 'o-card');
        c.setAttribute('data-o', 'rate');
        var isPast = o.date < today();
        if (o.rating !== null) {
          c.appendChild(el('h3', '', 'Logged: ' + RATINGS[o.rating]));
          var sub = el('p', 'o-date', label(o.date) + (o.where ? ' · ' + o.where : ''));
          c.appendChild(sub);
          if (o.rating !== 'ok') {
            var lab = el('label', 'o-lab', 'What did you forget?');
            lab.setAttribute('for', 'o-forgot');
            var inp = el('input', 'o-field');
            inp.type = 'text'; inp.id = 'o-forgot'; inp.autocomplete = 'off'; inp.value = '';
            inp.setAttribute('maxlength', '60');
            var secLab = el('label', 'o-lab', 'Add it to');
            secLab.setAttribute('for', 'o-section');
            var sel = el('select', 'o-select');
            sel.id = 'o-section';
            var secs = host.sections();
            if (!picked || !secs.some(function (s) { return s.id === picked; })) picked = secs.some(function (s) { return s.id === DEFAULT_SECTION; }) ? DEFAULT_SECTION : (secs[0] ? secs[0].id : '');
            secs.forEach(function (s) {
              var op = el('option', '', s.name);
              op.value = s.id;
              if (s.id === picked) op.selected = true;
              sel.appendChild(op);
            });
            sel.addEventListener('change', function () { picked = sel.value; });
            c.appendChild(lab); c.appendChild(inp); c.appendChild(secLab); c.appendChild(sel);
            c.appendChild(btn('Add to my list', '', function () {
              var sid = sel.value;
              var sec = secs.filter(function (s) { return s.id === sid; })[0];
              var all = secs.map(function (x) { return { id: x.id, name: x.name, items: x.starters() }; });
              var text = inp.value.trim();
              var r = forget(state, o.id, text, sid, all);
              if (r === 'empty') { msg = 'Type what you forgot first.'; render(); return; }
              picked = sid;
              var where = r === 'exists' ? locate(state, text, all) : null;
              msg = r === 'added' ? 'Added "' + text + '" to ' + (sec ? sec.name : 'your list') + '.' : '"' + text + '" is already on your list' + (where ? ' (' + where.name + ').' : '.');
              host.save(); host.refreshSection(sid); render();
              if (where && host.highlight) host.highlight(where.id, text);
            }));
            c.appendChild(btn('Done', 'o-alt', function () { forgotId = null; msg = ''; render(); }));
          } else {
            c.appendChild(btn('Done', 'o-alt', function () { forgotId = null; msg = ''; render(); }));
          }
          if (msg) { var m = el('p', 'o-msg', msg); m.setAttribute('role', 'status'); c.appendChild(m); }
          return c;
        }
        if (!isPast && openId !== o.id) {
          c.appendChild(btn('I\u2019m back: how did it go?', 'o-alt', function () { openId = o.id; render(); }));
          return c;
        }
        c.appendChild(el('h3', '', isPast ? 'How did ' + label(o.date) + ' go?' : 'How did it go?'));
        c.appendChild(el('p', 'o-date', isPast ? 'You went out and did not rate it.' : 'After you’re back'));
        Object.keys(RATINGS).forEach(function (k) {
          var b = btn(RATINGS[k], k === 'ok' ? '' : 'o-alt', function () {
            rate(state, o.id, k);
            forgotId = o.id; msg = '';
            host.save(); render();
          });
          b.setAttribute('data-rate', k);
          c.appendChild(b);
        });
        if (isPast) c.appendChild(btn('Skip this one', 'o-text', function () { rate(state, o.id, 'skipped'); host.save(); render(); }));
        return c;
      }
      function panel() {
        var c = el('div', 'o-card');
        c.setAttribute('data-o', 'panel');
        c.appendChild(el('h3', '', 'How you’re doing'));
        var s = stats(state);
        if (!s.dots.length) { c.appendChild(el('p', '', 'Your outings will show here.')); return c; }
        var row = el('div', 'o-dots');
        row.setAttribute('role', 'list');
        s.dots.forEach(function (o) {
          var kind = RATINGS[o.rating] ? o.rating : 'none';
          var b = el('button', 'o-dot');
          b.type = 'button'; b.setAttribute('role', 'listitem');
          b.setAttribute('aria-label', dotLabel(o));
          b.title = dotLabel(o);
          b.appendChild(el('i', kind, kind === 'ok' ? '✓' : kind === 'small' ? '!' : kind === 'important' ? '!!' : ''));
          b.addEventListener('click', function () { shownDot = dotLabel(o); var t = c.querySelector('.o-which'); if (t) t.textContent = shownDot; });
          row.appendChild(b);
        });
        c.appendChild(row);
        var which = el('p', 'o-date o-which', shownDot);
        which.setAttribute('aria-live', 'polite');
        c.appendChild(which);
        if (s.rated) {
          var big = el('p', 'o-big', s.ok + ' of the last ' + s.rated + (s.rated === 1 ? ' outing' : ' outings') + ': everything packed');
          big.setAttribute('data-o', 'summary');
          c.appendChild(big);
        } else {
          c.appendChild(el('p', '', 'Rate an outing to see how you’re doing.'));
        }
        if (s.forgotten.length) {
          c.appendChild(el('p', '', 'Most often forgotten'));
          var ul = el('ul', 'o-list');
          s.forgotten.forEach(function (f) { ul.appendChild(el('li', '', f.name + (f.count > 1 ? ' (' + f.count + ')' : ''))); });
          c.appendChild(ul);
        }
        return c;
      }
      function render() {
        root.textContent = '';
        if (panelRoot !== root) panelRoot.textContent = '';
        var t = today();
        var cur = current(state, t);
        var target = forgotId ? find(state, forgotId) : pending(state, t);
        root.appendChild(goCard(cur));
        if (target) root.appendChild(rateCard(target));
        panelRoot.appendChild(panel());
      }
      render();
      return {
        render: render,
        /* call when a tick changes: the outing in progress remembers what was packed */
        onTick: function () {
          if (setTicked(state, today(), host.ticked())) host.save();
        }
      };
    }
    return {
      CAP: CAP, RATINGS: RATINGS, label: label, isoDate: isoDate, norm: norm, outingOk: outingOk, current: current, pending: pending,
      locate: locate, begin: begin, setTicked: setTicked, rate: rate, forget: forget, stats: stats, ui: ui
    };
  }
  var api = factory();
  api.source = '(' + factory.toString() + ')()';
  window.LP23Outings = api;
})();
