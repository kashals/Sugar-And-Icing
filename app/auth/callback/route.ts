import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const oauthError = searchParams.get('error');
    const next = getSafeRedirectPath(searchParams.get('next') ?? searchParams.get('redirect'), '/profile');

    if (oauthError) {
        const cleanErr = oauthError.replace(/[\r\n]/g, ' ').slice(0, 120);
        const cleanDesc = (searchParams.get('error_description') ?? '')
            .replace(/[\r\n]/g, ' ')
            .slice(0, 120);
        console.error('OAuth callback error:', cleanErr, cleanDesc);
        const errorCode = oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed';
        return NextResponse.redirect(`${origin}/login?error=${errorCode}`);
    }

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            return NextResponse.redirect(`${origin}${next}`);
        }
        console.error('OAuth code exchange failed:', error.message);
        return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
    }

    return NextResponse.redirect(`${origin}/login?error=link_expired`);
}
