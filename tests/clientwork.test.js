import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const DIR = new URL('../public/clientwork/c1-marmzk/', import.meta.url).pathname;
const ROOT = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(join(DIR, f), 'utf8');
const PAGES = ['index.html', 'version-a.html', 'version-b.html', 'version-c.html', 'version-d.html', 'studio.html'];

// Her list, word for word (from the LP-23 spec, "Client material").
const EXPECTED = [
  ['Daily routines', ['How to organise a day with two children under two.', 'How to manage feeding times.', 'How to plan nap times.', 'What to do when both babies need attention at the same time.', 'How to get things done around the house.']],
  ['Feeding and sleeping', ['Feeding the younger baby while the older child is occupied or asleep.', 'Managing different feeding schedules.', 'How to handle bedtime with two little ones.', 'What happens when both children cry at the same time.']],
  ['Going out with two babies', ['What to pack when leaving the house.', "Must-have items in a mum's bag.", 'Choosing a suitable double pram or stroller.', 'How to manage shopping trips and appointments.']],
  ['Things worth buying', ['Essential baby products for two under two.', 'Items that make motherhood easier.', 'Things I wish I had bought earlier.', 'Products that are not really necessary.']],
  ['Motherhood and self-care', ['Finding time to shower, eat and rest.', 'Managing exhaustion.', 'Looking after yourself while caring for two little ones.', 'Balancing motherhood with personal goals.']],
  ['The financial aspect', ['Affordable baby essentials.', 'Budgeting for two little children.', 'Legitimate ways mothers can make money from home.']],
  ['Real-life experiences', ['The beautiful and difficult sides of having two under two.', 'Things nobody told me about having two babies so close in age.', 'Funny and relatable motherhood moments.', 'Things I am still learning as a mother.']],
];

function load(file) {
  const ctx = { window: {}, document: {}, URL, Blob, URLSearchParams };
  vm.createContext(ctx);
  vm.runInContext(read(file), ctx);
  return ctx.window;
}

test('A1: every page has the robots meta, and the header exists', () => {
  for (const p of PAGES) assert.match(read(p), /<meta name="robots" content="noindex,nofollow">/, p);
  const v = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8'));
  const h = v.headers.find((x) => x.source === '/clientwork/(.*)');
  assert.ok(h);
  assert.equal(h.headers[0].key, 'X-Robots-Tag');
});

test('A1: nothing outside public/clientwork mentions clientwork except vercel.json', () => {
  const hits = [];
  const skip = new Set(['node_modules', '.git', 'dist', 'tests', 'clientwork']);
  (function walk(d) {
    for (const n of readdirSync(d)) {
      if (skip.has(n)) continue;
      const f = join(d, n);
      if (statSync(f).isDirectory()) { walk(f); continue; }
      if (!/\.(html|js|json|css|xml|txt|md|ts)$/.test(n)) continue;
      if (/clientwork/i.test(readFileSync(f, 'utf8'))) hits.push(f.replace(ROOT, ''));
    }
  })(ROOT);
  assert.deepEqual(hits, ['vercel.json']);
});

test('A6: topic picker matches the client list word for word', () => {
  const got = load('topics.js').LP23_TOPICS.map((t) => [t.area, t.subs]);
  assert.deepEqual(JSON.parse(JSON.stringify(got)), EXPECTED);
});

test('G1/A9: blank export has empty title-less body and no site link or remote asset', () => {
  const E = load('export.js').LP23Export;
  const blank = E.build({ title: '', look: 'a', sections: [], parts: [], nhs: true });
  assert.ok(!/drlizlondon|Dr Liz|Prepared by/i.test(blank));
  assert.ok(blank.includes('nhs.uk/baby/caring-for-a-newborn'));
  assert.equal(E.slug(''), 'my-piece');
});

