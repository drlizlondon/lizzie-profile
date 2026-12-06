import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

/* LP-22: the two guides must link to each other so readers can move between them. */
const board = await readFile(new URL('../ai-email-board.html', import.meta.url), 'utf8');
const muse = await readFile(new URL('../claude-and-muse.html', import.meta.url), 'utf8');

test('ai-email-board links to /claude-and-muse in its first 3 paragraphs', () => {
  const main = board.slice(board.indexOf('<main'));
  const firstThree = main.split('<p').slice(1, 4).join('<p');
  assert.ok(firstThree.includes('href="/claude-and-muse"'), 'simpler-guide link missing from first 3 <p> of main');
});

test('claude-and-muse links to /ai-email-board', () => {
  assert.ok(muse.includes('href="/ai-email-board"'), 'board-guide link missing');
});

/* LP-22: body links on guide pages are underlined; chrome links are not covered by the rule. */
const css = await readFile(new URL('../styles.css', import.meta.url), 'utf8');
const rule = css.match(/(\.guide-page p:not\(\.guide-download\)[^{]*a,\.guide-page li a)\{([^}]*)\}/);

test('guide body links (p and li) get an underline rule', () => {
  assert.ok(rule, 'guide body-link rule missing');
  assert.match(rule[2], /text-decoration:underline/);
  assert.match(rule[2], /text-underline-offset:3px/);
  assert.match(rule[2], /text-decoration-thickness:1px/);
});

test('guide link rule does not target masthead, nav, footer, back link, buttons or consent', () => {
  assert.doesNotMatch(rule[1], /masthead|site-nav|footer|fable-back|contact-link/);
  assert.ok(rule[1].includes(':not(.guide-download)') && rule[1].includes(':not(.fable-pro-consent)'));
});

test('both guides use the guide-page layout the rule is scoped to', () => {
  for (const html of [board, muse]) assert.ok(html.includes('class="legal-page guide-page"'));
});
