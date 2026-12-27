'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { ORDER_STATUS_TRANSITIONS } from '@/lib/pricing';
import { manualOrderSchema, orderStatusSchema, uuidSchema } from '@/lib/validations';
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
): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();

    const parsedId = uuidSchema.safeParse(orderId);
    const parsedStatus = orderStatusSchema.safeParse(newStatus);
    if (!parsedId.success || !parsedStatus.success) {
        return { error: 'Invalid order ID or status.' };
    }

    const admin = createAdminClient();
    const { data: order, error: fetchError } = await admin
        .from('orders')
        .select('id, status')
        .eq('id', parsedId.data)
        .single();

    if (fetchError || !order) {
        return { error: 'Order not found.' };
    }

    if (order.status === parsedStatus.data) {
        return { success: true };
    }

    const allowed = ORDER_STATUS_TRANSITIONS[order.status.toLowerCase()] ?? [];
    if (!allowed.includes(parsedStatus.data)) {
        return { error: `Cannot change order from ${order.status.replace(/_/g, ' ')} to ${parsedStatus.data.replace(/_/g, ' ')}.` };
    }

    const { error: updateError } = await admin
        .from('orders')
        .update({ status: parsedStatus.data, updated_at: new Date().toISOString() })
        .eq('id', parsedId.data)
        .eq('status', order.status);

    if (updateError) {
        console.error('Failed to update order status:', updateError.message);
        return { error: 'Unable to update order status.' };
    }

    if (parsedStatus.data === 'cancelled' && (order.status === 'pending_payment' || order.status === 'pending')) {
        const { data: orderItems } = await admin
            .from('order_items')
            .select('product_id, quantity')
            .eq('order_id', parsedId.data);

        const stockItems = (orderItems ?? [])
            .filter((item): item is { product_id: string; quantity: number } => Boolean(item.product_id))
            .map((item) => ({ id: item.product_id, quantity: item.quantity }));

        if (stockItems.length > 0) {
            await admin.rpc('restore_stock_atomic', { order_items: stockItems });
        }
    }

    revalidateOrderPaths(parsedId.data);
    return { success: true };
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
        .select('id, status')
        .eq('id', parsedId.data)
        .single();

    if (!order) {
        return { error: 'Order not found.' };
    }

    if (order.status === 'pending_payment' || order.status === 'pending') {
        const { data: items } = await admin
            .from('order_items')
            .select('product_id, quantity')
            .eq('order_id', parsedId.data);
        const stockItems = (items ?? [])
            .filter((i): i is { product_id: string; quantity: number } => Boolean(i.product_id))
            .map((i) => ({ id: i.product_id, quantity: i.quantity }));
        if (stockItems.length > 0) {
            await admin.rpc('restore_stock_atomic', { order_items: stockItems });
        }
    }

    await admin.from('order_items').delete().eq('order_id', parsedId.data);
    const { error } = await admin.from('orders').delete().eq('id', parsedId.data);

    if (error) {
        console.error('Error deleting order:', error.message);
        return { error: 'Unable to delete order.' };
    }

    revalidateOrderPaths();
    return { success: true };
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
    const stockItems = data.items
        .filter((item): item is typeof item & { product_id: string } => Boolean(item.product_id))
        .map((item) => ({ id: item.product_id, quantity: item.quantity }));

    if (stockItems.length > 0) {
        const { error: stockErr } = await admin.rpc('deduct_stock_atomic', { order_items: stockItems });
        if (stockErr) {
            return { error: 'Insufficient stock for one or more selected catalog items.' };
        }
    }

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

    if (data.status === 'paid' || data.status === 'completed') {
        await admin.rpc('increment_times_sold_atomic', { p_order_id: createdOrder.id });
    }

    revalidateOrderPaths(createdOrder.id);
    redirect(`/admin/orders/${createdOrder.id}`);
}