test('A9: downloaded file for each look is self-contained', () => {
  const E = load('export.js').LP23Export;
  for (const look of ['a', 'b', 'c', 'd']) {
    const html = E.build({ title: 'My <list>', look, who: 'someone', nhs: true,
      sections: [{ name: 'One', items: ['x', 'y'] }], parts: [{ h: 'H', p: 'p', ol: ['s'] }] });
    assert.ok(!/drlizlondon/i.test(html));
    assert.ok(!/<link|<img|src=|@import|url\(/i.test(html.replace(/<script>[\s\S]*<\/script>/, '')));
    const urls = html.match(/https?:\/\/[^"'\s<)]+/g) || [];
    for (const u of urls) assert.ok(u.startsWith('https://www.nhs.uk/baby/'), u);
    assert.ok(html.includes('localStorage') && html.includes('type="checkbox"') && html.includes('id="notes"'));
    assert.ok(html.includes('My &lt;list&gt;'));
    assert.ok(html.includes('@media print'));
  }
  assert.equal(E.slug('Out & about: 2 under 2!'), 'out-about-2-under-2');
});

test('G6: pages carry no sample answers or advice (placeholders are questions)', () => {
  const s = read('studio.js');
  for (const m of s.matchAll(/'(?:text|area)', '([^']+)'/g)) assert.match(m[1], /[?.]$/);
  assert.ok(!/placeholder\s*=\s*'[^']*\b(should|always|never)\b/i.test(s));
});

function fakeStorage(init = {}, { blocked = false } = {}) {
  const m = { ...init };
  return {
    getItem: (k) => { if (blocked) throw new Error('blocked'); return k in m ? m[k] : null; },
    setItem: (k, v) => { if (blocked) throw new Error('blocked'); m[k] = String(v); },
    removeItem: (k) => { delete m[k]; },
    dump: () => ({ ...m }),
    clear: () => { for (const k of Object.keys(m)) delete m[k]; },
  };
}

test('My look: saves in the studio key, keeps drafts, and says the line to send', () => {
  const L = load('look.js').LP23Look;
  const st = fakeStorage({ 'lp23-studio': JSON.stringify({ look: 'a', drafts: [{ id: 'd1' }], plan: { '0-post': true } }) });
  assert.equal(L.picked(st), null);
  assert.equal(L.pick('b', st), true);
  const saved = JSON.parse(st.getItem('lp23-studio'));
  assert.equal(saved.look, 'b');
  assert.equal(saved.picked, true);
  assert.deepEqual(JSON.parse(JSON.stringify(saved.drafts)), [{ id: 'd1' }]);
  assert.equal(L.picked(st), 'b');
  assert.equal(L.line('a'), 'I picked Editorial');
  assert.equal(L.line('b'), 'I picked Bold');
  assert.equal(L.line('c'), 'I picked Soft');
  assert.equal(L.line('d'), 'I picked Mum life');
  assert.equal(L.pick('z', st), false);
  assert.equal(L.pick('a', fakeStorage({}, { blocked: true })), false);
  assert.equal(L.pick('c', fakeStorage()), true);
});

test('Studio, index and versions wire the look choice', () => {
  for (const p of ['version-a.html', 'version-b.html', 'version-c.html', 'version-d.html']) assert.match(read(p), /id="mine"[^>]*>This is my look</);
  assert.equal((read('index.html').match(/>This is my look</g) || []).length, 4);
  assert.match(read('index.html'), /Your content kit\./);
  assert.match(read('index.html'), /1\. Pick the look you love\. 2\. Add your content, one piece at a time\. Everything saves on this phone\./);
  for (const p of ['index.html', 'version-a.html', 'version-b.html', 'version-c.html', 'version-d.html']) assert.ok(!/Version [ABCD]/.test(read(p)), p);
  assert.match(read('studio.js'), /\['a', 'Editorial'\], \['b', 'Bold'\], \['c', 'Soft'\], \['d', 'Mum life'\]/);
});

const SAMPLE_STUDIO = {
  look: 'c', picked: true, cur: 'd2',
  plan: { '0-post': true, '2-guide': true },
  drafts: [
    { id: 'd1', type: 'post', area: 1, fields: { title: 't', hook: 'h' }, sections: [{ name: '', items: '' }], inList: false },
    { id: 'd2', type: 'checklist', area: 2, fields: { title: 'x' }, sections: [{ name: 'Bag', items: 'one\ntwo' }], inList: false },
  ],
};
const SAMPLE_GUIDE = { ticks: { 'pram-0': true }, added: { pram: ['hat'] }, notes: 'n' };

test('Backup: round trip (backup, clear, restore) equals the original', () => {
  const B = load('backup.js').LP23Backup;
  const st = fakeStorage({ 'lp23-studio': JSON.stringify(SAMPLE_STUDIO), 'lp23-guide-b': JSON.stringify(SAMPLE_GUIDE) });
  const file = JSON.stringify(B.build(SAMPLE_STUDIO, B.collect(st)));
  st.clear();
  const r = B.parse(file, 7);
  assert.ok(r.data, r.error);
  assert.equal(B.apply(r.data, st), true);
  const back = JSON.parse(st.getItem('lp23-studio'));
  assert.equal(back.look, SAMPLE_STUDIO.look);
  assert.deepEqual(JSON.parse(JSON.stringify(back.plan)), SAMPLE_STUDIO.plan);
  assert.deepEqual(JSON.parse(JSON.stringify(back.drafts)), SAMPLE_STUDIO.drafts);
  assert.deepEqual(JSON.parse(st.getItem('lp23-guide-b')), SAMPLE_GUIDE);
  assert.equal(st.getItem('lp23-guide-a'), null);
});

test('Backup: file name uses the local date', () => {
  const B = load('backup.js').LP23Backup;
  assert.equal(B.fileName(new Date(2026, 11, 5, 23, 59)), 'content-kit-backup-2026-12-05.json');
});

test('Backup: malformed files are rejected with a plain message', () => {
  const B = load('backup.js').LP23Backup;
  const good = B.build(SAMPLE_STUDIO, {});
  const clone = () => JSON.parse(JSON.stringify(good));
  const bad = [];
  bad.push('not json at all');
  bad.push('[]');
  bad.push('null');
  let o = clone(); o.kind = 'other'; bad.push(JSON.stringify(o));
  o = clone(); o.look = 'z'; bad.push(JSON.stringify(o));
  o = clone(); o.drafts = 'x'; bad.push(JSON.stringify(o));
  o = clone(); o.drafts[0].type = 'novel'; bad.push(JSON.stringify(o));
  o = clone(); o.drafts[0].area = 99; bad.push(JSON.stringify(o));
  o = clone(); o.drafts[0].fields.title = 5; bad.push(JSON.stringify(o));
  o = clone(); o.plan = { x: 'yes' }; bad.push(JSON.stringify(o));
  o = clone(); o.guides = { q: {} }; bad.push(JSON.stringify(o));
  for (const t of bad) {
    const r = B.parse(t, 7);
    assert.ok(r.error && !r.data, t);
    assert.match(r.error, /Nothing was changed\./);
  }
  assert.ok(B.parse(JSON.stringify(good), 7).data);
});

const fakeMeasure = (t, s) => t.length * s * 0.5;

const TITLES = ['x', 'Leaving the house with two under two', 'Leaving the house with two under two and what to pack in the bag today ok', 'word '.repeat(24).trim(), 'A'.repeat(60), 'Supercalifragilisticexpialidocious and more'];

test('Covers: 4 styles x 2 sizes x 2 pictures x 6 titles keep title within 3 lines and everything inside the safe area', () => {
  const C = load('covers.js').LP23Covers;
  assert.deepEqual(JSON.parse(JSON.stringify(C.STYLE_ORDER)), ['a', 'b', 'c', 'd']);
  let n = 0;
  for (const look of C.STYLE_ORDER) for (const kind of ['post', 'story']) {
    const Z = C.SIZES[kind];
    for (const t of TITLES) for (const photo of [false, true]) for (const sub of ['', 'long subtitle '.repeat(20)]) for (const extras of [false, true]) {
      const P = C.plan(kind, { title: t, subtitle: sub, handle: extras ? '@a' : '', photo, script: look === 'd', center: look === 'd',
        badge: extras ? 'By a mum of two under two' : '', chip: extras ? 'Tick it off on your phone' : '' }, fakeMeasure, fakeMeasure, fakeMeasure, fakeMeasure);
      n++;
      const tag = `${look} ${kind} ${t.slice(0, 12)} photo=${photo}`;
      assert.ok(P.title.lines.length >= 1 && P.title.lines.length <= 3, tag + ' lines ' + P.title.lines.length);
      assert.ok(C.MAX_TITLE_LINES === 3);
      P.title.lines.forEach((l, i) => assert.ok(fakeMeasure(l, P.title.sizes[i]) <= Z.w - 2 * Z.side + 1e-6, tag + ' width'));
      P.sub.lines.forEach((l) => assert.ok(fakeMeasure(l, P.sub.size) <= Z.w - 2 * Z.side, tag + ' sub width'));
      assert.ok(P.titleY >= Z.top, tag + ' title top');
      const bottom = P.titleY + P.title.height + (P.sub.lines.length ? P.sub.height + 40 : 0);
      assert.ok(bottom <= P.titleZoneBottom + 1e-6, `${tag} bottom ${bottom} > ${P.titleZoneBottom}`);
      assert.ok(P.titleZoneBottom <= Z.bottom);
      assert.ok(P.labelY >= Z.top && P.handleY <= Z.bottom);
      if (P.chip) {
        assert.ok(P.chip.x >= Z.side && P.chip.x + P.chip.w <= Z.w - Z.side, tag + ' chip x');
        assert.ok(P.chip.y >= Z.top && P.chip.y + P.chip.h <= Z.bottom, tag + ' chip y');
      }
      if (P.badge) {
        assert.ok(P.badge.cx - P.badge.r >= Z.side && P.badge.cx + P.badge.r <= Z.w - Z.side, tag + ' badge x');
        assert.ok(P.badge.cy - P.badge.r >= Z.top && P.badge.cy + P.badge.r <= Z.bottom, tag + ' badge y');
        assert.ok(P.badge.text.lines.length <= 4);
      }
      assert.equal(!!P.phone, !photo);
      if (P.phone) assert.ok(P.phone.y >= P.titleZoneBottom);
    }
  }
  assert.equal(n, 4 * 2 * 6 * 2 * 2 * 2);
  assert.equal(C.SIZES.story.top, 260);
  assert.equal(C.SIZES.story.bottom, 1660);
  assert.equal(C.SIZES.story.side, 64);
  const small = C.layout({ text: 'Hi', maxW: 900, maxH: 500, maxSize: 150, minSize: 40, measure: fakeMeasure });
  const big = C.layout({ text: 'Leaving the house with two under two', maxW: 952, maxH: 500, maxSize: 150, minSize: 40, measure: fakeMeasure });
  assert.ok(big.size < small.size, 'long titles shrink');
  assert.deepEqual(JSON.parse(JSON.stringify(C.layout({ text: '   ', maxW: 900, maxH: 500, maxSize: 150, minSize: 40, measure: fakeMeasure }))).lines, []);
  const tr = C.layout({ text: 'word '.repeat(200), maxW: 952, maxH: 800, maxSize: 150, minSize: 40, measure: fakeMeasure });
  assert.equal(tr.truncated, true);
});

// An average serif is about 0.46 em per character; the real fonts are measured in the browser check.
const serifMeasure = (t, s) => t.length * s * 0.46;

test('Covers: the sample title stays readable at 200 px wide (cap height at least 14 px)', () => {
  const C = load('covers.js').LP23Covers;
  for (const look of C.STYLE_ORDER) for (const kind of ['post', 'story']) for (const photo of [false, true]) {
    const P = C.plan(kind, { title: 'Leaving the house with two under two', photo, script: look === 'd', center: look === 'd' }, serifMeasure, serifMeasure, serifMeasure, serifMeasure);
    const cap = P.title.size * 0.7 * (200 / C.SIZES[kind].w);
    assert.ok(cap >= 14, `${look} ${kind} photo=${photo} size ${P.title.size} cap ${cap.toFixed(1)}`);
  }
});

test('Covers: badge and chip default to none; "{n} items" uses the real count', () => {
  const C = load('covers.js').LP23Covers;
  const ch = C.badgeChoices(7, true).map((x) => x.t);
  assert.equal(C.badgeChoices(7, true)[0].v, '');
  assert.ok(ch.includes('7 items to tick'));
  assert.ok(C.badgeChoices(1, true).map((x) => x.t).includes('1 item to tick'));
  assert.ok(C.badgeChoices(5, false).map((x) => x.t).includes('5 steps'));
  assert.ok(!C.badgeChoices(0, true).some((x) => /item|step/.test(x.t)), 'no count option for an empty list');
  assert.ok(C.badgeChoices(3, true).map((x) => x.t).includes('By a mum of two under two'));
  const P = C.plan('post', { title: 'Hello there', photo: false }, fakeMeasure);
  assert.equal(P.badge, null);
  assert.equal(P.chip, null);
  assert.equal(P.handle, '');
  const src = read('covers.js');
  assert.match(src, /\[\{ v: '', t: 'None' \}\]\.concat\(CHIP_OPTIONS/);
  assert.match(src, /var out = \[\{ v: '', t: 'None' \}\]/);
});

test('G6: cover code never touches the network; a photo is read on the device only', () => {
  const src = read('covers.js');
  assert.ok(!/fetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|https?:\/\//i.test(src));
  assert.ok(/createImageBitmap/.test(src) && /FileReader/.test(src));
  assert.equal((src.match(/\.src\s*=/g) || []).length, 1);
  assert.ok(src.includes('im.src = String(fr.result)'));
  assert.ok(!/localStorage|sessionStorage/.test(src));
});

test('Covers: blank title disables Make covers; nothing is pre-filled', () => {
  const s = read('studio.js');
  assert.match(s, /\$\('covers'\)\.disabled = !f\('title'\)/);
  const c = read('covers.js');
  assert.match(c, /i\.value = ''/);
  assert.ok(!/Dr Liz|drlizlondon/i.test(c));
  assert.match(c, /e\.g\. what's inside/);
});

test('Mum life is a full fourth look: page, index card, studio, backup, download, cover default', () => {
  const d = read('version-d.html');
  assert.match(d, /data-guide="d"/);
  for (const id of ['dl', 'print', 'mine', 'covers', 'notes', 'progress-bar']) assert.ok(d.includes('id="' + id + '"'), id);
  assert.ok(d.includes('type="submit">Add<') && d.includes('class="scr"') && d.includes('class="heart"'));
  assert.ok(!/<link|<img|@import|url\(|https?:/i.test(d), 'version-d is self-contained');
  const idx = read('index.html');
  assert.match(idx, /data-look="d"[\s\S]*<iframe src="version-d.html"/);
  assert.match(idx, /<h2>Mum life</);
  assert.match(read('studio.html'), /body\[data-look=d\]\{/);
  assert.match(read('studio.js'), /\/\^\[abcd\]\$\//);
  const B = load('backup.js').LP23Backup;
  const st = { look: 'd', plan: {}, drafts: [] };
  assert.ok(B.parse(JSON.stringify(B.build(st, { d: { ticks: { 'pram-0': true }, added: {}, notes: '' } })), 7).data);
  const E = load('export.js').LP23Export;
  const html = E.build({ title: 'Leaving the house', look: 'd', sections: [{ name: 'A', items: ['x'] }] });
  assert.ok(html.includes('#fbf3ea') && html.includes('<span class="s">Leaving</span>'));
  assert.match(read('guide.js'), /look: root\.getAttribute\('data-guide'\)/);
});

test('No sample photo or props: nothing from Unsplash in the client work, no coffee cup', () => {
  for (const f of readdirSync(DIR)) assert.ok(!/unsplash|pram\.jpg|images\.unsplash/i.test(readFileSync(join(DIR, f), 'utf8')), f);
  assert.ok(!/coffee|sprig|paintProps/i.test(read('covers.js')));
  assert.ok(!readdirSync(DIR).some((f) => /\.(jpe?g|png|webp|gif)$/i.test(f)));
});

test('Base href: every page pins relative links to the folder (clean-URL redirect drops the trailing slash)', () => {
  for (const f of PAGES) {
    const h = read(f);
    const head = h.slice(h.indexOf('<head>'), h.indexOf('</head>'));
    assert.match(head, /<base href="\/clientwork\/c1-marmzk\/">/, `${f} lacks <base href>`);
  }
});

// ---- LP-23b: day by day (outings) ----
const O = () => load('outings.js').LP23Outings;
const SECS = [{ id: 'nappy-bag', name: 'Nappy bag', items: ['Nappies', 'Muslin'] }, { id: 'before-you-go', name: 'Before you go', items: ['Phone charger'] }];
const freshState = () => ({ ticks: {}, added: {}, notes: '', outings: [] });

test('Outings: starting one clears ticks but keeps her added items and notes', () => {
  const o = O();
  const s = freshState();
  s.ticks = { 'pram-0': true, 'nappy-bag-1': true };
  s.added = { pram: ['hat'] };
  s.notes = 'remember the blue blanket';
  const r = o.begin(s, '2026-12-14', '');
  assert.equal(r.created, true);
  assert.deepEqual({ ...s.ticks }, {});
  assert.deepEqual(JSON.parse(JSON.stringify(s.added)), { pram: ['hat'] });
  assert.equal(s.notes, 'remember the blue blanket');
  assert.equal(s.outings.length, 1);
  assert.equal(s.outings[0].where, '');
  assert.equal(s.outings[0].rating, null);
});

test('Outings: a second tap the same day shows the outing in progress, no duplicate, ticks kept', () => {
  const o = O();
  const s = freshState();
  o.begin(s, '2026-12-14', 'Park');
  s.ticks = { 'pram-0': true };
  const again = o.begin(s, '2026-12-14', 'Shops');
  assert.equal(again.created, false);
  assert.equal(s.outings.length, 1);
  assert.equal(s.outings[0].where, 'Park');
  assert.deepEqual({ ...s.ticks }, { 'pram-0': true });
  // once rated, going out again the same day is a new outing with a distinct id
  o.rate(s, s.outings[0].id, 'ok');
  const third = o.begin(s, '2026-12-14', '');
  assert.equal(third.created, true);
  assert.equal(new Set(s.outings.map((x) => x.id)).size, 2);
});

test('Outings: ticked items are remembered on the outing in progress only', () => {
  const o = O();
  const s = freshState();
  assert.equal(o.setTicked(s, '2026-12-14', ['a']), null);
  o.begin(s, '2026-12-14', '');
  o.setTicked(s, '2026-12-14', ['nappy-bag-0', 'pram-0']);
  assert.deepEqual([...s.outings[0].ticked], ['nappy-bag-0', 'pram-0']);
});

test('Outings: rating and "forgot" add the item to her list; empty input adds nothing (G1)', () => {
  const o = O();
  const s = freshState();
  o.begin(s, '2026-12-14', '');
  const id = s.outings[0].id;
  assert.equal(o.rate(s, id, 'small'), true);
  assert.equal(o.rate(s, id, 'great'), false);
  assert.equal(s.outings[0].rating, 'small');
  assert.equal(o.forget(s, id, '   ', 'before-you-go', SECS), 'empty');
  assert.deepEqual([...s.outings[0].forgot], []);
  assert.equal(o.forget(s, id, ' Mittens ', 'before-you-go', SECS), 'added');
  assert.deepEqual(JSON.parse(JSON.stringify(s.added)), { 'before-you-go': ['Mittens'] });
  assert.deepEqual([...s.outings[0].forgot], ['Mittens']);
  // the Muslin case: already in Nappy bag (another section), so it is NOT added under Before you go,
  // but it still counts as forgotten. Case and spaces do not matter.
  assert.equal(o.forget(s, id, ' muslin ', 'before-you-go', SECS), 'exists');
  assert.deepEqual(JSON.parse(JSON.stringify(s.added)), { 'before-you-go': ['Mittens'] });
  assert.equal(o.locate(s, 'MUSLIN', SECS).id, 'nappy-bag');
  assert.equal(s.outings[0].forgot.length, 2);
  // already on her own added list in any section
  assert.equal(o.forget(s, id, 'mittens', 'nappy-bag', SECS), 'exists');
  assert.equal(o.forget(s, id, 'Phone charger', 'nappy-bag', SECS), 'exists');
  assert.equal(o.locate(s, 'Nope', SECS), null);
});

test('Outings: summary counts come only from her ratings; empty state has no numbers', () => {
  const o = O();
  const s = freshState();
  assert.deepEqual(JSON.parse(JSON.stringify(o.stats(s))), { dots: [], rated: 0, ok: 0, forgotten: [] });
  const add = (date, rating) => { o.begin(s, date, ''); o.rate(s, s.outings[s.outings.length - 1].id, rating); };
  add('2026-12-01', 'ok'); add('2026-12-02', 'small'); add('2026-12-03', 'ok'); add('2026-12-04', 'skipped');
  o.begin(s, '2026-12-05', '');
  const st = o.stats(s);
  assert.equal(st.dots.length, 5);
  assert.equal(st.rated, 3);
  assert.equal(st.ok, 2);
});

test('Outings: the dots show the last 14, and the summary only counts those', () => {
  const o = O();
  const s = freshState();
  for (let d = 1; d <= 20; d++) {
    o.begin(s, '2026-11-' + String(d).padStart(2, '0'), '');
    o.rate(s, s.outings[s.outings.length - 1].id, d <= 6 ? 'important' : 'ok');
  }
  const st = o.stats(s);
  assert.equal(st.dots.length, 14);
  assert.equal(st.rated, 14);
  assert.equal(st.ok, 14);
});

test('Outings: most often forgotten is by count, up to 3, from what she typed', () => {
  const o = O();
  const s = freshState();
  const out = (date, ...things) => {
    o.begin(s, date, ''); const id = s.outings[s.outings.length - 1].id;
    o.rate(s, id, 'small'); things.forEach((t) => o.forget(s, id, t, 'before-you-go', SECS));
  };
  out('2026-12-01', 'Muslin', 'Hat');
  out('2026-12-02', 'muslin', 'Dummy');
  out('2026-12-03', 'Muslin', 'Dummy', 'Keys', 'Sunscreen');
  const f = JSON.parse(JSON.stringify(o.stats(s).forgotten));
  assert.deepEqual(f, [{ name: 'Muslin', count: 3 }, { name: 'Dummy', count: 2 }, { name: 'Hat', count: 1 }]);
});

test('Outings: capped at 200, oldest dropped', () => {
  const o = O();
  const s = freshState();
  for (let i = 0; i < 205; i++) {
    const d = new Date(2026, 0, 1 + i);
    o.begin(s, o.isoDate(d), '');
    o.rate(s, s.outings[s.outings.length - 1].id, 'ok');
  }
  assert.equal(s.outings.length, 200);
  assert.equal(s.outings[0].date, o.isoDate(new Date(2026, 0, 6)));
});

test('Outings: the card is for the oldest unrated earlier outing, else today; labels read like Mon 14 Dec', () => {
  const o = O();
  const s = freshState();
  o.begin(s, '2026-12-12', '');
  o.begin(s, '2026-12-14', '');
  assert.equal(o.pending(s, '2026-12-14').date, '2026-12-12');
  o.rate(s, s.outings[0].id, 'skipped');
  assert.equal(o.pending(s, '2026-12-14').date, '2026-12-14');
  assert.equal(o.label('2026-12-14'), 'Mon 14 Dec');
  assert.equal(o.label('nonsense'), '');
});

test('Outings: old saved data without outings still loads (migration)', () => {
  const o = O();
  const old = { ticks: { 'pram-0': true }, added: { pram: ['hat'] }, notes: 'n' };
  const s = o.norm(JSON.parse(JSON.stringify(old)));
  assert.deepEqual([...s.outings], []);
  assert.deepEqual({ ...s.ticks }, { 'pram-0': true });
  const junk = o.norm({ outings: [{ id: 5 }, null, 'x', { id: 'a', date: '2026-12-01', where: '', ticked: [], forgot: [], rating: null }] });
  assert.equal(junk.outings.length, 1);
});

test('Backup: outings round trip; guides saved before day-by-day still restore; bad outings rejected', () => {
  const B = load('backup.js').LP23Backup;
  const outing = { id: '2026-12-14-1', date: '2026-12-14', where: 'Park', ticked: ['pram-0'], rating: 'small', forgot: ['Muslin'] };
  const g = { ticks: { 'pram-0': true }, added: { 'before-you-go': ['Muslin'] }, notes: '', outings: [outing, { ...outing, id: 'x', rating: null, forgot: [] }] };
  const st = fakeStorage({ 'lp23-studio': JSON.stringify(SAMPLE_STUDIO), 'lp23-guide-d': JSON.stringify(g) });
  const file = JSON.stringify(B.build(SAMPLE_STUDIO, B.collect(st)));
  st.clear();
  const r = B.parse(file, 7);
  assert.ok(r.data, r.error);
  assert.equal(B.apply(r.data, st), true);
  assert.deepEqual(JSON.parse(st.getItem('lp23-guide-d')), g);
  // old backup shape (no outings) restores
  assert.ok(B.parse(JSON.stringify(B.build(SAMPLE_STUDIO, { b: SAMPLE_GUIDE })), 7).data);
  const mk = (mut) => { const c = JSON.parse(JSON.stringify(g)); mut(c.outings[0]); return JSON.stringify(B.build(SAMPLE_STUDIO, { d: c })); };
  for (const bad of [
    mk((o) => { o.rating = 'great'; }), mk((o) => { o.date = 'yesterday'; }), mk((o) => { o.forgot = 'Muslin'; }),
    mk((o) => { o.id = 7; }), mk((o) => { o.ticked = [1]; }),
  ]) assert.ok(B.parse(bad, 7).error);
  const tooMany = JSON.parse(JSON.stringify(g)); tooMany.outings = Array.from({ length: 201 }, (_, i) => ({ ...outing, id: 'o' + i }));
  assert.ok(B.parse(JSON.stringify(B.build(SAMPLE_STUDIO, { d: tooMany })), 7).error);
});

test('Outings: every guide page loads outings.js before guide.js; downloads carry the same code, offline', () => {
  for (const f of ['version-a.html', 'version-b.html', 'version-c.html', 'version-d.html']) {
    const h = read(f);
    assert.ok(h.indexOf('src="outings.js"') > 0 && h.indexOf('src="outings.js"') < h.indexOf('src="guide.js"'), f);
    assert.match(h, /\.outings\{--o-accent/, f + ' styles the outings in its own look');
  }
  const win = load('outings.js');
  const E = load('export.js').LP23Export;
  const ctx = { window: win, document: {}, URL, Blob };
  vm.createContext(ctx); vm.runInContext(read('export.js'), ctx);
  const html = ctx.window.LP23Export.build({ title: 'Leaving the house', look: 'd', sections: [{ name: 'Before you go', items: ['Phone charger'] }], outings: true });
  assert.ok(html.includes('data-s="before-you-go"') && html.includes('id="outings"') && html.includes('Going out today'));
  assert.ok(!/<link|<img|@import|url\(|src=|https?:/i.test(html), 'download is self-contained');
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.doesNotThrow(() => new vm.Script(script));
  // a download without the flag is unchanged
  assert.ok(!E.build({ title: 'x', look: 'a', sections: [] }).includes('Going out today'));
});

test('Outings: going out is one tap (no field before it); "Where to?" lives in the started outing card', () => {
  const src = read('outings.js');
  const go = src.slice(src.indexOf('function goCard'), src.indexOf('function rateCard'));
  const before = go.slice(go.indexOf("'Day by day'"), go.indexOf("btn('Going out today'"));
  assert.ok(!/o-where|createElement|el\('input'/.test(before), 'nothing to fill in before the button');
  assert.match(go, /begin\(state, today\(\), ''\)/);
  assert.match(go.slice(go.indexOf('if (cur)')), /o-where/);
});

test('LP-23c: Cover is a studio type; picker lists saved pieces, sample and Just a title', () => {
  const s = read('studio.js');
  assert.match(s, /'Cover'/);
  assert.match(s, /Make a cover for…/);
  assert.match(s, /'Just a title'/);
  assert.match(s, /Leaving the house with two under two/);
  assert.match(s, /piecesList\(\)\.concat\(\[\{ v: 'sample'/);
  assert.match(s, /look: S\.look/);
  const h = read('studio.html');
  assert.ok(h.indexOf('id="tabs"') < h.indexOf('id="plan"'));
  assert.ok(h.indexOf('id="tabs"') > h.indexOf('id="looks"'));
});

test('LP-23c: a Threads post cover shows the post text; blank title disables download', () => {
  const s = read('studio.js'), c = read('covers.js');
  assert.match(s, /p\.d\.type !== 'post'\) return ''/);
  assert.match(s, /\['hook', 'moment', 'learned', 'question'\]\.forEach\(function \(k\) \{ var v = String\(p\.d\.fields/);
  assert.match(c, /if \(spec\.text\)/);
  assert.match(c, /b\.disabled = !ttl/);
  assert.match(s, /var coverMode = false, coverPick = 'blank', coverTitle = ''/);
});

test('LP-23c: new cover code makes no network calls and no remote URLs', () => {
  for (const f of ['studio.js', 'covers.js']) {
    const src = read(f);
    assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|https?:\/\//.test(src), f);
  }
  for (const p of PAGES) assert.ok(read(p).includes('<base href="/clientwork/c1-marmzk/">'), p);
});
