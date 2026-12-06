import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as core from '../guide-signup-core.js';

/** @param {string} path */
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const page = await read('../ai-email-board.html');
const coreSource = await read('../guide-signup-core.js');

/** @param {unknown} reply */
const fakeFetch = (reply = { status: 'success' }) => {
  /** @type {Array<{ url: string, init: any }>} */
  const calls = [];
  const impl = async (/** @type {string} */ url, /** @type {any} */ init) => {
    calls.push({ url, init });
    return { ok: true, json: async () => reply };
  };
  return { calls, impl: /** @type {typeof fetch} */ (/** @type {unknown} */ (impl)) };
};

test('valid email posts to Kit form 10292678 with email_address', async () => {
  const { calls, impl } = fakeFetch();
  const result = await core.submitSignup({ email: 'a@example.com', valid: true, fetchImpl: impl });
  assert.equal(result.ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://app.kit.com/forms/10292678/subscriptions');
  assert.equal(calls[0].init.method, 'POST');
  assert.equal(calls[0].init.body.get('email_address'), 'a@example.com');
});

test('honeypot filled posts nothing', async () => {
  const { calls, impl } = fakeFetch();
  const result = await core.submitSignup({ email: 'a@example.com', valid: true, company: 'Acme', fetchImpl: impl });
  assert.equal(result.ok, true);
  assert.equal(calls.length, 0);
});

test('invalid email shows the status message and posts nothing', async () => {
  const { calls, impl } = fakeFetch();
  const result = await core.submitSignup({ email: 'nope', valid: false, fetchImpl: impl });
  assert.equal(result.ok, false);
  assert.equal(result.message, 'Enter a valid email address.');
  assert.equal(calls.length, 0);
});

test('Kit rejection surfaces an error and no success', async () => {
  const { impl } = fakeFetch({ status: 'failed', errors: ['bad'] });
  const result = await core.submitSignup({ email: 'a@example.com', valid: true, fetchImpl: impl });
  assert.equal(result.ok, false);
  assert.equal(result.message, 'bad');
});

test('page carries the box with Betty classes, the label, consent line and success copy', () => {
  assert.match(page, /Want the email version\? Leave your email and I'll send you the guide when it's ready\./);
  assert.match(page, /class="fable-pro-form" data-guide-signup-form/);
  assert.match(page, /class="fable-pro-honeypot"/);
  assert.match(page, /<button type="submit" data-guide-signup-submit>Send me the email version<\/button>/);
  assert.match(page, /By signing up you agree to our <a href="\/privacy" data-privacy-popup>privacy notice<\/a>\. Unsubscribe any time\./);
  assert.match(page, /role="alert" aria-live="assertive" data-guide-signup-status/);
  assert.match(page, /Thanks\. I'll email you when the guide is ready\./);
  assert.match(page, /\/privacy-popup\.js/);
  assert.doesNotMatch(page, /That guide is coming/);
});

test('must-fail: a mutated form id fails the endpoint check', async () => {
  const mutated = coreSource.replace("'10292678'", "'99999999'");
  assert.notEqual(mutated, coreSource);
  const mod = await import(`data:text/javascript;base64,${Buffer.from(mutated).toString('base64')}`);
  const { calls, impl } = fakeFetch();
  await mod.submitSignup({ email: 'a@example.com', valid: true, fetchImpl: impl });
  assert.notEqual(calls[0].url, 'https://app.kit.com/forms/10292678/subscriptions');
  assert.throws(() => assert.equal(calls[0].url, 'https://app.kit.com/forms/10292678/subscriptions'));
});
