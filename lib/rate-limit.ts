export interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
  resetAt: number;
}

interface BucketState {
  timestamps: number[];
}

/**
 * A rate-limit backend. The in-memory store is the default; a shared store
 * (Upstash Redis) is used when its env vars are present so limits hold across
 * serverless instances instead of resetting on every cold start.
 */
export interface RateLimitStore {
  hit(key: string, config: RateLimitConfig, nowMs: number): Promise<RateLimitResult>;
  clear(): void;
}

const buckets = new Map<string, BucketState>();
let sweepCounter = 0;

function sweepExpired(now: number, maxWindowMs: number): void {
  sweepCounter++;
  if (sweepCounter % 50 !== 0) return;
  for (const [k, state] of buckets.entries()) {
    const fresh = state.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (fresh.length === 0) buckets.delete(k);
    else state.timestamps = fresh;
  }
}

function normalizeKey(key: string): string {
  return String(key || 'anonymous').slice(0, 120);
}

function normalizeConfig(config: RateLimitConfig): { windowMs: number; maxRequests: number } {
  return {
    windowMs: Math.max(1000, config.windowMs),
    maxRequests: Math.max(1, config.maxRequests),
  };
}

/**
 * Per-process sliding-window limiter. Correct for a single instance; on
 * serverless it only protects within one warm instance, which is why the
 * shared store below exists.
 */
export class MemoryRateLimitStore implements RateLimitStore {
  async hit(key: string, config: RateLimitConfig, nowMs: number): Promise<RateLimitResult> {
    const safeKey = normalizeKey(key);
    const { windowMs, maxRequests } = normalizeConfig(config);

    sweepExpired(nowMs, windowMs);

    const existing = buckets.get(safeKey);
    const activeTimestamps = existing
      ? existing.timestamps.filter((ts) => nowMs - ts < windowMs)
      : [];

    if (activeTimestamps.length >= maxRequests) {
      const oldest = activeTimestamps[0] ?? nowMs;
      const resetAt = oldest + windowMs;
      const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));
      buckets.set(safeKey, { timestamps: activeTimestamps });
      return { allowed: false, remaining: 0, retryAfterSeconds, resetAt };
    }

    activeTimestamps.push(nowMs);
    buckets.set(safeKey, { timestamps: activeTimestamps });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - activeTimestamps.length),
      retryAfterSeconds: 0,
      resetAt: (activeTimestamps[0] ?? nowMs) + windowMs,
    };
  }

  clear(): void {
    buckets.clear();
  }
}

/**
 * Upstash Redis REST store — no SDK dependency, just `fetch`.
 *
 * Uses a fixed window: INCR the counter, set the TTL on the first hit. That is
 * slightly coarser than the in-memory sliding window but is shared across every
 * instance, which is the property that actually matters on serverless.
 */
export class UpstashRateLimitStore implements RateLimitStore {
  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  private async command(args: (string | number)[]): Promise<unknown> {
    const res = await this.fetchImpl(this.url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(`Upstash rate-limit request failed: ${res.status}`);
    }
    const payload = (await res.json()) as { result?: unknown; error?: string };
    if (payload.error) throw new Error(payload.error);
    return payload.result;
  }

  async hit(key: string, config: RateLimitConfig, nowMs: number): Promise<RateLimitResult> {
    const safeKey = normalizeKey(key);
    const { windowMs, maxRequests } = normalizeConfig(config);
    const redisKey = `rl:${safeKey}`;

    const count = Number(await this.command(['INCR', redisKey])) || 0;
    if (count === 1) {
      await this.command(['PEXPIRE', redisKey, windowMs]);
    }

    const resetAt = nowMs + windowMs;
    if (count > maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.max(1, Math.ceil(windowMs / 1000)),
        resetAt,
      };
    }
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - count),
      retryAfterSeconds: 0,
      resetAt,
    };
  }

  clear(): void {
    // Shared store is not cleared from the app; kept for interface parity.
  }
}

const memoryStore = new MemoryRateLimitStore();

/**
 * Resolve the active store. Upstash is used only when both env vars are set, so
 * the app keeps working with zero configuration and no new hard dependency.
 */
export function getRateLimitStore(): RateLimitStore {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return new UpstashRateLimitStore(url, token);
  return memoryStore;
}

/**
 * Synchronous limiter backed by the in-memory store. Kept for callers that
 * cannot await; new server code should prefer `checkRateLimitAsync`.
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  nowMs: number = Date.now()
): RateLimitResult {
  const safeKey = normalizeKey(key);
  const { windowMs, maxRequests } = normalizeConfig(config);

  sweepExpired(nowMs, windowMs);

  const existing = buckets.get(safeKey);
  const activeTimestamps = existing
    ? existing.timestamps.filter((ts) => nowMs - ts < windowMs)
    : [];

  if (activeTimestamps.length >= maxRequests) {
    const oldest = activeTimestamps[0] ?? nowMs;
    const resetAt = oldest + windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - nowMs) / 1000));
    buckets.set(safeKey, { timestamps: activeTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
      resetAt,
    };
  }

  activeTimestamps.push(nowMs);
  buckets.set(safeKey, { timestamps: activeTimestamps });
  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - activeTimestamps.length),
    retryAfterSeconds: 0,
    resetAt: (activeTimestamps[0] ?? nowMs) + windowMs,
  };
}

/**
 * Async limiter that uses the configured store (shared when Upstash is set).
 * Falls back to the in-memory path if the shared store errors, so a Redis blip
 * degrades to per-instance limiting instead of taking the route down.
 */
export async function checkRateLimitAsync(
  key: string,
  config: RateLimitConfig,
  nowMs: number = Date.now()
): Promise<RateLimitResult> {
  const store = getRateLimitStore();
  if (store === memoryStore) return checkRateLimit(key, config, nowMs);
  try {
    return await store.hit(key, config, nowMs);
  } catch {
    return checkRateLimit(key, config, nowMs);
  }
}

export function clearRateLimitBuckets(): void {
  buckets.clear();
}

/**
 * Resolve the caller's IP for rate-limit keying.
 *
 * Platform-set headers (`cf-connecting-ip`, `x-real-ip`) are written by the
 * edge/proxy and cannot be spoofed by the client, so they are trusted first.
 * `x-forwarded-for` is client-controllable, so it is only a last-resort
 * fallback — otherwise an attacker could rotate a fake IP per request and
 * bypass the limiter entirely (burning paid AI quota).
 */
export function getClientIpFromHeaders(headers: {
  get(name: string): string | null;
}): string {
  const cfIp = headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;

  const realIp = headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown-client';
}
