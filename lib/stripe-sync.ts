import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSafeStripeReceiptUrl } from '@/lib/pricing';

export interface StripeReconcileResult {
    success?: boolean;
    changed?: boolean;
    status?: string;
    receiptUrl?: string | null;
    paymentMethod?: string | null;
    message?: string;
    error?: string;
}

export function extractStripeChargeInfo(intent: Stripe.PaymentIntent): {
    receiptUrl: string | null;
    paymentMethod: string | null;
    isFullyRefunded: boolean;
} {
    const latestCharge = intent.latest_charge;
    if (!latestCharge || typeof latestCharge === 'string') {
        return { receiptUrl: null, paymentMethod: null, isFullyRefunded: false };
    }

    const receiptUrl = isSafeStripeReceiptUrl(latestCharge.receipt_url)
        ? (latestCharge.receipt_url ?? null)
        : null;
    const paymentMethod = latestCharge.payment_method_details?.type ?? null;
    const isFullyRefunded =
        latestCharge.refunded === true && latestCharge.amount_refunded >= latestCharge.amount;

    return { receiptUrl, paymentMethod, isFullyRefunded };
}

function describePendingStripeIntentStatus(intentStatus: Stripe.PaymentIntent.Status): string {
    switch (intentStatus) {
        case 'requires_payment_method':
            return 'Awaiting customer payment in Stripe.';
        case 'requires_confirmation':
            return 'Payment is awaiting confirmation in Stripe.';
        case 'requires_action':
            return 'Awaiting customer authentication in Stripe.';
        case 'processing':
            return 'Payment is currently processing in Stripe.';
        case 'requires_capture':
            return 'Payment is authorized and awaiting capture in Stripe.';
        default:
            return 'Stripe payment is still pending.';
    }
}

export async function restoreOrderStockAtomic(
    admin: ReturnType<typeof createAdminClient>,
    orderId: string
): Promise<void> {
    const { data: order, error: orderError } = await admin
        .from('orders')
        .select('quote_offer_id')
        .eq('id', orderId)
        .maybeSingle();

    if (orderError) {
        console.error('Failed to check order before restoring stock:', orderError.message);
        throw new Error('Failed to check order before restoring stock.');
    }

    if (order?.quote_offer_id) {
        return;
    }

    const { data: orderItems, error: itemsError } = await admin
        .from('order_items')
        .select('product_id, quantity')
        .eq('order_id', orderId);

    if (itemsError) {
        console.error('Failed to load order items for stock restore:', itemsError.message);
        throw new Error('Failed to load order items for stock restore.');
    }

    const stockItems = (orderItems ?? [])
        .filter((item): item is { product_id: string; quantity: number } => Boolean(item.product_id))
        .map((item) => ({ id: item.product_id, quantity: item.quantity }));

    if (stockItems.length > 0) {
        const { error: rpcError } = await admin.rpc('restore_stock_atomic', { order_items: stockItems });
        if (rpcError) {
            console.error('restore_stock_atomic failed:', rpcError.message);
            throw new Error('Failed to restore product stock.');
        }
    }
}

