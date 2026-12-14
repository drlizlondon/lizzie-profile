import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const DIR = new URL('../public/clientwork/c1-marmzk/', import.meta.url).pathname;
const ROOT = new URL('../', import.meta.url).pathname;
const read = (f) => readFileSync(join(DIR, f), 'utf8');
const PAGES = ['index.html', 'version-a.html', 'version-b.html', 'version-c.html', 'studio.html'];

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
  for (const look of ['a', 'b', 'c']) {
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
  assert.equal(L.pick('z', st), false);
  assert.equal(L.pick('a', fakeStorage({}, { blocked: true })), false);
  assert.equal(L.pick('c', fakeStorage()), true);
});

test('Studio, index and versions wire the look choice', () => {
  for (const p of ['version-a.html', 'version-b.html', 'version-c.html']) assert.match(read(p), /id="mine"[^>]*>This is my look</);
  assert.equal((read('index.html').match(/>This is my look</g) || []).length, 3);
  assert.match(read('index.html'), /Your content kit\./);
  assert.match(read('index.html'), /1\. Pick the look you love\. 2\. Add your content, one piece at a time\. Everything saves on this phone\./);
  for (const p of ['index.html', 'version-a.html', 'version-b.html', 'version-c.html']) assert.ok(!/Version [ABC]/.test(read(p)), p);
  assert.match(read('studio.js'), /\['a', 'Editorial'\], \['b', 'Bold'\], \['c', 'Soft'\]/);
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

test('Covers: title wraps to at most 4 lines, shrinks to fit, never leaves the safe area', () => {
  const C = load('covers.js').LP23Covers;
  const titles = ['Out', 'Leaving the house with two under two', 'A'.repeat(60), 'word '.repeat(80), 'Supercalifragilisticexpialidocious and more', 'x'];
  for (const kind of ['post', 'story']) {
    const Z = C.SIZES[kind];
    for (const t of titles) {
      for (const sub of ['', "what's inside", 'long subtitle '.repeat(20)]) {
        const P = C.plan(kind, { title: t, subtitle: sub, handle: '@a' }, fakeMeasure);
        assert.ok(P.title.lines.length >= 1 && P.title.lines.length <= 4, `${kind} ${t.slice(0, 10)} lines`);
        for (const l of P.title.lines) assert.ok(fakeMeasure(l, P.title.size) <= Z.w - 2 * Z.side, 'width');
        for (const l of P.sub.lines) assert.ok(fakeMeasure(l, P.sub.size) <= Z.w - 2 * Z.side, 'sub width');
        assert.ok(P.titleY >= Z.top, 'title top');
        const subBottom = P.sub.lines.length ? P.subY + P.sub.height : P.titleY + P.title.height;
        assert.ok(subBottom <= Z.bottom + 1e-6, `${kind} bottom ${subBottom}`);
        assert.ok(P.labelY >= Z.top && P.handleY <= Z.bottom);
      }
    }
  }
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

test('Covers: blank title disables Make covers; nothing is pre-filled', () => {
  const s = read('studio.js');
  assert.match(s, /\$\('covers'\)\.disabled = !f\('title'\)/);
  const c = read('covers.js');
  assert.match(c, /i\.value = ''/);
  assert.ok(!/Dr Liz|drlizlondon/i.test(c));
  assert.match(c, /e\.g\. what's inside/);
});
