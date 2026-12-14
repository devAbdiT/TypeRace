import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { NextRequest } from 'next/server';

export type RateLimitBucket =
  | 'createRoom'
  | 'createCustomRoom'
  | 'joinRoom'
  | 'progress'
  | 'finish'
  | 'friendRequest'
  | 'userSearch'
  | 'challengeStart'
  | 'chatTextBurst'
  | 'chatTextMinute'
  | 'chatGuestBurst'
  | 'chatEmote'
  | 'reportUser'
  | 'reportGuest'
  | 'spectate';

// Initialize Upstash Redis client only when credentials are provided
const isRedisConfigured = Boolean(
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
);

const redis = isRedisConfigured
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL!,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

/**
 * Sliding window rate limiters per bucket:
 * - createRoom: 5 per minute per IP (prevents room creation spam)
 * - joinRoom: 20 per minute per IP (allows legitimate lobby joining, blocks brute-force)
 * - progress: 10 per second per playerId (sufficient for 200ms client throttling, blocks DoS)
 * - finish: 5 per minute per playerId (allows retries/reconnects, blocks score injection spam)
 */
const limiters: Record<RateLimitBucket, Ratelimit | null> = redis
  ? {
      createRoom: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, '1 m'),
        prefix: 'typerace:rl:createRoom',
        analytics: true,
      }),
      createCustomRoom: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(3, '1 m'),
        prefix: 'typerace:rl:createCustomRoom',
        analytics: true,
      }),
      joinRoom: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(20, '1 m'),
        prefix: 'typerace:rl:joinRoom',
        analytics: true,
      }),
      progress: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, '1 s'),
        prefix: 'typerace:rl:progress',
        analytics: true,
      }),
      finish: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, '1 m'),
        prefix: 'typerace:rl:finish',
        analytics: true,
      }),
      friendRequest: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, '1 h'),
        prefix: 'typerace:rl:friendRequest',
        analytics: true,
      }),
      userSearch: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(20, '1 m'),
        prefix: 'typerace:rl:userSearch',
        analytics: true,
      }),
      challengeStart: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(10, '1 h'),
        prefix: 'typerace:rl:challengeStart',
        analytics: true,
      }),
      chatTextBurst: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(3, '5 s'),
        prefix: 'typerace:rl:chatTextBurst',
        analytics: true,
      }),
      chatTextMinute: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(30, '1 m'),
        prefix: 'typerace:rl:chatTextMinute',
        analytics: true,
      }),
      chatGuestBurst: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(2, '5 s'),
        prefix: 'typerace:rl:chatGuestBurst',
        analytics: true,
      }),
      chatEmote: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(1, '3 s'),
        prefix: 'typerace:rl:chatEmote',
        analytics: true,
      }),
      reportUser: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(5, '1 h'),
        prefix: 'typerace:rl:reportUser',
        analytics: true,
      }),
      reportGuest: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(2, '1 h'),
        prefix: 'typerace:rl:reportGuest',
        analytics: true,
      }),
      spectate: new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(30, '1 m'),
        prefix: 'typerace:rl:spectate',
        analytics: true,
      }),
    }
  : {
      createRoom: null,
      createCustomRoom: null,
      joinRoom: null,
      progress: null,
      finish: null,
      friendRequest: null,
      userSearch: null,
      challengeStart: null,
      chatTextBurst: null,
      chatTextMinute: null,
      chatGuestBurst: null,
      chatEmote: null,
      reportUser: null,
      reportGuest: null,
      spectate: null,
    };

/**
 * Extracts client IP from headers, handling proxies, load balancers, and local dev fallback.
 */
export function getClientIp(request: Request | NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    // x-forwarded-for can be a comma-separated list of IPs; the first is the client
    const firstIp = forwarded.split(',')[0].trim();
    if (firstIp) return firstIp;
  }

  const realIp = request.headers.get('x-real-ip');
  if (realIp && realIp.trim()) {
    return realIp.trim();
  }

  return '127.0.0.1';
}

/**
 * Checks the rate limit for a given bucket and identifier.
 *
 * RESILIENCE (Fail-Open):
 * If Upstash Redis is not configured or encounters an outage, this helper logs a warning
 * and permits the request ({ ok: true, retryAfterSec: 0 }) so players are not locked out.
 */
export async function checkLimit(
  bucket: RateLimitBucket,
  key: string
): Promise<{ ok: boolean; retryAfterSec: number }> {
  const limiter = limiters[bucket];

  if (!limiter) {
    // Upstash credentials not set (e.g. initial dev setup); fail open gracefully
    return { ok: true, retryAfterSec: 0 };
  }

  try {
    const { success, reset } = await limiter.limit(key);

    if (!success) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((reset - Date.now()) / 1000)
      );
      return { ok: false, retryAfterSec };
    }

    return { ok: true, retryAfterSec: 0 };
  } catch (error) {
    // Upstash down or network glitch: fail open and log so the game continues
    console.warn(`Upstash rate-limiter error for bucket [${bucket}], failing open:`, error);
    return { ok: true, retryAfterSec: 0 };
  }
}

