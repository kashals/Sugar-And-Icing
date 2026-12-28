import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';

export async function GET(request: Request) {
    const { searchParams, origin } = new URL(request.url);
    const code = searchParams.get('code');
    const oauthError = searchParams.get('error');
    const next = getSafeRedirectPath(searchParams.get('next') ?? searchParams.get('redirect'), '/profile');

    if (oauthError) {
        const errorCode = oauthError === 'access_denied' ? 'oauth_cancelled' : 'oauth_failed';
        return NextResponse.redirect(`${origin}/login?error=${errorCode}`);
    }

    if (code) {
        const supabase = await createClient();
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        if (!error) {
            return NextResponse.redirect(`${origin}${next}`);
        }
        return NextResponse.redirect(`${origin}/login?error=link_expired`);
    }

    return NextResponse.redirect(`${origin}/login?error=link_expired`);
}
