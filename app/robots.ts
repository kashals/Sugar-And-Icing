import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

const DISALLOWED_PATHS = [
    '/api/',
    '/admin/',
    '/account/',
    '/profile/',
    '/orders/',
    '/cart/',
    '/checkout/',
    '/inbox/',
    '/messages/',
    '/login/',
    '/forgot-password/',
    '/reset-password/',
    '/success/',
    '/rate-order/',
    '/auth/',
];

export default function robots(): MetadataRoute.Robots {
    return {
        rules: [
            {
                userAgent: '*',
                allow: '/',
                disallow: DISALLOWED_PATHS,
            },
            {
                userAgent: [
                    'Googlebot',
                    'Bingbot',
                    'OAI-SearchBot',
                    'ChatGPT-User',
                    'ClaudeBot',
                    'PerplexityBot',
                ],
                allow: '/',
                disallow: DISALLOWED_PATHS,
            },
        ],
        sitemap: `${SITE_URL}/sitemap.xml`,
        host: SITE_URL,
    };
}
