import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { getActiveUser } from '@/lib/auth/getActiveUser';
import { createAdminClient } from '@/lib/supabase/admin';
import { paymentVerifySchema } from '@/lib/validations';
import { isSameOrigin } from '@/lib/security/origin';
import { REVENUE_ORDER_STATUSES, isSafeStripeReceiptUrl } from '@/lib/pricing';

function extractChargeDetails(intent: Stripe.PaymentIntent): {
    receiptUrl: string | null;
    paymentMethod: string | null;
} {
    const latestCharge = intent.latest_charge;
    if (latestCharge && typeof latestCharge !== 'string') {
        const receiptUrl = isSafeStripeReceiptUrl(latestCharge.receipt_url)
            ? (latestCharge.receipt_url ?? null)
            : null;
        const paymentMethod = latestCharge.payment_method_details?.type ?? null;
        return { receiptUrl, paymentMethod };
    }
    return { receiptUrl: null, paymentMethod: null };
}

export async function POST(req: Request) {
    try {
        if (!isSameOrigin(req)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const active = await getActiveUser();
        if (!active) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }
        const { user } = active;

        const rawBody: unknown = await req.json().catch(() => null);
        const parsed = paymentVerifySchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid verification request.' }, { status: 400 });
        }

        const { orderId, paymentIntentId } = parsed.data;
        const admin = createAdminClient();

        if (orderId) {
            const { data: ownedOrder, error: ownedError } = await admin
                .from('orders')
                .select('id, user_id, stripe_payment_intent_id')
                .eq('id', orderId)
                .eq('user_id', user.id)
                .maybeSingle();

            if (ownedError || !ownedOrder) {
                return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
            }
            if (ownedOrder.stripe_payment_intent_id && ownedOrder.stripe_payment_intent_id !== paymentIntentId) {
                return NextResponse.json({ error: 'Payment reference does not match this order.' }, { status: 400 });
            }
        }

        let intent: Stripe.PaymentIntent;
        try {
            intent = await stripe.paymentIntents.retrieve(paymentIntentId, {
                expand: ['latest_charge'],
            });
        } catch {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        const derivedOrderId = intent.metadata.order_id;
        if (!derivedOrderId || (orderId && orderId !== derivedOrderId)) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        if (intent.metadata.user_id && intent.metadata.user_id !== user.id) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        const { data: order, error: orderError } = await admin
            .from('orders')
            .select('id, user_id, status, total_amount, stripe_payment_intent_id, quote_offer_id')
            .eq('id', derivedOrderId)
            .single();

        if (orderError || !order || order.user_id !== user.id) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        if (order.stripe_payment_intent_id && order.stripe_payment_intent_id !== intent.id) {
            return NextResponse.json({ error: 'Payment reference does not match this order.' }, { status: 400 });
        }

        if (intent.status !== 'succeeded') {
            return NextResponse.json({ success: false, status: intent.status });
        }

        const expectedAmount = Math.round(Number(order.total_amount) * 100);
        if (intent.currency !== 'myr' || intent.amount_received !== expectedAmount) {
            console.error('Payment amount mismatch for order:', order.id);
            return NextResponse.json({ error: 'Payment verification mismatch.' }, { status: 400 });
        }

        if (order.status !== 'pending_payment') {
            const isPaidStatus = (REVENUE_ORDER_STATUSES as readonly string[]).includes(order.status.toLowerCase());
            if (!isPaidStatus) {
                return NextResponse.json(
                    { success: false, status: order.status, error: 'Order is no longer active.' },
                    { status: 409 }
                );
            }
            return NextResponse.json({
                success: true,
                status: order.status,
                totalAmount: Number(order.total_amount),
            });
        }

        const { receiptUrl, paymentMethod } = extractChargeDetails(intent);
        const { data: transitioned, error: updateError } = await admin
            .from('orders')
            .update({
                status: 'paid',
                receipt_url: receiptUrl,
                ...(paymentMethod ? { payment_method: paymentMethod } : {}),
                stripe_payment_intent_id: intent.id,
                updated_at: new Date().toISOString(),
            })
            .eq('id', order.id)
            .eq('status', 'pending_payment')
            .select('id');

        if (updateError) {
            console.error('Order update error during verify:', updateError.message);
            return NextResponse.json({ error: 'Unable to update order status.' }, { status: 500 });
        }

        if (transitioned && transitioned.length > 0) {
            const { error: soldErr } = await admin.rpc('increment_times_sold_atomic', { p_order_id: order.id });
            if (soldErr) console.error('increment_times_sold_atomic failed during verify:', soldErr.message);
            if (!order.quote_offer_id) {
                await admin.from('cart_items').delete().eq('user_id', user.id);
            }
        }

        return NextResponse.json({
            success: true,
            status: 'paid',
            totalAmount: Number(order.total_amount),
        });
    } catch (error) {
        console.error('Payment verification error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to verify payment.' }, { status: 500 });
    }
}
