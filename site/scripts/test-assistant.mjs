/**
 * Unit tests for POST /api/assistant (validation, rate limit, fallback).
 * Run: node scripts/test-assistant.mjs
 */
import assert from 'node:assert/strict';
import {
  assistantPost, validatePayload, createRateLimiter, extractReply, isAllowedOrigin,
} from '../functions/api/assistant.js';

const req = (body, headers = {}) => new Request('https://nischhalsubba.com.np/api/assistant', {
  method: 'POST',
  headers: { 'content-type': 'application/json', origin: 'https://nischhalsubba.com.np', 'CF-Connecting-IP': '203.0.113.9', ...headers },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

// validation
assert.equal(validatePayload(null).error, 'Send a JSON body with a message.');
assert.equal(validatePayload({ message: '  ' }).error, 'Message is empty.');
assert.match(validatePayload({ message: 'x'.repeat(501) }).error, /under 500/);
const capped = validatePayload({
  message: 'hi',
  history: Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: 'y'.repeat(900) })),
});
assert.equal(capped.history.length, 8);
assert.equal(capped.history[0].content.length, 500);

// origin
assert.equal(isAllowedOrigin('https://nischhalsubba.com.np'), true);
assert.equal(isAllowedOrigin('http://localhost:4173'), true);
assert.equal(isAllowedOrigin('https://evil.example'), false);
assert.equal(isAllowedOrigin(null), false);

// rate limiter
const allow = createRateLimiter({ max: 3, windowMs: 1000 });
assert.deepEqual([allow('a', 0), allow('a', 1), allow('a', 2), allow('a', 3)], [true, true, true, false]);
assert.equal(allow('a', 2000), true);
assert.equal(allow('b', 3), true);

// reply extraction + contact token
assert.deepEqual(
  extractReply({ response: 'Sure, let us talk. [[CONTACT]]' }, 'hi'),
  { text: 'Sure, let us talk.', suggestContact: true },
);
assert.equal(extractReply({ response: 'Mentoring is $35.' }, 'cost?').suggestContact, false);
assert.equal(extractReply({ response: 'Yes.' }, 'can I hire him?').suggestContact, true);

// endpoint: no AI binding -> scripted fallback signal
let res = await assistantPost({ request: req({ message: 'What does mentoring cost?' }), env: {} });
assert.equal(res.status, 503);
assert.equal((await res.json()).fallback, true);

// endpoint: bad origin / bad json / oversized message
res = await assistantPost({ request: req({ message: 'hi' }, { origin: 'https://evil.example' }), env: {} });
assert.equal(res.status, 403);
res = await assistantPost({ request: req('{nope'), env: {} });
assert.equal(res.status, 400);
res = await assistantPost({ request: req({ message: 'x'.repeat(501) }), env: {} });
assert.equal(res.status, 422);

// endpoint: mock AI success (honest mock — no live binding locally)
const mockEnv = { AI: { run: async (model, input) => {
  assert.match(model, /llama-3\.1-8b-instruct-fp8-fast/);
  assert.equal(input.messages[0].role, 'system');
  assert.match(input.messages[0].content, /Confidential Enterprise ETL Platform/);
  return { response: 'Mentoring is $35 per 60 minutes. See /shop/mentoring.' };
} } };
res = await assistantPost({ request: req({ message: 'mentoring price?' }, { 'CF-Connecting-IP': '203.0.113.10' }), env: mockEnv });
assert.equal(res.status, 200);
const ok = await res.json();
assert.equal(ok.ok, true);
assert.match(ok.reply, /\$35/);

// endpoint: AI quota/error -> fallback, never throws
const quotaEnv = { AI: { run: async () => { throw new Error('3036 daily neuron limit'); } } };
res = await assistantPost({ request: req({ message: 'hi' }, { 'CF-Connecting-IP': '203.0.113.11' }), env: quotaEnv });
assert.equal(res.status, 503);
assert.equal((await res.json()).fallback, true);

// endpoint: rate limit after 10/min per IP
let last;
for (let i = 0; i < 11; i += 1) {
  last = await assistantPost({ request: req({ message: 'hi' }, { 'CF-Connecting-IP': '203.0.113.12' }), env: mockEnv });
}
assert.equal(last.status, 429);
assert.equal((await last.json()).rateLimited, true);

console.log('assistant tests: all passed');
