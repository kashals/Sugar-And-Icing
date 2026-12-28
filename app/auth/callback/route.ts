import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';

function decodeCookiePath(value: string | undefined): string | null {
    if (!value) return null;
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

function redirectAndClearOAuthCookie(url: string): NextResponse {
    const response = NextResponse.redirect(url);
    response.cookies.delete('sai_oauth_next');
    return response;
}

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const oauthError = searchParams.get('error');
    const cookieStore = await cookies();
    const cookieNext = decodeCookiePath(cookieStore.get('sai_oauth_next')?.value);
    const next = getSafeRedirectPath(
        searchParams.get('next') ?? searchParams.get('redirect') ?? cookieNext,
        '/profile'
    );

    if (oauthError) {
        const cleanErr = oauthError.replace(/[\r\n]/g, ' ').slice(0, 120);
        const cleanDesc = (searchParams.get('error_description') ?? '')
            .replace(/[\r\n]/g, ' ')
            .slice(0, 120);
        console.error('OAuth callback error:', cleanErr, cleanDesc);
        const errorCode = oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed';
        return redirectAndClearOAuthCookie(`${origin}/login?error=${errorCode}`);
    }

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            return redirectAndClearOAuthCookie(`${origin}${next}`);
        }
        console.error('OAuth code exchange failed:', error.message);
        return redirectAndClearOAuthCookie(`${origin}/login?error=oauth_failed`);
    }

    return redirectAndClearOAuthCookie(`${origin}/login?error=link_expired`);
}
