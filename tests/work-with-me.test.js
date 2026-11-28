import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/** @param {string} p */
const read = (p) => readFile(new URL(`../${p}`, import.meta.url), 'utf8');
const page = await read('work-with-me.html');
const js = await read('work-with-me.js');

test('LP-06 page is draft-marked, noindexed and unlinked', async () => {
  assert.match(page, /<meta name="robots" content="noindex, nofollow"/);
  assert.ok((page.match(/DRAFT COPY: Sandra framework, founder to approve/g) ?? []).length >= 7);
  assert.match(await read('vercel.json'), /"\/work-with-me"/);
  for (const f of ['index.html', 'public/sitemap.xml', 'privacy.html', 'resources.html', 'main.js']) {
    assert.ok(!/href="[^"]*work-with-me|work-with-me\.html|\/work-with-me</.test(await read(f)), `${f} must not link the page`);
  }
});

test('LP-06 submission flag is off and the reply time stays a placeholder', () => {
  assert.match(js, /export const SUBMIT_ENABLED = false;/);
  assert.match(page, /\[REPLY TIME: founder to pick\]/);
  assert.match(page, /Not open yet/);
});

test('LP-06 numbers are limited to the framework figures', () => {
  const text = page.replace(/<!--[\s\S]*?-->/g, '').replace(/<[^>]+>/g, ' ');
  const allowed = new Set(['£650', '£1,950', '20', '50%', '0', '1', '2', '3', '4', '5', '6']);
  const found = text.match(/£\d[\d,]*\d|\d+%|\d+/g) ?? [];
  const unexpected = found.filter((n) => !allowed.has(n) && !/^\d{4}$/.test(n));
  assert.deepEqual(unexpected, []);
});
