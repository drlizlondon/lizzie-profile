import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* LP-10 / LP-11: every page that has a site header carries the same menu (same classes, same links in the
   same order, Blog included), so the shared menu script works everywhere. */
const PAGES = [
  'index.html', 'blog.html', 'blog/ai-powered-freedom.html', 'privacy.html', 'claude-and-muse.html',
  'resources.html', 'watch-ai.html', 'betty-prompt.html', 'build-a-business.html', 'build-a-website.html', 'tab-cleaner.html',
  'projects/bumpnotes.html', 'projects/aurelle.html', 'projects/result-doctor.html', 'projects/mission-control.html',
  'projects/common-ground.html', 'projects/big-picture-planner.html', 'projects/mybishbash.html',
];
const LABELS = ['Home', 'About', 'Projects', 'Blog', 'Free Resources', 'Contact'];

/** @param {string} html */
export function navShape(html) {
  const header = html.match(/<header class="site-header[^"]*" data-header>([\s\S]*?)<\/header>/);
  assert.ok(header, 'site header present');
  const h = header[1];
  assert.match(h, /<button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">/);
  assert.match(h, /<nav id="site-nav" class="site-nav" aria-label="Primary navigation">/);
  assert.match(h, /<button class="nav-scrim" type="button" aria-label="Close navigation" tabindex="-1"><\/button>/);
  const nav = (h.match(/<nav id="site-nav"[^>]*>([\s\S]*?)<\/nav>/) ?? [])[1] ?? '';
  return [...nav.matchAll(/<a\b[^>]*>([^<]*)<\/a>/g)].map((m) => m[1]);
}

for (const page of PAGES) {
  test(`${page} has the shared menu with Blog after Projects`, async () => {
    const html = await readFile(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.deepEqual(navShape(html), LABELS);
  });
}

test('blog index marks Blog as the current page', async () => {
  const html = await readFile(new URL('../blog.html', import.meta.url), 'utf8');
  assert.match(html, /<a class="is-active" href="\/blog" aria-current="page">Blog<\/a>/);
});

test('mutation: a header with only the brand link fails the shape check', () => {
  assert.throws(() => navShape('<header class="site-header" data-header><a class="masthead" href="/">Dr Lizzie Soyode</a></header>'));
});

test('privacy and claude-and-muse footers carry Blog right after Home', async () => {
  for (const page of ['privacy.html', 'claude-and-muse.html', ...PAGES.filter((p) => p.startsWith('projects/'))]) {
    const html = await readFile(new URL(`../${page}`, import.meta.url), 'utf8');
    assert.match(html, /<footer[^>]*>.*<nav aria-label="Footer"><a href="\/">Home<\/a><a href="\/blog">Blog<\/a>/, page);
  }
});
