import { type NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { accountRatelimit, getClientIp, paymentRatelimit } from '@/lib/ratelimit';

const PROTECTED_PREFIXES = ['/profile', '/orders', '/account', '/checkout', '/inbox', '/rate-order'];

export async function middleware(request: NextRequest) {
    let response = NextResponse.next({
        request: {
            headers: request.headers,
        },
    });

    const pathname = request.nextUrl.pathname;

    if (pathname.startsWith('/api/webhooks') || pathname.startsWith('/auth/callback')) {
        return response;
    }

    if (pathname.startsWith('/api/payment') && paymentRatelimit) {
        const ip = getClientIp(request.headers);
        try {
            const { success } = await paymentRatelimit.limit(`payment:${ip}`);
            if (!success) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        } catch (error) {
            console.error('Payment rate limit error:', error instanceof Error ? error.message : 'unknown');
        }
    }

    if (pathname.startsWith('/api/account') && accountRatelimit) {
        const ip = getClientIp(request.headers);
        try {
            const { success } = await accountRatelimit.limit(`account:${ip}`);
            if (!success) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        } catch (error) {
            console.error('Account rate limit error:', error instanceof Error ? error.message : 'unknown');
        }
    }

    const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    const isAdminRoute = pathname.startsWith('/admin');
    const hasAuthCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith('sb-'));

    if (!hasAuthCookie) {
        if (isProtected || isAdminRoute) {
            const url = request.nextUrl.clone();
            url.pathname = '/login';
            url.searchParams.set('redirect', isAdminRoute ? pathname : `${pathname}${request.nextUrl.search}`);
            return NextResponse.redirect(url);
        }
        return response;
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
        return response;
    }

    const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
            getAll() {
                return request.cookies.getAll();
            },
            setAll(cookiesToSet) {
                cookiesToSet.forEach(({ name, value }) => {
                    request.cookies.set(name, value);
                });
                response = NextResponse.next({
                    request: {
                        headers: request.headers,
                    },
                });
                cookiesToSet.forEach(({ name, value, options }) => {
                    response.cookies.set(name, value, options);
                });
            },
        },
    });

    const { data: { user } } = await supabase.auth.getUser();

    const url = request.nextUrl.clone();

    if (isProtected && !user) {
        url.pathname = '/login';
        url.searchParams.set('redirect', `${pathname}${request.nextUrl.search}`);
        return NextResponse.redirect(url);
    }

    if (isAdminRoute) {
        if (!user) {
            url.pathname = '/login';
            url.searchParams.set('redirect', pathname);
            return NextResponse.redirect(url);
        }

        const { data: profile } = await supabase
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .single();

        if (!profile || profile.role !== 'admin') {
            url.pathname = '/';
            url.searchParams.delete('redirect');
            url.searchParams.set('error', 'unauthorized');
            return NextResponse.redirect(url);
        }
    }

    return response;
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)',
    ],
};
