import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PACK = path.join(ROOT, 'public/downloads/carousel-maker');
const RENDER = path.join(PACK, 'scripts/render.py');
const CHECK = path.join(PACK, 'scripts/check.py');
const SELFTEST = path.join(PACK, 'scripts/selftest.py');

function py(args, opts = {}) {
  const r = spawnSync('python3', args, { encoding: 'utf8', ...opts });
  assert.equal(r.error, undefined, 'python3 must be runnable');
  return r;
}

function example() {
  return JSON.parse(fs.readFileSync(path.join(PACK, 'examples/example-post.json'), 'utf8'));
}

// Writes post to a temp folder, renders, returns {dir, out, r}; caller removes dir.
function withTmp(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-test-'));
  try {
    return fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function render(dir, post) {
  const p = path.join(dir, 'post.json');
  fs.writeFileSync(p, JSON.stringify(post));
  const out = path.join(dir, 'out');
  const r = py([RENDER, p, out]);
  return { p, out, r };
}

function walk(dir) {
  const res = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === '__pycache__' || e.name === '.DS_Store') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) res.push(...walk(f));
    else res.push(f);
  }
  return res;
}

test('1 example passes: render, check, selftest', () => {
  withTmp((dir) => {
    const { p, out, r } = render(dir, example());
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const pngs = fs.readdirSync(out).filter((f) => /^slide-\d\d\.png$/.test(f));
    assert.equal(pngs.length, 5);
    const c = py([CHECK, p, out]);
    assert.equal(c.status, 0, c.stdout);
    assert.match(c.stdout, /CHECK PASSED: 5 slides, 1080x1350/);
  });
  const s = py([SELFTEST]);
  assert.equal(s.status, 0, s.stdout + s.stderr);
  assert.equal(s.stdout.trim(), 'Carousel Maker is ready');
});

test('2 low contrast text is refused and nothing is written', () => {
  withTmp((dir) => {
    const post = example();
    post.brand.text = '#F0EDE6';
    const { out, r } = render(dir, post);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stdout, /^FIX: the text colour/m);
    assert.equal(fs.existsSync(path.join(out, 'slide-01.png')), false);
  });
});

test('3 a 600 character body does not fit', () => {
  withTmp((dir) => {
    const post = example();
    post.slides[1].body = 'word '.repeat(130).trim();
    assert.ok(post.slides[1].body.length >= 600);
    const { r } = render(dir, post);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stdout, /^FIX: slide 2 has too many words/m);
  });
});

test('4 two slides and eight slides are refused', () => {
  withTmp((dir) => {
    const two = example();
    two.slides = two.slides.slice(0, 2);
    assert.equal(render(dir, two).r.status, 2);
    const eight = example();
    eight.slides = Array.from({ length: 8 }, (_, i) => ({ kicker: '', headline: `Slide ${i + 1}`, body: '' }));
    const res = render(dir, eight);
    assert.equal(res.r.status, 2);
    assert.match(res.r.stdout, /use 3 to 7 slides \(you sent 8\)/);
  });
});

test('5 an empty headline is refused', () => {
  withTmp((dir) => {
    const post = example();
    post.slides[2].headline = '';
    const { r } = render(dir, post);
    assert.equal(r.status, 2);
    assert.match(r.stdout, /slide 3 has no headline/);
  });
});

test('6 photo with a slide 1 body is refused; a photo slide alone renders', () => {
  withTmp((dir) => {
    const jpg = path.join(dir, 'photo.jpg');
    const mk = py(['-c', `from PIL import Image\nImage.new('RGB',(1600,1200),(120,160,200)).save(${JSON.stringify(jpg)},'JPEG')`]);
    assert.equal(mk.status, 0, mk.stderr);
    const bad = example();
    bad.photo = 'photo.jpg';
    bad.slides[0].body = 'A body that does not belong on a photo slide.';
    const b = render(dir, bad);
    assert.equal(b.r.status, 2, b.r.stdout);
    assert.match(b.r.stdout, /slide 1 has a photo/);
    const good = example();
    good.photo = 'photo.jpg';
    const g = render(dir, good);
    assert.equal(g.r.status, 0, g.r.stdout + g.r.stderr);
    const c = py([CHECK, g.p, g.out]);
    assert.equal(c.status, 0, c.stdout);
  });
});

test('7 check.py fails when a slide is deleted or the caption changes', () => {
  withTmp((dir) => {
    const { p, out, r } = render(dir, example());
    assert.equal(r.status, 0, r.stdout);
    const s3 = path.join(out, 'slide-03.png');
    const keep = fs.readFileSync(s3);
    fs.unlinkSync(s3);
    assert.equal(py([CHECK, p, out]).status, 1);
    fs.writeFileSync(s3, keep);
    assert.equal(py([CHECK, p, out]).status, 0);
    fs.writeFileSync(path.join(out, 'caption.txt'), 'x');
    assert.equal(py([CHECK, p, out]).status, 1);
  });
});

test('8 SKILL.md frontmatter and key rules', () => {
  const md = fs.readFileSync(path.join(PACK, 'SKILL.md'), 'utf8');
  const m = md.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  assert.ok(m, 'frontmatter present');
  assert.match(m[1], /^name: carousel-maker$/m);
  const desc = m[1].match(/^description: (.*)$/m)[1];
  assert.ok(desc.length <= 200, `description is ${desc.length} chars`);
  assert.ok(!desc.includes(':'));
  assert.ok(m[2].includes('Do not make any image until the user has said yes to the words'));
  assert.ok(m[2].includes('Never invent facts'));
});

test('9 zip is rooted at carousel-maker/ and matches the folder byte for byte', () => {
  const zip = path.join(ROOT, 'public/downloads/carousel-maker.zip');
  const ls = spawnSync('unzip', ['-Z1', zip], { encoding: 'utf8' });
  assert.equal(ls.status, 0, ls.stderr);
  const names = ls.stdout.split('\n').filter(Boolean).filter((n) => !n.endsWith('/'));
  assert.ok(names.length > 0);
  for (const n of names) assert.ok(n.startsWith('carousel-maker/'), n);
  const files = walk(PACK);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cm-zip-'));
  try {
    const x = spawnSync('unzip', ['-q', zip, '-d', tmp], { encoding: 'utf8' });
    assert.equal(x.status, 0, x.stderr);
    for (const f of files) {
      const rel = path.relative(path.join(ROOT, 'public/downloads'), f);
      assert.ok(names.includes(rel), `${rel} missing from zip`);
      const a = crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
      const b = crypto.createHash('sha256').update(fs.readFileSync(path.join(tmp, rel))).digest('hex');
      assert.equal(a, b, `${rel} differs from zip`);
    }
    assert.equal(names.length, files.length);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('10 no founder machinery inside the pack', () => {
  const words = ['drliz', 'lizzie', 'orb', 'nightmode', '/users/', 'ffmpeg', 'chrome'];
  const urls = ['http://', 'https://'];
  for (const f of walk(PACK)) {
    if (f.endsWith('.ttf')) continue; // binary; font name tables carry their authors' own URLs
    const text = fs.readFileSync(f, 'utf8').toLowerCase();
    const isLicence = path.basename(f).startsWith('OFL-');
    for (const w of words) assert.ok(!text.includes(w), `${path.relative(PACK, f)} contains ${w}`);
    if (!isLicence) for (const u of urls) assert.ok(!text.includes(u), `${path.relative(PACK, f)} contains ${u}`);
  }
});
