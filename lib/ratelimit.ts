import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

function createRedisClient(): Redis | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    return new Redis({ url, token, retry: false });
}

const redis = createRedisClient();

const LIMITS = {
    payment: { max: 10, windowMs: 60_000, prefix: '@sugar-icing/payment' },
    account: { max: 15, windowMs: 60_000, prefix: '@sugar-icing/account' },
    reviews: { max: 10, windowMs: 60_000, prefix: '@sugar-icing/reviews' },
    chat: { max: 25, windowMs: 60_000, prefix: '@sugar-icing/chat' },
    chatRead: { max: 120, windowMs: 60_000, prefix: '@sugar-icing/chat-read' },
    chatActivity: { max: 60, windowMs: 60_000, prefix: '@sugar-icing/chat-activity' },
    chatUpload: { max: 10, windowMs: 60_000, prefix: '@sugar-icing/chat-upload' },
    adminChat: { max: 60, windowMs: 60_000, prefix: '@sugar-icing/admin-chat' },
    adminDrafts: { max: 30, windowMs: 60_000, prefix: '@sugar-icing/admin-drafts' },
} as const;

export type RateLimitBucket = keyof typeof LIMITS;

export const paymentRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.payment.max, '60 s'),
          analytics: false,
          prefix: LIMITS.payment.prefix,
      })
    : null;

export const accountRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.account.max, '60 s'),
          analytics: false,
          prefix: LIMITS.account.prefix,
      })
    : null;

export const reviewsRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.reviews.max, '60 s'),
          analytics: false,
          prefix: LIMITS.reviews.prefix,
      })
    : null;

export const chatRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.chat.max, '60 s'),
          analytics: false,
          prefix: LIMITS.chat.prefix,
      })
    : null;

export const chatReadRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.chatRead.max, '60 s'),
          analytics: false,
          prefix: LIMITS.chatRead.prefix,
      })
    : null;

export const chatActivityRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.chatActivity.max, '60 s'),
          analytics: false,
          prefix: LIMITS.chatActivity.prefix,
      })
    : null;

export const chatUploadRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.chatUpload.max, '60 s'),
          analytics: false,
          prefix: LIMITS.chatUpload.prefix,
      })
    : null;

export const adminChatRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.adminChat.max, '60 s'),
          analytics: false,
          prefix: LIMITS.adminChat.prefix,
      })
    : null;

export const adminDraftsRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(LIMITS.adminDrafts.max, '60 s'),
          analytics: false,
          prefix: LIMITS.adminDrafts.prefix,
      })
    : null;

export const ratelimit = paymentRatelimit;

const LIMITERS: Record<RateLimitBucket, Ratelimit | null> = {
    payment: paymentRatelimit,
    account: accountRatelimit,
    reviews: reviewsRatelimit,
    chat: chatRatelimit,
    chatRead: chatReadRatelimit,
    chatActivity: chatActivityRatelimit,
    chatUpload: chatUploadRatelimit,
    adminChat: adminChatRatelimit,
    adminDrafts: adminDraftsRatelimit,
};

const REDIS_COOLDOWN_MS = 60_000;
const MAX_FALLBACK_KEYS = 2_000;

let redisCooldownUntil = 0;
const fallbackWindows = new Map<string, number[]>();

function checkMemoryRateLimit(bucket: RateLimitBucket, key: string): boolean {
    const { max, windowMs } = LIMITS[bucket];
    const now = Date.now();
    const cutoff = now - windowMs;
    const mapKey = `${bucket}:${key}`;
    const existing = fallbackWindows.get(mapKey);
    const active = existing ? existing.filter((ts) => ts > cutoff) : [];

    if (active.length >= max) {
        fallbackWindows.set(mapKey, active);
        return false;
    }

    active.push(now);
    if (!fallbackWindows.has(mapKey) && fallbackWindows.size >= MAX_FALLBACK_KEYS) {
        const pruneCutoff = now - 60_000;
        for (const [k, timestamps] of fallbackWindows.entries()) {
            const last = timestamps[timestamps.length - 1];
            if (!last || last <= pruneCutoff) {
                fallbackWindows.delete(k);
            }
        }
        if (fallbackWindows.size >= MAX_FALLBACK_KEYS) {
            const oldestKey = fallbackWindows.keys().next().value;
            if (oldestKey) fallbackWindows.delete(oldestKey);
        }
    }
    fallbackWindows.set(mapKey, active);
    return true;
}

export async function checkRateLimit(bucket: RateLimitBucket, key: string): Promise<boolean> {
    const limiter = LIMITERS[bucket];
    if (limiter && Date.now() >= redisCooldownUntil) {
        try {
            const { success } = await limiter.limit(`${bucket}:${key}`);
            return success;
        } catch (error) {
            redisCooldownUntil = Date.now() + REDIS_COOLDOWN_MS;
            console.error(
                `${bucket} rate limit error (using in-memory fallback for 60s):`,
                error instanceof Error ? error.message : 'unknown'
            );
        }
    }
    return checkMemoryRateLimit(bucket, key);
}

export function getClientIp(headers: Headers): string {
    const vercelForwarded = headers.get('x-vercel-forwarded-for');
    if (vercelForwarded) {
        const first = vercelForwarded.split(',')[0]?.trim();
        if (first) return first;
    }

    const realIp = headers.get('x-real-ip')?.trim();
    if (realIp) return realIp;

    const forwarded = headers.get('x-forwarded-for');
    if (forwarded) {
        const first = forwarded.split(',')[0]?.trim();
        if (first) return first;
    }

    return '127.0.0.1';
}
