import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MemoryRateLimitStore,
  UpstashRateLimitStore,
  checkRateLimitAsync,
  clearRateLimitBuckets,
  getRateLimitStore,
} from './rate-limit';

test('memory store enforces the window like the sync limiter', async () => {
  const store = new MemoryRateLimitStore();
  const cfg = { windowMs: 60_000, maxRequests: 2 };
  const base = 1_700_000_000_000;

  assert.equal((await store.hit('k', cfg, base)).allowed, true);
  assert.equal((await store.hit('k', cfg, base + 1000)).allowed, true);
  const blocked = await store.hit('k', cfg, base + 2000);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0);
});

test('upstash store increments, sets TTL once, and blocks past the limit', async () => {
  const calls: (string | number)[][] = [];
  let counter = 0;
  const fakeFetch = (async (_url: string, init: RequestInit) => {
    const args = JSON.parse(String(init.body)) as (string | number)[];
    calls.push(args);
    if (args[0] === 'INCR') counter += 1;
    return {
      ok: true,
      json: async () => ({ result: args[0] === 'INCR' ? counter : 1 }),
    } as unknown as Response;
  }) as unknown as typeof fetch;

  const store = new UpstashRateLimitStore('https://example.upstash.io', 'token', fakeFetch);
  const cfg = { windowMs: 60_000, maxRequests: 2 };
  const base = 1_700_000_000_000;

  const first = await store.hit('ip:1', cfg, base);
  assert.equal(first.allowed, true);
  assert.equal(first.remaining, 1);
  // TTL is set only on the first hit of the window.
  assert.deepEqual(calls[1], ['PEXPIRE', 'rl:ip:1', 60_000]);

  const second = await store.hit('ip:1', cfg, base + 1000);
  assert.equal(second.allowed, true);
  assert.equal(second.remaining, 0);

  const third = await store.hit('ip:1', cfg, base + 2000);
  assert.equal(third.allowed, false);
  assert.equal(third.remaining, 0);
  assert.ok(third.retryAfterSeconds >= 1);
});

test('getRateLimitStore falls back to memory without Upstash env vars', () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;

  assert.ok(getRateLimitStore() instanceof MemoryRateLimitStore);

  process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'token';
  assert.ok(getRateLimitStore() instanceof UpstashRateLimitStore);

  if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
  else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
  if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
  else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
});

test('checkRateLimitAsync degrades to memory when the shared store throws', async () => {
  const prevUrl = process.env.UPSTASH_REDIS_REST_URL;
  const prevToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = 'https://example.upstash.io';
  process.env.UPSTASH_REDIS_REST_TOKEN = 'token';
  clearRateLimitBuckets();

  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error('network down');
  }) as unknown as typeof fetch;

  try {
    const res = await checkRateLimitAsync('fallback:1', { windowMs: 60_000, maxRequests: 1 });
    assert.equal(res.allowed, true, 'a Redis failure must not block the request');
  } finally {
    globalThis.fetch = originalFetch;
    if (prevUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = prevUrl;
    if (prevToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = prevToken;
    clearRateLimitBuckets();
  }
});
