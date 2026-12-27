import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { orderUpdateSchema, uuidSchema } from '@/lib/validations';
import { isSameOrigin } from '@/lib/security/origin';
import type { Json } from '@/types/supabase';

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

        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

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

        if (deliveryType === 'delivery') {
            if (!deliveryAddressSnapshot) {
                return NextResponse.json({ error: 'Delivery address is required.' }, { status: 400 });
            }

            const { data: settings } = await admin
                .from('store_settings')
                .select('delivery_postcodes')
                .eq('id', 1)
                .maybeSingle();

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

        const { data: updated, error } = await admin
            .from('orders')
            .update({
                delivery_type: deliveryType,
                delivery_address_snapshot: (deliveryType === 'delivery' ? deliveryAddressSnapshot ?? null : null) as unknown as Json,
                delivery_date: isoDate ? isoDate.toISOString() : null,
                delivery_slot: deliverySlot ?? null,
                payment_method: paymentMethod ?? 'card',
                updated_at: new Date().toISOString(),
            })
            .eq('id', parsedId.data)
            .eq('user_id', user.id)
            .eq('status', 'pending_payment')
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
