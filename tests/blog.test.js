import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (p) => readFile(new URL(p, import.meta.url), 'utf8');
const DEFINITION = "AI-powered Freedom is my term for this: agents are speaking to each other and getting things done whilst I'm doing other things.";

export function checkPost(post) {
  assert.ok(post.includes(DEFINITION), 'definition sentence present');
  assert.match(post, /<time datetime="2026-11-29">29 November 2026<\/time>/);
  assert.match(post, /"datePublished":"2026-11-29"/);
  assert.match(post, /"@type":"Article"/);
  assert.match(post, /"author":\{"@type":"Person","name":"Dr Lizzie Soyode"\}/);
  assert.match(post, /<title>AI-powered Freedom \| Dr Lizzie Soyode<\/title>/);
  assert.match(post, /<link rel="canonical" href="https:\/\/drlizlondon\.com\/blog\/ai-powered-freedom" \/>/);
  assert.match(post, /<meta property="og:title" content="AI-powered Freedom/);
  assert.match(post, /alt="Claude, one of my AI agents, briefing Muse, another AI agent, in a chat"/);
  assert.match(post, new RegExp(`<meta name="description" content="${DEFINITION.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`));
}

test('blog post is pre-rendered with definition, date, JSON-LD and alt text', async () => {
  checkPost(await read('../blog/ai-powered-freedom.html'));
});

test('blog index links the post and is in the sitemap; footer links Blog', async () => {
  const idx = await read('../blog.html');
  assert.match(idx, /href="\/blog\/ai-powered-freedom"/);
  const sm = await read('../public/sitemap.xml');
  assert.match(sm, /drlizlondon\.com\/blog<\/loc>/);
  assert.match(sm, /drlizlondon\.com\/blog\/ai-powered-freedom<\/loc>/);
  assert.match(await read('../index.html'), /<a href="\/blog">Blog<\/a>/);
});

test('mutation: removing the definition sentence fails the post check', async () => {
  const mutated = (await read('../blog/ai-powered-freedom.html')).split(DEFINITION).join('');
  assert.throws(() => checkPost(mutated));
});
