import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';
import { SITE_URL } from '@/lib/site';

function decodeCookiePath(value: string | undefined): string | null {
    if (!value) return null;
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

function sanitizeLogText(value: string | null | undefined): string {
    return (value ?? '').replace(/[\r\n]+/g, ' ').slice(0, 120);
}

function resolveSafeOrigin(request: Request): string {
    const allowedOrigins = new Set<string>([SITE_URL]);
    if (process.env.VERCEL_URL) {
        try {
            allowedOrigins.add(new URL(`https://${process.env.VERCEL_URL}`).origin);
        } catch {
            // Ignore malformed VERCEL_URL
        }
    }
    if (process.env.NODE_ENV === 'development') {
        allowedOrigins.add('http://localhost:3000');
        allowedOrigins.add('http://127.0.0.1:3000');
    }

    const candidates: string[] = [];
    const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() || 'https';
    if (forwardedHost && (forwardedProto === 'https' || forwardedProto === 'http')) {
        candidates.push(`${forwardedProto}://${forwardedHost}`);
    }
    try {
        candidates.push(new URL(request.url).origin);
    } catch {
        // Ignore malformed request URL
    }

    for (const candidate of candidates) {
        if (allowedOrigins.has(candidate)) {
            return candidate;
        }
    }
    return SITE_URL;
}

function isValidOAuthCode(code: string): boolean {
    return code.length > 0 && code.length <= 512 && !/[\u0000-\u001F\u007F]/.test(code);
}

function redirectAndClearOAuthCookie(url: string, isHttps: boolean): NextResponse {
    const response = NextResponse.redirect(url);
    response.cookies.set('sai_oauth_next', '', {
        path: '/',
        maxAge: 0,
        sameSite: 'lax',
        secure: isHttps,
    });
    return response;
}

export async function GET(request: Request) {
    const { searchParams } = new URL(request.url);
    const safeOrigin = resolveSafeOrigin(request);
    const isHttps = safeOrigin.startsWith('https:');
    const code = searchParams.get('code');
    const oauthError = searchParams.get('error');
    const cookieStore = await cookies();
    const cookieNext = decodeCookiePath(cookieStore.get('sai_oauth_next')?.value);
    const next = getSafeRedirectPath(
        searchParams.get('next') ?? searchParams.get('redirect') ?? cookieNext,
        '/profile'
    );

    if (oauthError) {
        console.error(
            'OAuth callback error:',
            sanitizeLogText(oauthError),
            sanitizeLogText(searchParams.get('error_description'))
        );
        const errorCode = oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed';
        return redirectAndClearOAuthCookie(`${safeOrigin}/login?error=${errorCode}`, isHttps);
    }

    if (code) {
        if (!isValidOAuthCode(code)) {
            return redirectAndClearOAuthCookie(`${safeOrigin}/login?error=oauth_failed`, isHttps);
        }
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            return redirectAndClearOAuthCookie(`${safeOrigin}${next}`, isHttps);
        }
        console.error('OAuth code exchange failed:', sanitizeLogText(error.message));
        return redirectAndClearOAuthCookie(`${safeOrigin}/login?error=oauth_failed`, isHttps);
    }

    return redirectAndClearOAuthCookie(`${safeOrigin}/login?error=link_expired`, isHttps);
}
