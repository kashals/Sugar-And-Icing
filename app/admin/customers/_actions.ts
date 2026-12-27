'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { uuidSchema } from '@/lib/validations';

export async function deleteCustomer(customerId: string): Promise<{ success?: boolean; error?: string }> {
    const adminSession = await requireAdminAction();

    const parsedId = uuidSchema.safeParse(customerId);
    if (!parsedId.success) {
        return { error: 'Invalid customer identifier.' };
    }

    if (parsedId.data === adminSession.userId) {
        return { error: 'You cannot delete your own admin account from here.' };
    }

    const admin = createAdminClient();

    const { data: targetProfile, error: profileError } = await admin
        .from('profiles')
        .select('id, role')
        .eq('id', parsedId.data)
        .maybeSingle();

    if (profileError || !targetProfile) {
        return { error: 'Customer account not found.' };
    }

    if (targetProfile.role === 'admin') {
        return { error: 'Admin accounts cannot be deleted from customer management.' };
    }

    const { data: activeOrders, error: ordersError } = await admin
        .from('orders')
        .select('id')
        .eq('user_id', parsedId.data)
        .not('status', 'in', `(${TERMINAL_ORDER_STATUSES.map((s) => `"${s}"`).join(',')})`);

    if (ordersError) {
        console.error('Failed to check customer active orders:', ordersError.message);
        return { error: 'Unable to verify active orders for this customer.' };
    }

    if (activeOrders && activeOrders.length > 0) {
        return {
            error: `Cannot delete customer with ${activeOrders.length} active order(s). Complete, cancel, or refund them first.`,
        };
    }

    const { error: anonymizeError } = await admin
        .from('orders')
        .update({
            user_id: null,
            delivery_address_snapshot: null,
            updated_at: new Date().toISOString(),
        })
        .eq('user_id', parsedId.data);

    if (anonymizeError) {
        console.error('Failed to anonymize customer orders:', anonymizeError.message);
        return { error: 'Unable to anonymize completed orders for this customer.' };
    }

    await admin.from('cart_items').delete().eq('user_id', parsedId.data);
    await admin.from('addresses').delete().eq('user_id', parsedId.data);
    await admin.from('special_occasions').delete().eq('user_id', parsedId.data);
    await admin.from('notifications').delete().eq('user_id', parsedId.data);
    await admin.from('recently_viewed').delete().eq('user_id', parsedId.data);

    const { error: deleteProfileError } = await admin
        .from('profiles')
        .delete()
        .eq('id', parsedId.data);

    if (deleteProfileError) {
        console.error('Failed to delete customer profile:', deleteProfileError.message);
        return { error: 'Unable to delete customer profile.' };
    }

    const { error: deleteAuthError } = await admin.auth.admin.deleteUser(parsedId.data);
    if (deleteAuthError) {
        console.error('Failed to delete customer auth record:', deleteAuthError.message);
        return { error: 'Profile removed, but unable to delete authentication record.' };
    }

    revalidatePath('/admin');
    revalidatePath('/admin/customers');
    revalidatePath('/admin/analytics');

    return { success: true };
}
