/* Builds ONE self-contained interactive HTML file of a finished piece.
   No remote assets, no footer, no link back to this site. */
(function () {
  'use strict';
  var NHS1 = 'https://www.nhs.uk/baby/caring-for-a-newborn/reduce-the-risk-of-sudden-infant-death-syndrome/';
  var NHS2 = 'https://www.nhs.uk/baby/breastfeeding-and-bottle-feeding/';
  var LOOKS = {
    a: 'body{background:#f8f5ee;color:#141210;font-family:"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif}h1{font-family:Didot,"Bodoni 72","Playfair Display",Georgia,serif;font-weight:400;font-size:46px;line-height:1;letter-spacing:-.02em;border-top:1px solid #141210;padding-top:14px}h2,h3{font-family:Didot,"Bodoni 72","Playfair Display",Georgia,serif;font-weight:400;font-style:italic;font-size:26px;border-top:1px solid #141210;padding-top:10px}.item input{accent-color:#6b1f2a}textarea{border:0;border-bottom:1px solid #141210;background:transparent}a{color:#6b1f2a}',
    b: 'body{background:#fff;color:#111;font-family:system-ui,-apple-system,Arial,sans-serif}h1{font-weight:900;font-size:38px;text-transform:uppercase;background:#2b4bff;color:#fff;padding:14px;border-bottom:4px solid #111}h2,h3{font-weight:900;text-transform:uppercase;background:#ffd23f;padding:6px 10px;border:3px solid #111}.item input{accent-color:#111}textarea{border:3px solid #111}a{color:#2b4bff}',
    c: 'body{background:#fdf4f9;color:#4a3b57;font-family:ui-rounded,"Trebuchet MS",system-ui,sans-serif}h1{font-size:30px;background:linear-gradient(135deg,#e9dcff,#ffe3ee 60%,#d9f5e8);border-radius:24px;padding:16px}h2,h3{font-family:"Bradley Hand","Segoe Print","Comic Sans MS",cursive;color:#8b5fbf}.item input{accent-color:#8b5fbf}textarea{border:2px solid #d9c6ee;border-radius:16px;background:#fff}a{color:#8b5fbf}',
    d: 'body{background:#fbf3ea;color:#4a2f2c;font-family:"Avenir Next",Avenir,"Helvetica Neue",Helvetica,Arial,sans-serif}h1{font-family:Baskerville,"Hoefler Text","Palatino Linotype",Palatino,Georgia,serif;font-weight:400;font-size:32px;line-height:1.1;text-align:center;padding-top:6px}h1:before{content:"\\2661";display:block;color:#c4776c;font-size:28px;line-height:1.2}h1 .s{display:block;font-family:"Snell Roundhand","Brush Script MT","Segoe Script",cursive;font-size:54px;color:#c4776c;line-height:1.05}h2,h3{font-family:Baskerville,Georgia,serif;font-weight:400;font-style:italic;color:#a85a50}.item input{accent-color:#c4776c}textarea{border:1px solid #ecd5cc;border-radius:14px;background:#fff}a{color:#a85a50}'
  };
  var BASE = '*{box-sizing:border-box}body{margin:0;line-height:1.5}main{max-width:620px;margin:0 auto;padding:20px 16px 40px}h1{margin:0 0 12px}h2,h3{margin:20px 0 6px}ul,ol{margin:0;padding-left:22px}ul.cl{list-style:none;padding:0}.item{display:flex;align-items:center;gap:12px;min-height:44px;cursor:pointer}.item input{width:26px;height:26px;margin:0}textarea{width:100%;min-height:110px;padding:10px;font:inherit;font-size:16px}p{white-space:pre-wrap;margin:0 0 8px}button{min-height:44px;font:inherit;padding:0 16px;margin-top:12px}.nhs{font-size:14px;margin-top:20px}@media print{body{background:#fff;color:#000}button,textarea{display:none}.item input{appearance:none;-webkit-appearance:none;width:16px;height:16px;border:2px solid #000;border-radius:0}h1{background:none;color:#000;border:0;padding:0}h2,h3{background:none;border:0;color:#000}}';
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function slug(t) {
    var s = String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    return s || 'my-piece';
  }
  function titleHtml(o) {
    var t = String(o.title || 'My piece');
    if (o.look !== 'd') return esc(t);
    var m = t.match(/^(\S+)(\s+[\s\S]*)?$/);
    return m && m[2] ? '<span class="s">' + esc(m[1]) + '</span>' + esc(m[2]) : esc(t);
  }
  /* opts: {title, look, who, sections:[{name, items:[]}], parts:[{h, p, ol:[]}], nhs:bool} */
  function build(o) {
    var key = 'piece-' + slug(o.title);
    var n = 0, body = '';
    if (o.who) body += '<p>For: ' + esc(o.who) + '</p>';
    (o.sections || []).forEach(function (s) {
      if (s.name) body += '<h2>' + esc(s.name) + '</h2>';
      body += '<ul class="cl">' + s.items.map(function (it) {
        return '<li><label class="item"><input type="checkbox" data-i="' + (n++) + '"><span>' + esc(it) + '</span></label></li>';
      }).join('') + '</ul>';
    });
    (o.parts || []).forEach(function (p) {
      if (p.h) body += '<h2>' + esc(p.h) + '</h2>';
      if (p.p) body += '<p>' + esc(p.p) + '</p>';
      if (p.ol) body += '<ol>' + p.ol.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
    });
    body += '<h2>Notes</h2><textarea id="notes" aria-label="Notes"></textarea>';
    body += '<button type="button" onclick="window.print()">Print or save as PDF</button>';
    if (o.nhs) body += '<p class="nhs">For safe sleep and feeding guidance, see the NHS: <a href="' + NHS1 + '">safe sleep</a> and <a href="' + NHS2 + '">feeding</a>.</p>';
    var js = '(function(){var K=' + JSON.stringify(key) + ',st={t:{},n:""};try{var r=localStorage.getItem(K);if(r)st=JSON.parse(r)}catch(e){}' +
      'function sv(){try{localStorage.setItem(K,JSON.stringify(st))}catch(e){}}' +
      'var bx=document.querySelectorAll("input[data-i]");bx.forEach(function(b){b.checked=!!st.t[b.getAttribute("data-i")];b.addEventListener("change",function(){if(b.checked)st.t[b.getAttribute("data-i")]=1;else delete st.t[b.getAttribute("data-i")];sv()})});' +
      'var nt=document.getElementById("notes");nt.value=st.n||"";nt.addEventListener("input",function(){st.n=nt.value;sv()})})();';
    return '<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' +
      esc(o.title || 'My piece') + '</title><style>' + BASE + (LOOKS[o.look] || LOOKS.a) + '</style></head><body><main><h1>' +
      titleHtml(o) + '</h1>' + body + '</main><script>' + js + '</' + 'script></body></html>\n';
  }
  function download(name, mime, text) {
    var blob = new Blob([text], { type: mime + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }
  window.LP23Export = { build: build, download: download, slug: slug };
})();
