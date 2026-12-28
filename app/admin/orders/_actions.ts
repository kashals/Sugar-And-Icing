'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type Stripe from 'stripe';
import { z } from 'zod';
import { stripe } from '@/lib/stripe';
import {
    extractStripeChargeInfo,
    reconcileOrderWithStripe,
    restoreOrderStockAtomic,
} from '@/lib/stripe-sync';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import {
    REVENUE_ORDER_STATUSES,
    canDeleteOrderRecord,
    canRefundStripeOrder,
    getAllowedAdminOrderTransitions,
    isStripeBackedOrder,
} from '@/lib/pricing';
import {
    manualOrderSchema,
    orderStatusSchema,
    stripeRefundReasonSchema,
    uuidSchema,
} from '@/lib/validations';
import type { Json } from '@/types/supabase';

function revalidateOrderPaths(orderId?: string) {
    revalidatePath('/admin');
    revalidatePath('/admin/orders');
    revalidatePath('/admin/analytics');
    if (orderId) {
        revalidatePath(`/admin/orders/${orderId}`);
    }
}

export async function updateOrderStatus(
    orderId: string,
    newStatus: string
): Promise<{ success?: boolean; message?: string; error?: string }> {
    await requireAdminAction();

    const parsedId = uuidSchema.safeParse(orderId);
    const parsedStatus = orderStatusSchema.safeParse(newStatus);
    if (!parsedId.success || !parsedStatus.success) {
        return { error: 'Invalid order ID or status.' };
    }

    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
        .from('orders')
        .select('id, user_id, status, payment_method, stripe_payment_intent_id, total_amount')
        .eq('id', parsedId.data)
        .single();

    if (fetchError || !order) {
        return { error: 'Order not found.' };
    }

    const currentStatus = order.status.toLowerCase();
    const targetStatus = parsedStatus.data;

    if (currentStatus === targetStatus) {
        return { success: true };
    }

    const isStripeOrder = isStripeBackedOrder(order);
    const hasCustomerAccount = Boolean(order.user_id);

    if (hasCustomerAccount && targetStatus === 'completed') {
        return {
            error: 'Customer orders must be marked Delivered first. The buyer confirms receipt or the order auto-completes after 3 days.',
        };
    }

    if (isStripeOrder) {
        if (targetStatus === 'refunded') {
            return { error: 'Stripe orders must be refunded through Stripe rather than changed manually.' };
        }
        if ((currentStatus === 'pending_payment' || currentStatus === 'pending') && targetStatus === 'paid') {
            return { error: 'Stripe payments cannot be marked paid manually. Use Sync Stripe to verify payment.' };
        }
        if (
            (REVENUE_ORDER_STATUSES as readonly string[]).includes(currentStatus) &&
            targetStatus === 'cancelled'
        ) {
            return { error: 'Paid Stripe orders must be refunded through Stripe instead of cancelled.' };
        }
    }

    const allowed = getAllowedAdminOrderTransitions(currentStatus, isStripeOrder, hasCustomerAccount);
    if (!allowed.includes(targetStatus)) {
        return {
            error: `Cannot change order from ${currentStatus.replace(/_/g, ' ')} to ${targetStatus.replace(/_/g, ' ')}.`,
        };
    }

    if (
        targetStatus === 'cancelled' &&
        (currentStatus === 'pending_payment' || currentStatus === 'pending') &&
        order.stripe_payment_intent_id
    ) {
        try {
            const intent = await stripe.paymentIntents.retrieve(order.stripe_payment_intent_id, {
                expand: ['latest_charge'],
            });

            if (intent.status === 'succeeded') {
                const reconciled = await reconcileOrderWithStripe(parsedId.data);
                revalidateOrderPaths(parsedId.data);
                if (reconciled.error) {
                    return { error: reconciled.error };
                }
                if (reconciled.status === 'refunded') {
                    return {
                        error: 'Payment was already refunded in Stripe. Order was synced to Refunded instead of cancelled.',
                    };
                }
                return {
                    error: 'Payment already succeeded in Stripe. Order was synced to Paid instead of cancelled.',
                };
            }

            if (intent.status === 'processing') {
                return { error: 'Payment is currently processing in Stripe and cannot be cancelled yet.' };
            }

            if (intent.status !== 'canceled') {
                await stripe.paymentIntents.cancel(intent.id, {
                    cancellation_reason: 'abandoned',
                });
            }
        } catch (err) {
            console.error('Stripe cancellation check failed:', err instanceof Error ? err.message : 'unknown');
            return { error: 'Unable to verify or cancel the Stripe payment. Please try again.' };
        }
    }

    const nowIso = new Date().toISOString();
    const { data: updatedRow, error: updateError } = await admin
        .from('orders')
        .update({
            status: targetStatus,
            updated_at: nowIso,
            ...(targetStatus === 'delivered' ? { delivered_at: nowIso } : {}),
            ...(targetStatus === 'completed' ? { completed_at: nowIso } : {}),
        })
        .eq('id', parsedId.data)
        .eq('status', order.status)
        .select('id')
        .maybeSingle();

    if (updateError) {
        console.error('Failed to update order status:', updateError.message);
        return { error: 'Unable to update order status.' };
    }

    if (!updatedRow) {
        return { error: 'Order status was changed by another process. Refresh and try again.' };
    }

    if (targetStatus === 'delivered' && order.user_id) {
        await admin.from('notifications').insert({
            user_id: order.user_id,
            title: 'Order delivered',
            message: `Order #${order.id.slice(0, 8).toUpperCase()} has been delivered. Confirm receipt in Order History, or it will auto-complete in 3 days.`,
            type: 'order',
            read: false,
        });
    }

    if (targetStatus === 'cancelled' && (currentStatus === 'pending_payment' || currentStatus === 'pending')) {
        await restoreOrderStockAtomic(admin, parsedId.data);
    }

    if (!isStripeOrder && targetStatus === 'paid' && (currentStatus === 'pending_payment' || currentStatus === 'pending')) {
        await admin.rpc('increment_times_sold_atomic', { p_order_id: parsedId.data });
    }

    revalidateOrderPaths(parsedId.data);
    return { success: true };
}

