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
