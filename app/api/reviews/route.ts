import { NextResponse } from 'next/server';
import { getActiveUser } from '@/lib/auth/getActiveUser';
import { createAdminClient } from '@/lib/supabase/admin';
import { reviewSubmitSchema } from '@/lib/validations';
import { isSameOrigin } from '@/lib/security/origin';
import { checkRateLimit } from '@/lib/ratelimit';
import { sanitizePlainText } from '@/lib/input-guards';
import { getAllowedStorageOrigin } from '@/lib/config';

const REVIEWS_STORAGE_PREFIX = '/storage/v1/object/public/reviews/';
const IMAGE_EXT_REGEX = /\.(?:jpe?g|png|webp)$/i;
const VIDEO_EXT_REGEX = /\.(?:mp4|webm|mov)$/i;

function filterAllowedMediaUrls(
    urls: string[] | null | undefined,
    expectedSubPrefix: string,
    extRegex: RegExp
): string[] | null {
    if (!urls || urls.length === 0) return null;
    const allowedOrigin = getAllowedStorageOrigin();
    if (!allowedOrigin) return null;

    const clean = urls.filter((raw) => {
        try {
            const parsed = new URL(raw);
            if (parsed.protocol !== 'https:' || parsed.origin !== allowedOrigin) return false;
            if (parsed.search || parsed.hash) return false;
            if (!parsed.pathname.startsWith(REVIEWS_STORAGE_PREFIX)) return false;
            const decoded = decodeURIComponent(parsed.pathname.slice(REVIEWS_STORAGE_PREFIX.length));
            if (!decoded || decoded.includes('\\') || decoded.includes('\0')) return false;
            if (!decoded.startsWith(expectedSubPrefix)) return false;
            if (!extRegex.test(decoded)) return false;
            return decoded.split('/').every((seg) => seg.length > 0 && seg !== '.' && seg !== '..');
        } catch {
            return false;
        }
    });

    return clean.length > 0 ? clean : null;
}

export async function POST(request: Request) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const active = await getActiveUser();
        if (!active) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }
        const { user } = active;

        const allowed = await checkRateLimit('reviews', user.id);
        if (!allowed) {
            return NextResponse.json(
                { error: 'Too many requests. Please wait a moment and try again.' },
                { status: 429 }
            );
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = reviewSubmitSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? 'Invalid review submission.' },
                { status: 400 }
            );
        }

        const { orderId, productId, rating, comment, images, videoUrls, isAnonymous } = parsed.data;
        const admin = createAdminClient();

        const { data: order, error: orderError } = await admin
            .from('orders')
            .select('id, user_id, status')
            .eq('id', orderId)
            .eq('user_id', user.id)
            .maybeSingle();

        if (orderError || !order) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        const normalizedStatus = order.status.toLowerCase();
        if (normalizedStatus !== 'completed' && normalizedStatus !== 'delivered') {
            return NextResponse.json(
                { error: 'Only completed or delivered orders can be reviewed.' },
                { status: 409 }
            );
        }

        const [{ data: lineItem }, { data: existing }] = await Promise.all([
            admin
                .from('order_items')
                .select('id')
                .eq('order_id', order.id)
                .eq('product_id', productId)
                .limit(1)
                .maybeSingle(),
            admin
                .from('reviews')
                .select('id')
                .eq('order_id', order.id)
                .eq('product_id', productId)
                .eq('user_id', user.id)
                .limit(1)
                .maybeSingle(),
        ]);

        if (!lineItem) {
            return NextResponse.json(
                { error: 'This product was not part of your order.' },
                { status: 403 }
            );
        }

        if (existing) {
            return NextResponse.json({ success: true, skipped: true });
        }

        const cleanComment = comment ? sanitizePlainText(comment, 1000, { allowNewlines: true }) : '';
        const expectedPrefix = `reviews/${user.id}/${order.id}/`;

        const { error: insertError } = await admin.from('reviews').insert({
            product_id: productId,
            user_id: user.id,
            order_id: order.id,
            rating,
            comment: cleanComment || null,
            images: filterAllowedMediaUrls(images, expectedPrefix, IMAGE_EXT_REGEX),
            video_urls: filterAllowedMediaUrls(videoUrls, expectedPrefix, VIDEO_EXT_REGEX),
            is_verified_purchase: true,
            is_anonymous: Boolean(isAnonymous),
        });

        if (insertError) {
            if (insertError.code === '23505') {
                return NextResponse.json({ success: true, skipped: true });
            }
            console.error('Review insert failed:', insertError.message);
            return NextResponse.json({ error: 'Unable to save your review.' }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('POST /api/reviews error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to submit review.' }, { status: 500 });
    }
}
