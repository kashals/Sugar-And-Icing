import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';
const supabaseHost = (() => {
    try {
        return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'https://mqmsqinuwiaujbmzbngh.supabase.co').host;
    } catch {
        return 'mqmsqinuwiaujbmzbngh.supabase.co';
    }
})();
const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://js.stripe.com',
    'https://challenges.cloudflare.com',
    'https://www.googletagmanager.com',
].join(' ');

const nextConfig: NextConfig = {
    reactStrictMode: true,
    poweredByHeader: false,
    compress: true,
    turbopack: {
        root: process.cwd(),
    },
    experimental: {
        optimizePackageImports: [
            'lucide-react',
            '@tabler/icons-react',
            'recharts',
            'date-fns',
            'framer-motion',
        ],
    },
    images: {
        formats: ['image/avif', 'image/webp'],
        remotePatterns: [
            {
                protocol: 'https',
                hostname: supabaseHost,
                port: '',
                pathname: '/storage/v1/object/public/**',
            },
        ],
    },
    async headers() {
        return [
            {
                source: '/(.*)',
                headers: [
                    {
                        key: 'Content-Security-Policy',
                        value: [
                            "default-src 'self'",
                            `script-src ${scriptSrc}`,
                            "style-src 'self' 'unsafe-inline'",
                            `img-src 'self' blob: data: https://${supabaseHost} https://*.google-analytics.com`,
                            `media-src 'self' blob: https://${supabaseHost}`,
                            "font-src 'self' data:",
                            `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://api.stripe.com https://challenges.cloudflare.com https://*.google-analytics.com https://*.analytics.google.com`,
                            "frame-src 'self' https://js.stripe.com https://challenges.cloudflare.com",
                            "frame-ancestors 'none'",
                            "object-src 'none'",
                            "base-uri 'self'",
                            "form-action 'self'",
                            ...(isDev ? [] : ['upgrade-insecure-requests']),
                        ].join('; '),
                    },
                    {
                        key: 'Cross-Origin-Opener-Policy',
                        value: 'same-origin-allow-popups',
                    },
                    {
                        key: 'Strict-Transport-Security',
                        value: 'max-age=63072000; includeSubDomains; preload',
                    },
                    {
                        key: 'Permissions-Policy',
                        value: 'camera=(), microphone=(), geolocation=()',
                    },
                    {
                        key: 'X-Frame-Options',
                        value: 'DENY',
                    },
                    {
                        key: 'X-Content-Type-Options',
                        value: 'nosniff',
                    },
                    {
                        key: 'Referrer-Policy',
                        value: 'strict-origin-when-cross-origin',
                    },
                ],
            },
        ];
    },
};

export default nextConfig;