export async function syncOrderWithStripe(
    orderId: string
): Promise<{ success?: boolean; status?: string; message?: string; error?: string }> {
    await requireAdminAction();

    const parsedId = uuidSchema.safeParse(orderId);
    if (!parsedId.success) {
        return { error: 'Invalid order identifier.' };
    }

    const result = await reconcileOrderWithStripe(parsedId.data);
    if (result.error) {
        return { error: result.error };
    }

    if (result.changed) {
        revalidateOrderPaths(parsedId.data);
    }

    return {
        success: true,
        status: result.status,
        message: result.message,
    };
}

export async function refundStripeOrder(
    orderId: string,
    reason: string = 'requested_by_customer'
): Promise<{ success?: boolean; message?: string; error?: string }> {
    await requireAdminAction();

    const parsedId = uuidSchema.safeParse(orderId);
    const parsedReason = stripeRefundReasonSchema.safeParse(reason);
    if (!parsedId.success || !parsedReason.success) {
        return { error: 'Invalid refund request.' };
    }

    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
        .from('orders')
        .select('id, status, stripe_payment_intent_id, total_amount')
        .eq('id', parsedId.data)
        .single();

    if (fetchError || !order) {
        return { error: 'Order not found.' };
    }

    if (!order.stripe_payment_intent_id) {
        return { error: 'This order does not have a Stripe payment to refund.' };
    }

    if (!canRefundStripeOrder(order)) {
        return { error: 'Only paid or completed Stripe orders can be refunded.' };
    }

    let intent: Stripe.PaymentIntent;
    try {
        intent = await stripe.paymentIntents.retrieve(order.stripe_payment_intent_id, {
            expand: ['latest_charge'],
        });
    } catch (err) {
        console.error('Stripe refund pre-check failed:', err instanceof Error ? err.message : 'unknown');
        return { error: 'Unable to verify payment in Stripe.' };
    }

    if (intent.status !== 'succeeded') {
        return { error: `Cannot refund because Stripe payment status is ${intent.status.replace(/_/g, ' ')}.` };
    }

    const { isFullyRefunded } = extractStripeChargeInfo(intent);

    if (!isFullyRefunded) {
        try {
            const refund = await stripe.refunds.create(
                {
                    payment_intent: intent.id,
                    reason: parsedReason.data,
                    metadata: {
                        order_id: order.id,
                    },
                },
                { idempotencyKey: `admin-refund-${order.id}` }
            );

            if (refund.status !== 'succeeded' && refund.status !== 'pending') {
                return { error: 'Stripe did not accept the refund request.' };
            }
        } catch (err) {
            console.error('Stripe refund creation failed:', err instanceof Error ? err.message : 'unknown');
            return { error: 'Stripe could not process this refund. Check the Stripe dashboard for details.' };
        }
    }

    const { data: updatedRow, error: updateError } = await admin
        .from('orders')
        .update({ status: 'refunded', updated_at: new Date().toISOString() })
        .eq('id', order.id)
        .in('status', [...REVENUE_ORDER_STATUSES])
        .select('id')
        .maybeSingle();

    if (updateError) {
        console.error('Order status update after refund failed:', updateError.message);
        return { error: 'Refund succeeded in Stripe, but updating local status failed. Use Sync Stripe.' };
    }

    if (!updatedRow) {
        const { data: latestOrder } = await admin
            .from('orders')
            .select('status')
            .eq('id', order.id)
            .maybeSingle();
        revalidateOrderPaths(order.id);
        if (latestOrder?.status.toLowerCase() === 'refunded') {
            return { success: true, message: 'Order was already updated to Refunded.' };
        }
        return {
            error: 'Refund succeeded in Stripe, but order status changed concurrently. Use Sync Stripe to update.',
        };
    }

    revalidateOrderPaths(order.id);
    return {
        success: true,
        message: isFullyRefunded
            ? 'Payment was already refunded in Stripe. Order synced to Refunded.'
            : 'Full Stripe refund issued and order marked Refunded.',
    };
}

