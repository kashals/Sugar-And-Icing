'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { uuidSchema } from '@/lib/validations';

const activeStateSchema = z.object({
    customerId: uuidSchema,
    active: z.boolean(),
});

export async function setCustomerActiveState(
    customerId: string,
    active: boolean
): Promise<{ success?: boolean; deactivatedAt?: string | null; error?: string }> {
    const adminSession = await requireAdminAction();

    const parsed = activeStateSchema.safeParse({ customerId, active });
    if (!parsed.success) {
        return { error: 'Invalid customer update request.' };
    }

    if (parsed.data.customerId === adminSession.userId) {
        return { error: 'You cannot deactivate your own admin account.' };
    }

    const admin = createAdminClient();

    const { data: targetProfile, error: profileError } = await admin
        .from('profiles')
        .select('id, role, deactivated_at')
        .eq('id', parsed.data.customerId)
        .maybeSingle();

    if (profileError || !targetProfile) {
        return { error: 'Customer account not found.' };
    }

    if (targetProfile.role === 'admin') {
        return { error: 'Admin accounts cannot be deactivated from customer management.' };
    }

    if (!parsed.data.active) {
        const { data: activeOrders, error: ordersError } = await admin
            .from('orders')
            .select('id')
            .eq('user_id', parsed.data.customerId)
            .not('status', 'in', `(${TERMINAL_ORDER_STATUSES.map((s) => `"${s}"`).join(',')})`);

        if (ordersError) {
            console.error('Failed to check customer active orders:', ordersError.message);
            return { error: 'Unable to verify active orders for this customer.' };
        }

        if (activeOrders && activeOrders.length > 0) {
            return {
                error: `Cannot deactivate customer with ${activeOrders.length} active order(s). Complete, cancel, or refund them first.`,
            };
        }
    }

    const previousDeactivatedAt = targetProfile.deactivated_at ?? null;
    const nextDeactivatedAt = parsed.data.active ? null : new Date().toISOString();

    const { error: profileUpdateError } = await admin
        .from('profiles')
        .update({
            deactivated_at: nextDeactivatedAt,
            updated_at: new Date().toISOString(),
        })
        .eq('id', parsed.data.customerId);

    if (profileUpdateError) {
        console.error('Failed to update customer deactivation state:', profileUpdateError.message);
        return { error: 'Unable to update customer account status.' };
    }

    const { error: authUpdateError } = await admin.auth.admin.updateUserById(parsed.data.customerId, {
        ban_duration: parsed.data.active ? 'none' : '876000h',
    });

    if (authUpdateError) {
        console.error('Failed to update auth ban state:', authUpdateError.message);
        await admin
            .from('profiles')
            .update({
                deactivated_at: previousDeactivatedAt,
                updated_at: new Date().toISOString(),
            })
            .eq('id', parsed.data.customerId);
        return { error: 'Unable to update sign-in access for this customer.' };
    }

    if (!parsed.data.active) {
        const { error: revokeError } = await admin.rpc('revoke_user_sessions', {
            p_user_id: parsed.data.customerId,
        });
        if (revokeError) {
            console.warn('Failed to revoke deactivated user sessions:', revokeError.message);
        }
    }

    revalidatePath('/admin');
    revalidatePath('/admin/customers');
    revalidatePath(`/admin/customers/${parsed.data.customerId}`);
    revalidatePath('/admin/analytics');

    return { success: true, deactivatedAt: nextDeactivatedAt };
}

export async function bulkSetCustomersActiveState(
    customerIds: string[],
    active: boolean
): Promise<{
    updated?: number;
    skipped?: number;
    updatedIds?: string[];
    deactivatedAt?: string | null;
    error?: string;
}> {
    await requireAdminAction();
    const parsed = z
        .object({
            customerIds: z.array(z.string().uuid()).min(1).max(100),
            active: z.boolean(),
        })
        .safeParse({ customerIds, active });

    if (!parsed.success) {
        return { error: 'Select at least one valid customer.' };
    }

    const updatedIds: string[] = [];
    let skipped = 0;
    let lastDeactivatedAt: string | null = null;

    for (const id of parsed.data.customerIds) {
        const res = await setCustomerActiveState(id, parsed.data.active);
        if (res.success) {
            updatedIds.push(id);
            lastDeactivatedAt = res.deactivatedAt ?? null;
        } else {
            skipped += 1;
        }
    }

    revalidatePath('/admin');
    revalidatePath('/admin/customers');
    revalidatePath('/admin/analytics');

    return {
        updated: updatedIds.length,
        skipped,
        updatedIds,
        deactivatedAt: lastDeactivatedAt,
    };
}
