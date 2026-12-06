import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* LP-22: the sitemap is a hand-edited static file (public/sitemap.xml); the guide pages must be listed. */
const sitemap = await readFile(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

for (const path of ['/claude-and-muse', '/ai-email-board']) {
  test(`sitemap lists ${path}`, () => {
    assert.ok(sitemap.includes(`<loc>https://drlizlondon.com${path}</loc>`), `${path} missing from public/sitemap.xml`);
  });
}