export async function bulkUpdateOrderStatus(
    orderIds: string[],
    newStatus: string
): Promise<{ updated?: number; skipped?: number; error?: string }> {
    await requireAdminAction();

    const parsedIds = z.array(z.string().uuid()).min(1).max(100).safeParse(orderIds);
    const parsedStatus = orderStatusSchema.safeParse(newStatus);
    if (!parsedIds.success || !parsedStatus.success) {
        return { error: 'Invalid selection or target status.' };
    }

    if (parsedStatus.data === 'refunded' || parsedStatus.data === 'paid') {
        return { error: 'Payment and refund statuses must be updated individually.' };
    }

    let updated = 0;
    let skipped = 0;
    for (const id of parsedIds.data) {
        const res = await updateOrderStatus(id, parsedStatus.data);
        if (res.success) updated += 1;
        else skipped += 1;
    }

    revalidateOrderPaths();
    return { updated, skipped };
}

export async function deleteOrder(orderId: string): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();
    const parsedId = uuidSchema.safeParse(orderId);
    if (!parsedId.success) {
        return { error: 'Invalid order identifier.' };
    }

    const admin = createAdminClient();
    const { data: order } = await admin
        .from('orders')
        .select('id, status, stripe_payment_intent_id')
        .eq('id', parsedId.data)
        .single();

    if (!order) {
        return { error: 'Order not found.' };
    }

    if (!canDeleteOrderRecord(order)) {
        return {
            error: 'Paid, active, or Stripe-linked orders cannot be deleted to preserve financial records. Cancel offline unpaid orders first.',
        };
    }

    const { data: deleted, error } = await admin
        .from('orders')
        .delete()
        .eq('id', parsedId.data)
        .eq('status', 'cancelled')
        .is('stripe_payment_intent_id', null)
        .select('id')
        .maybeSingle();

    if (error) {
        console.error('Error deleting order:', error.message);
        return { error: 'Unable to delete order.' };
    }

    if (!deleted) {
        return { error: 'Order could not be deleted because its status changed.' };
    }

    revalidateOrderPaths();
    return { success: true };
}

export async function bulkDeleteOrders(
    orderIds: string[]
): Promise<{ deleted?: number; skipped?: number; deletedIds?: string[]; error?: string }> {
    await requireAdminAction();
    const parsedIds = z.array(z.string().uuid()).min(1).max(100).safeParse(orderIds);
    if (!parsedIds.success) {
        return { error: 'Select at least one valid order.' };
    }

    const deletedIds: string[] = [];
    let skipped = 0;
    for (const id of parsedIds.data) {
        const res = await deleteOrder(id);
        if (res.success) deletedIds.push(id);
        else skipped += 1;
    }

    revalidateOrderPaths();
    return { deleted: deletedIds.length, skipped, deletedIds };
}

