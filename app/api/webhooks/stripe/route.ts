import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { extractStripeChargeInfo, restoreOrderStockAtomic } from '@/lib/stripe-sync';
import { createAdminClient } from '@/lib/supabase/admin';

export async function POST(req: Request) {
    const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!endpointSecret) {
        console.error('STRIPE_WEBHOOK_SECRET is not configured');
        return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 500 });
    }

    const body = await req.text();
    const headersList = await headers();
    const sig = headersList.get('stripe-signature');

    if (!sig) {
        return NextResponse.json({ error: 'Missing webhook signature.' }, { status: 400 });
    }

    let event: Stripe.Event;
    try {
        event = stripe.webhooks.constructEvent(body, sig, endpointSecret);
    } catch (err) {
        console.error('Webhook signature verification failed:', err instanceof Error ? err.message : 'unknown');
        return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
    }

    const admin = createAdminClient();

    const { error: idempotencyError } = await admin
        .from('stripe_events')
        .insert({ id: event.id, type: event.type });

    if (idempotencyError) {
        if (idempotencyError.code === '23505') {
            return NextResponse.json({ received: true, duplicate: true });
        }
        console.error('Failed to record Stripe event:', idempotencyError.message);
        return NextResponse.json({ error: 'Unable to process webhook.' }, { status: 500 });
    }

    if (event.type === 'payment_intent.succeeded') {
        const baseIntent = event.data.object as Stripe.PaymentIntent;
        const orderId = baseIntent.metadata.order_id;
        const userId = baseIntent.metadata.user_id;

        if (!orderId) {
            return NextResponse.json({ received: true });
        }

        const { data: order, error: orderError } = await admin
            .from('orders')
            .select('id, user_id, status, total_amount')
            .eq('id', orderId)
            .maybeSingle();

        if (orderError) {
            console.error('Webhook order lookup transient error:', orderError.message);
            await admin.from('stripe_events').delete().eq('id', event.id);
            return NextResponse.json({ error: 'Database lookup failed.' }, { status: 500 });
        }

        if (!order) {
            console.error('Webhook order not found:', orderId);
            return NextResponse.json({ received: true });
        }

        const expectedAmount = Math.round(Number(order.total_amount) * 100);
        if (baseIntent.currency !== 'myr' || baseIntent.amount_received !== expectedAmount) {
            console.error('Webhook amount mismatch for order:', orderId);
            return NextResponse.json({ received: true });
        }

        let receiptUrl: string | null = null;
        let paymentMethod: string | null = null;
        try {
            const expanded = await stripe.paymentIntents.retrieve(baseIntent.id, {
                expand: ['latest_charge'],
            });
            const details = extractStripeChargeInfo(expanded);
            receiptUrl = details.receiptUrl;
            paymentMethod = details.paymentMethod;
        } catch (err) {
            console.warn('Could not fetch expanded charge for receipt URL:', err instanceof Error ? err.message : 'unknown');
        }

        const { data: transitioned, error: updateError } = await admin
            .from('orders')
            .update({
                status: 'paid',
                receipt_url: receiptUrl,
                ...(paymentMethod ? { payment_method: paymentMethod } : {}),
                stripe_payment_intent_id: baseIntent.id,
                updated_at: new Date().toISOString(),
            })
            .eq('id', orderId)
            .eq('status', 'pending_payment')
            .select('id');

        if (updateError) {
            console.error('Webhook order update error:', updateError.message);
            await admin.from('stripe_events').delete().eq('id', event.id);
            return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
        }

        if (transitioned && transitioned.length > 0) {
            await admin.rpc('increment_times_sold_atomic', { p_order_id: orderId });
            const targetUserId = userId || order.user_id;
            if (targetUserId) {
                await admin.from('cart_items').delete().eq('user_id', targetUserId);
            }
        } else {
            const { data: latestOrder } = await admin
                .from('orders')
                .select('status')
                .eq('id', orderId)
                .maybeSingle();

            if (latestOrder?.status.toLowerCase() === 'cancelled') {
                console.error('CRITICAL: Payment succeeded on already-cancelled order, issuing auto-refund:', orderId);
                try {
                    await stripe.refunds.create(
                        {
                            payment_intent: baseIntent.id,
                            reason: 'duplicate',
                            metadata: { order_id: orderId, auto_refund: 'cancelled_order_race' },
                        },
                        { idempotencyKey: `auto-refund-cancelled-${orderId}-${baseIntent.id}` }
                    );
                } catch (refundErr) {
                    console.error(
                        'CRITICAL: Auto-refund failed for cancelled order:',
                        orderId,
                        refundErr instanceof Error ? refundErr.message : 'unknown'
                    );
                    await admin.from('stripe_events').delete().eq('id', event.id);
                    return NextResponse.json({ error: 'Auto-refund failed.' }, { status: 500 });
                }
            }
        }
    } else if (event.type === 'payment_intent.canceled') {
        const intent = event.data.object as Stripe.PaymentIntent;
        const orderId = intent.metadata.order_id;
        if (orderId) {
            const { data: transitioned, error: cancelError } = await admin
                .from('orders')
                .update({
                    status: 'cancelled',
                    updated_at: new Date().toISOString(),
                })
                .eq('id', orderId)
                .eq('stripe_payment_intent_id', intent.id)
                .eq('status', 'pending_payment')
                .select('id');

            if (cancelError) {
                console.error('Webhook cancel update error:', cancelError.message);
                await admin.from('stripe_events').delete().eq('id', event.id);
                return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
            }

            if (transitioned && transitioned.length > 0) {
                await restoreOrderStockAtomic(admin, orderId);
            }
        }
    } else if (event.type === 'charge.refunded') {
        const charge = event.data.object as Stripe.Charge;
        const piId = typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent?.id;

        const isFullRefund = charge.refunded === true && charge.amount_refunded >= charge.amount;
        if (piId && isFullRefund) {
            const { error: refundError } = await admin
                .from('orders')
                .update({
                    status: 'refunded',
                    updated_at: new Date().toISOString(),
                })
                .eq('stripe_payment_intent_id', piId)
                .not('status', 'in', '("refunded","cancelled")');

            if (refundError) {
                console.error('Webhook refund update error:', refundError.message);
                await admin.from('stripe_events').delete().eq('id', event.id);
                return NextResponse.json({ error: 'Database update failed.' }, { status: 500 });
            }
        }
    } else if (event.type === 'charge.dispute.created') {
        const dispute = event.data.object as Stripe.Dispute;
        console.error('CRITICAL: Stripe dispute opened:', dispute.id, 'charge:', dispute.charge);
    }

    return NextResponse.json({ received: true });
}
