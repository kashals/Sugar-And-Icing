import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';

function createRedisClient(): Redis | null {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    return new Redis({ url, token });
}

const redis = createRedisClient();

export const paymentRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(10, '60 s'),
          analytics: false,
          prefix: '@sugar-icing/payment',
      })
    : null;

export const accountRatelimit = redis
    ? new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(15, '60 s'),
          analytics: false,
          prefix: '@sugar-icing/account',
      })
    : null;

export const ratelimit = paymentRatelimit;

export function getClientIp(headers: Headers): string {
    const realIp = headers.get('x-real-ip')?.trim();
    if (realIp) return realIp;

    const cfIp = headers.get('cf-connecting-ip')?.trim();
    if (cfIp) return cfIp;

    const forwarded = headers.get('x-forwarded-for');
    if (forwarded) {
        const first = forwarded.split(',')[0]?.trim();
        if (first) return first;
    }

    return '127.0.0.1';
}