export async function createManualOrder(input: unknown): Promise<{ error?: string }> {
    await requireAdminAction();
    const parsed = manualOrderSchema.safeParse(input);
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid order details.' };
    }

    const data = parsed.data;
    const totalAmount = data.items.reduce(
        (sum, item) => sum + item.price_at_purchase * item.quantity,
        0
    );

    const parsedDate = new Date(data.delivery_date);
    if (Number.isNaN(parsedDate.getTime())) {
        return { error: 'Enter a valid pickup or delivery date.' };
    }

    if (data.delivery_type === 'delivery' && !data.address_line1.trim()) {
        return { error: 'Delivery address line 1 is required for delivery orders.' };
    }

    const snapshot = {
        first_name: data.customer_first_name,
        last_name: data.customer_last_name,
        phone: data.customer_phone,
        email: data.customer_email || null,
        address_line1: data.delivery_type === 'delivery' ? data.address_line1 : null,
        address_line2: data.delivery_type === 'delivery' ? data.address_line2 || null : null,
        city: data.delivery_type === 'delivery' ? data.city || 'Kuala Lumpur' : null,
        state: data.delivery_type === 'delivery' ? data.state || 'Kuala Lumpur' : null,
        postcode: data.delivery_type === 'delivery' ? data.postcode || '50470' : null,
    };

    const admin = createAdminClient();
    const stockTotals = new Map<string, number>();
    for (const item of data.items) {
        if (!item.product_id) continue;
        stockTotals.set(
            item.product_id,
            (stockTotals.get(item.product_id) ?? 0) + item.quantity
        );
    }
    const stockItems = Array.from(stockTotals.entries()).map(([id, quantity]) => ({
        id,
        quantity,
    }));

    if (stockItems.length > 0) {
        const { error: stockErr } = await admin.rpc('deduct_stock_atomic', { order_items: stockItems });
        if (stockErr) {
            return { error: 'Insufficient stock for one or more selected catalog items.' };
        }
    }

    const nowIso = new Date().toISOString();
    const { data: createdOrder, error: orderError } = await admin
        .from('orders')
        .insert({
            user_id: data.user_id || null,
            total_amount: Math.round(totalAmount * 100) / 100,
            status: data.status,
            delivery_type: data.delivery_type,
            delivery_date: parsedDate.toISOString(),
            delivery_slot: data.delivery_slot,
            delivery_address_snapshot: snapshot as unknown as Json,
            payment_method: data.payment_method,
            ...(data.status === 'completed' ? { completed_at: nowIso } : {}),
        })
        .select('id')
        .single();

    if (orderError || !createdOrder?.id) {
        if (stockItems.length > 0) {
            await admin.rpc('restore_stock_atomic', { order_items: stockItems });
        }
        console.error('Failed to create manual order:', orderError?.message);
        return { error: 'Unable to create manual order.' };
    }

    const orderItemsPayload = data.items.map((item) => ({
        order_id: createdOrder.id,
        product_id: item.product_id || null,
        product_name: item.product_name,
        quantity: item.quantity,
        price_at_purchase: item.price_at_purchase,
        metadata: (item.notes ? { notes: item.notes } : {}) as unknown as Json,
    }));

    const { error: itemsError } = await admin.from('order_items').insert(orderItemsPayload);
    if (itemsError) {
        await admin.from('orders').delete().eq('id', createdOrder.id);
        if (stockItems.length > 0) {
            await admin.rpc('restore_stock_atomic', { order_items: stockItems });
        }
        console.error('Failed to insert manual order items:', itemsError.message);
        return { error: 'Unable to save order line items.' };
    }

    if ((REVENUE_ORDER_STATUSES as readonly string[]).includes(data.status)) {
        await admin.rpc('increment_times_sold_atomic', { p_order_id: createdOrder.id });
    }

    revalidateOrderPaths(createdOrder.id);
    redirect(`/admin/orders/${createdOrder.id}`);
}
