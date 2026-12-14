/* Back up and restore everything on this device: drafts, plan ticks, look, guide ticks. */
(function () {
  'use strict';
  var KEY = 'lp23-studio';
  var KIND = 'content-kit-backup';
  var TYPES = ['post', 'checklist', 'guide'];
  var LOOKS = ['a', 'b', 'c', 'd'];
  function isObj(x) { return x && typeof x === 'object' && !Array.isArray(x); }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function fileName(d) { return 'content-kit-backup-' + d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()) + '.json'; }
  function build(S, guides) {
    return { kind: KIND, version: 1, look: S.look, plan: S.plan, drafts: S.drafts, guides: guides || {} };
  }
  function strings(o) { return isObj(o) && Object.keys(o).every(function (k) { return typeof o[k] === 'string'; }); }
  function draftOk(d, nAreas) {
    return isObj(d) && typeof d.id === 'string' && TYPES.indexOf(d.type) >= 0 &&
      Number.isInteger(d.area) && d.area >= 0 && d.area < nAreas && strings(d.fields) &&
      Array.isArray(d.sections) && d.sections.every(function (s) { return isObj(s) && typeof s.name === 'string' && typeof s.items === 'string'; });
  }
  var RATED = ['ok', 'small', 'important', 'skipped'];
  function strList(a) { return Array.isArray(a) && a.every(function (x) { return typeof x === 'string'; }); }
  function outingOk(o) {
    return isObj(o) && typeof o.id === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) && typeof o.where === 'string' &&
      strList(o.ticked) && strList(o.forgot) && (o.rating === null || RATED.indexOf(o.rating) >= 0);
  }
  /* outings are optional: backups made before day-by-day have none */
  function outingsOk(a) { return a === undefined || (Array.isArray(a) && a.length <= 200 && a.every(outingOk)); }
  function guideOk(g) {
    if (!isObj(g) || !outingsOk(g.outings)) return false;
    return isObj(g) && isObj(g.ticks) && Object.keys(g.ticks).every(function (k) { return g.ticks[k] === true; }) &&
      isObj(g.added) && Object.keys(g.added).every(function (k) { return Array.isArray(g.added[k]) && g.added[k].every(function (x) { return typeof x === 'string'; }); }) &&
      typeof g.notes === 'string';
  }
  /* Returns an error message, or null when the shape is right. */
  function validate(o, nAreas) {
    var BAD = 'This is not a backup file from this page. Nothing was changed.';
    if (!isObj(o) || o.kind !== KIND || o.version !== 1) return BAD;
    if (LOOKS.indexOf(o.look) < 0) return BAD;
    if (!isObj(o.plan) || !Object.keys(o.plan).every(function (k) { return o.plan[k] === true; })) return BAD;
    if (!Array.isArray(o.drafts) || !o.drafts.every(function (d) { return draftOk(d, nAreas); })) return BAD;
    if (!isObj(o.guides) || !Object.keys(o.guides).every(function (k) { return LOOKS.indexOf(k) >= 0 && guideOk(o.guides[k]); })) return BAD;
    return null;
  }
  function parse(text, nAreas) {
    var o;
    try { o = JSON.parse(text); } catch { return { error: 'That file could not be read as a backup. Nothing was changed.' }; }
    var e = validate(o, nAreas);
    return e ? { error: e } : { data: o };
  }
  function collect(st) {
    var g = {};
    LOOKS.forEach(function (k) {
      try { var r = st.getItem('lp23-guide-' + k); if (r) g[k] = JSON.parse(r); } catch { /* skip */ }
    });
    return g;
  }
  /* Writes a validated backup into storage. Returns true if saved. */
  function apply(data, st) {
    try {
      var cur = {}; try { cur = JSON.parse(st.getItem(KEY)) || {}; } catch { cur = {}; }
      cur.look = data.look; cur.plan = data.plan; cur.drafts = data.drafts; cur.cur = null;
      st.setItem(KEY, JSON.stringify(cur));
      LOOKS.forEach(function (k) {
        if (data.guides[k]) st.setItem('lp23-guide-' + k, JSON.stringify(data.guides[k]));
        else st.removeItem('lp23-guide-' + k);
      });
      return true;
    } catch { return false; }
  }
  window.LP23Backup = { fileName: fileName, build: build, validate: validate, parse: parse, collect: collect, apply: apply };
})();