export async function reconcileOrderWithStripe(orderId: string): Promise<StripeReconcileResult> {
    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
        .from('orders')
        .select('id, user_id, status, total_amount, stripe_payment_intent_id, receipt_url, payment_method, quote_offer_id')
        .eq('id', orderId)
        .single();

    if (fetchError || !order) {
        return { error: 'Order not found.' };
    }

    if (!order.stripe_payment_intent_id) {
        return { error: 'This order does not have a linked Stripe payment.' };
    }

    let intent: Stripe.PaymentIntent;
    try {
        intent = await stripe.paymentIntents.retrieve(order.stripe_payment_intent_id, {
            expand: ['latest_charge'],
        });
    } catch (err) {
        console.error('Stripe sync retrieve failed:', err instanceof Error ? err.message : 'unknown');
        return { error: 'Unable to reach Stripe to verify payment status.' };
    }

    const currentStatus = order.status.toLowerCase();
    const { receiptUrl, paymentMethod, isFullyRefunded } = extractStripeChargeInfo(intent);

    if (intent.status === 'succeeded' && isFullyRefunded) {
        if (currentStatus !== 'refunded') {
            const { data: refundedRow, error: refundUpdateError } = await admin
                .from('orders')
                .update({
                    status: 'refunded',
                    ...(receiptUrl ? { receipt_url: receiptUrl } : {}),
                    updated_at: new Date().toISOString(),
                })
                .eq('id', order.id)
                .eq('status', order.status)
                .select('id')
                .maybeSingle();

            if (refundUpdateError) {
                console.error('Stripe sync refund update failed:', refundUpdateError.message);
                return { error: 'Unable to update order from Stripe.' };
            }

            return {
                success: true,
                changed: Boolean(refundedRow),
                status: 'refunded',
                receiptUrl: receiptUrl ?? order.receipt_url,
                paymentMethod: paymentMethod ?? order.payment_method,
                message: refundedRow
                    ? 'Synced full refund from Stripe.'
                    : 'Stripe refund is up to date.',
            };
        }
        return {
            success: true,
            changed: false,
            status: 'refunded',
            receiptUrl: receiptUrl ?? order.receipt_url,
            paymentMethod: paymentMethod ?? order.payment_method,
            message: 'Stripe refund is up to date.',
        };
    }

    if (intent.status === 'succeeded') {
        const expectedAmount = Math.round(Number(order.total_amount) * 100);
        if (intent.currency !== 'myr' || intent.amount_received !== expectedAmount) {
            return { error: 'Stripe payment amount does not match the order total.' };
        }

        if (currentStatus === 'pending_payment' || currentStatus === 'pending') {
            const { data: transitioned, error: updateError } = await admin
                .from('orders')
                .update({
                    status: 'paid',
                    ...(receiptUrl ? { receipt_url: receiptUrl } : {}),
                    ...(paymentMethod ? { payment_method: paymentMethod } : {}),
                    updated_at: new Date().toISOString(),
                })
                .eq('id', order.id)
                .eq('status', order.status)
                .select('id')
                .maybeSingle();

            if (updateError) {
                console.error('Stripe sync paid update failed:', updateError.message);
                return { error: 'Unable to update order after verifying payment.' };
            }

            if (transitioned) {
                const { error: soldError } = await admin.rpc('increment_times_sold_atomic', { p_order_id: order.id });
                if (soldError) {
                    console.error('Stripe sync increment_times_sold_atomic failed:', soldError.message);
                }
                if (order.user_id && !order.quote_offer_id) {
                    await admin.from('cart_items').delete().eq('user_id', order.user_id);
                }
                return {
                    success: true,
                    changed: true,
                    status: 'paid',
                    receiptUrl: receiptUrl ?? order.receipt_url,
                    paymentMethod: paymentMethod ?? order.payment_method,
                    message: 'Stripe payment confirmed. Order updated to Paid.',
                };
            }
        }

        if (receiptUrl && !order.receipt_url) {
            const { data: receiptRow, error: receiptUpdateError } = await admin
                .from('orders')
                .update({ receipt_url: receiptUrl, updated_at: new Date().toISOString() })
                .eq('id', order.id)
                .is('receipt_url', null)
                .select('id')
                .maybeSingle();

            if (receiptUpdateError) {
                console.error('Stripe sync receipt update failed:', receiptUpdateError.message);
                return { error: 'Unable to update order from Stripe.' };
            }

            return {
                success: true,
                changed: Boolean(receiptRow),
                status: currentStatus,
                receiptUrl: receiptRow ? receiptUrl : order.receipt_url,
                paymentMethod: paymentMethod ?? order.payment_method,
                message: receiptRow
                    ? 'Stripe payment confirmed and receipt synced.'
                    : 'Stripe payment is confirmed and up to date.',
            };
        }

        return {
            success: true,
            changed: false,
            status: currentStatus,
            receiptUrl: receiptUrl ?? order.receipt_url,
            paymentMethod: paymentMethod ?? order.payment_method,
            message: 'Stripe payment is confirmed and up to date.',
        };
    }

    if (intent.status === 'canceled' && (currentStatus === 'pending_payment' || currentStatus === 'pending')) {
        const { data: transitioned, error: cancelUpdateError } = await admin
            .from('orders')
            .update({ status: 'cancelled', updated_at: new Date().toISOString() })
            .eq('id', order.id)
            .eq('status', order.status)
            .select('id')
            .maybeSingle();

        if (cancelUpdateError) {
            console.error('Stripe sync cancel update failed:', cancelUpdateError.message);
            return { error: 'Unable to update order from Stripe.' };
        }

        if (transitioned) {
            await restoreOrderStockAtomic(admin, order.id);
        }
        return {
            success: true,
            changed: Boolean(transitioned),
            status: 'cancelled',
            receiptUrl: order.receipt_url,
            paymentMethod: order.payment_method,
            message: 'Stripe payment was cancelled. Order updated.',
        };
    }

    return {
        success: true,
        changed: false,
        status: currentStatus,
        receiptUrl: order.receipt_url,
        paymentMethod: order.payment_method,
        message: describePendingStripeIntentStatus(intent.status),
    };
}
