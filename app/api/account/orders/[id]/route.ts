import { NextResponse } from 'next/server';
import { getActiveUser } from '@/lib/auth/getActiveUser';
import { createAdminClient } from '@/lib/supabase/admin';
import { orderUpdateSchema, uuidSchema } from '@/lib/validations';
import { isSameOrigin } from '@/lib/security/origin';
import { OFFLINE_PAYMENT_METHODS } from '@/lib/pricing';
import { sanitizePlainText } from '@/lib/input-guards';
import type { Json } from '@/types/supabase';

function getMalaysiaStartOfDayUtc(offsetDays: number): Date {
    const nowUtc8 = new Date(Date.now() + 8 * 60 * 60 * 1000);
    const y = nowUtc8.getUTCFullYear();
    const m = nowUtc8.getUTCMonth();
    const d = nowUtc8.getUTCDate() + offsetDays;
    return new Date(Date.UTC(y, m, d, 0, 0, 0) - 8 * 60 * 60 * 1000);
}

export async function PATCH(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const params = await props.params;
        const parsedId = uuidSchema.safeParse(params.id);
        if (!parsedId.success) {
            return NextResponse.json({ error: 'Invalid order identifier.' }, { status: 400 });
        }

        const active = await getActiveUser();
        if (!active) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }
        const { user } = active;

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = orderUpdateSchema.safeParse(rawBody);

        if (!parsed.success) {
            const message = parsed.error.issues[0]?.message ?? 'Invalid order update payload.';
            return NextResponse.json({ error: message }, { status: 400 });
        }

        const {
            deliveryType,
            deliveryAddressSnapshot,
            deliveryDate,
            deliverySlot,
            paymentMethod,
        } = parsed.data;

        const isoDate = deliveryDate ? new Date(deliveryDate) : null;
        if (isoDate && Number.isNaN(isoDate.getTime())) {
            return NextResponse.json({ error: 'Invalid delivery or pickup date.' }, { status: 400 });
        }

        const admin = createAdminClient();

        const { data: order, error: orderFetchError } = await admin
            .from('orders')
            .select('id, user_id, status, quote_offer_id, delivery_type, payment_method')
            .eq('id', parsedId.data)
            .eq('user_id', user.id)
            .maybeSingle();

        if (orderFetchError) {
            console.error('Error checking order ownership:', orderFetchError.message);
            return NextResponse.json({ error: 'Unable to update order details.' }, { status: 500 });
        }

        if (!order) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        if (order.status !== 'pending_payment') {
            return NextResponse.json(
                { error: 'Order can no longer be modified.' },
                { status: 409 }
            );
        }

        const existingMethod = (order.payment_method ?? '').toLowerCase();
        if ((OFFLINE_PAYMENT_METHODS as readonly string[]).includes(existingMethod)) {
            return NextResponse.json(
                { error: 'Offline orders cannot be modified online.' },
                { status: 409 }
            );
        }

        if (order.quote_offer_id && deliveryType !== order.delivery_type) {
            return NextResponse.json(
                { error: 'Delivery option is locked to the accepted quote offer.' },
                { status: 409 }
            );
        }

        const [{ data: settings }, { data: orderItems }] = await Promise.all([
            admin
                .from('store_settings')
                .select('delivery_postcodes, delivery_slots')
                .eq('id', 1)
                .maybeSingle(),
            admin
                .from('order_items')
                .select('products(min_notice_days)')
                .eq('order_id', parsedId.data),
        ]);

        if (isoDate) {
            const maxNoticeDays = (orderItems ?? []).reduce((max, item) => {
                const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                const notice = typeof prod?.min_notice_days === 'number' ? prod.min_notice_days : 0;
                return Math.max(max, notice);
            }, 0);
            const earliestAllowed = getMalaysiaStartOfDayUtc(maxNoticeDays);
            const latestAllowed = getMalaysiaStartOfDayUtc(180);
            if (isoDate.getTime() < earliestAllowed.getTime()) {
                return NextResponse.json(
                    {
                        error:
                            maxNoticeDays > 0
                                ? `Selected date must be at least ${maxNoticeDays} day(s) in advance.`
                                : 'Selected delivery or pickup date cannot be in the past.',
                    },
                    { status: 400 }
                );
            }
            if (isoDate.getTime() > latestAllowed.getTime()) {
                return NextResponse.json(
                    { error: 'Selected date cannot be more than 180 days in advance.' },
                    { status: 400 }
                );
            }
        }

        if (deliverySlot && settings?.delivery_slots && settings.delivery_slots.length > 0) {
            if (!settings.delivery_slots.includes(deliverySlot)) {
                return NextResponse.json(
                    { error: 'Please choose an available delivery or pickup time slot.' },
                    { status: 400 }
                );
            }
        }

        if (deliveryType === 'delivery') {
            if (!deliveryAddressSnapshot) {
                return NextResponse.json({ error: 'Delivery address is required.' }, { status: 400 });
            }

            const allowedPostcodes =
                settings?.delivery_postcodes && settings.delivery_postcodes.length > 0
                    ? settings.delivery_postcodes
                    : ['50470'];

            if (!allowedPostcodes.includes(deliveryAddressSnapshot.postcode)) {
                return NextResponse.json(
                    { error: `Delivery is currently unavailable for postcode ${deliveryAddressSnapshot.postcode}.` },
                    { status: 400 }
                );
            }
        }

        const sanitizedAddressSnapshot =
            deliveryType === 'delivery' && deliveryAddressSnapshot
                ? {
                      ...deliveryAddressSnapshot,
                      address_line1: sanitizePlainText(deliveryAddressSnapshot.address_line1, 200),
                      ...(deliveryAddressSnapshot.address_line2
                          ? { address_line2: sanitizePlainText(deliveryAddressSnapshot.address_line2, 200) }
                          : {}),
                      city: sanitizePlainText(deliveryAddressSnapshot.city, 100),
                      state: sanitizePlainText(deliveryAddressSnapshot.state, 100),
                      postcode: sanitizePlainText(deliveryAddressSnapshot.postcode, 16),
                      ...(deliveryAddressSnapshot.label
                          ? { label: sanitizePlainText(deliveryAddressSnapshot.label, 60) }
                          : {}),
                  }
                : null;

        const { data: updated, error } = await admin
            .from('orders')
            .update({
                delivery_type: deliveryType,
                delivery_address_snapshot: sanitizedAddressSnapshot as unknown as Json,
                delivery_date: isoDate ? isoDate.toISOString() : null,
                delivery_slot: deliverySlot ?? null,
                ...(paymentMethod ? { payment_method: paymentMethod } : {}),
                updated_at: new Date().toISOString(),
            })
            .eq('id', parsedId.data)
            .eq('user_id', user.id)
            .eq('status', 'pending_payment')
            .or(`payment_method.is.null,payment_method.not.in.(${OFFLINE_PAYMENT_METHODS.join(',')})`)
            .select('id');

        if (error) {
            console.error('Error updating order:', error.message);
            return NextResponse.json({ error: 'Unable to update order details.' }, { status: 500 });
        }

        if (!updated || updated.length === 0) {
            return NextResponse.json(
                { error: 'Order not found or can no longer be modified.' },
                { status: 404 }
            );
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('PATCH /api/account/orders/[id] error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to update order details.' }, { status: 500 });
    }
}
