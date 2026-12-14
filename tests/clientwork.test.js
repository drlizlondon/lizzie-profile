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
