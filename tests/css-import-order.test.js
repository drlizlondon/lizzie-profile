import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

/* LP-11: an @import after any other rule is dropped by browsers. projects/project.css lost its
   styles.css that way (the case-study pages rendered in Times). */
const ROOTS = ['.', 'projects', 'public'];

/** True if an import follows a real rule. @param {string} css */
export function hasLateImport(css) {
  const body = css.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  let rest = body;
  for (;;) {
    const m = rest.match(/^(@charset[^;]*;|@layer[^;{]*;|@import[^;]*;)\s*/);
    if (!m) break;
    rest = rest.slice(m[0].length);
  }
  return /@import\b/.test(rest);
}

test('no CSS file has an @import after another rule', async () => {
  const files = [];
  for (const dir of ROOTS) {
    for (const f of await readdir(new URL(`../${dir}/`, import.meta.url))) {
      if (f.endsWith('.css')) files.push(join(dir, f));
    }
  }
  assert.ok(files.includes('projects/project.css'));
  for (const f of files) {
    const css = await readFile(new URL(`../${f}`, import.meta.url), 'utf8');
    assert.equal(hasLateImport(css), false, `${f} has an @import after a rule`);
  }
});

test('mutation: a late @import is detected, a leading one is not', () => {
  assert.equal(hasLateImport("html{color:red}\n@import url('/x.css');"), true);
  assert.equal(hasLateImport("@import url('/x.css');\nhtml{color:red}"), false);
});
