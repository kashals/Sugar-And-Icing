import { type NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { checkRateLimit, getClientIp } from '@/lib/ratelimit';

const PROTECTED_PREFIXES = ['/profile', '/orders', '/account', '/checkout', '/inbox', '/messages', '/rate-order'];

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

    if (pathname.startsWith('/api/payment')) {
        const allowed = await checkRateLimit('payment', getClientIp(request.headers));
        if (!allowed) {
            return NextResponse.json(
                { error: 'Too many requests. Please wait a moment and try again.' },
                { status: 429 }
            );
        }
    }

    if (pathname.startsWith('/api/account')) {
        const allowed = await checkRateLimit('account', getClientIp(request.headers));
        if (!allowed) {
            return NextResponse.json(
                { error: 'Too many requests. Please wait a moment and try again.' },
                { status: 429 }
            );
        }
    }

    if (pathname.startsWith('/api/reviews')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            const allowed = await checkRateLimit('reviews', getClientIp(request.headers));
            if (!allowed) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        }
    }

    if (pathname.startsWith('/api/admin/products/drafts')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            const allowed = await checkRateLimit('adminDrafts', getClientIp(request.headers));
            if (!allowed) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        }
        return response;
    }

    if (pathname.startsWith('/api/chat')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            const isActivityPing =
                pathname.endsWith('/typing') || pathname.endsWith('/read');
            const allowed = await checkRateLimit(
                isActivityPing ? 'chatActivity' : 'chat',
                getClientIp(request.headers)
            );
            if (!allowed) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        } else {
            const allowed = await checkRateLimit('chatRead', getClientIp(request.headers));
            if (!allowed) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        }
        return response;
    }

    if (pathname.startsWith('/api/admin/chat')) {
        if (request.method !== 'GET' && request.method !== 'HEAD') {
            const allowed = await checkRateLimit('adminChat', getClientIp(request.headers));
            if (!allowed) {
                return NextResponse.json(
                    { error: 'Too many requests. Please wait a moment and try again.' },
                    { status: 429 }
                );
            }
        }
        return response;
    }

    const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
    const isAdminRoute = pathname.startsWith('/admin');

    if (!isProtected && !isAdminRoute) {
        return response;
    }

    const hasAuthCookie = request.cookies.getAll().some((cookie) => cookie.name.startsWith('sb-'));

    if (!hasAuthCookie) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        url.searchParams.set('redirect', isAdminRoute ? pathname : `${pathname}${request.nextUrl.search}`);
        return NextResponse.redirect(url);
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
        const url = request.nextUrl.clone();
        url.pathname = '/login';
        url.searchParams.set('error', 'session_expired');
        return NextResponse.redirect(url);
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

    if (!user) {
        url.pathname = '/login';
        url.searchParams.set('redirect', isAdminRoute ? pathname : `${pathname}${request.nextUrl.search}`);
        return NextResponse.redirect(url);
    }

    const { data: profile } = await supabase
        .from('profiles')
        .select('role, deactivated_at')
        .eq('id', user.id)
        .maybeSingle();

    if (!profile || profile.deactivated_at) {
        url.pathname = '/login';
        url.searchParams.delete('redirect');
        url.searchParams.set('error', 'deactivated');
        return NextResponse.redirect(url);
    }

    if (isAdminRoute && profile.role !== 'admin') {
        url.pathname = '/';
        url.searchParams.delete('redirect');
        url.searchParams.set('error', 'unauthorized');
        return NextResponse.redirect(url);
    }

    return response;
}

export const config = {
    matcher: [
        '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif)$).*)',
    ],
};
