'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { inventoryUpdateSchema } from '@/lib/validations';

export async function updateInventoryItem(input: {
    productId: string;
    stock_quantity: number | null;
    min_notice_days: number;
    is_available: boolean;
}): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();

    const parsed = inventoryUpdateSchema.safeParse(input);
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid inventory update values.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({
            stock_quantity: parsed.data.stock_quantity,
            min_notice_days: parsed.data.min_notice_days,
            is_available: parsed.data.is_available,
        })
        .eq('id', parsed.data.productId);

    if (error) {
        console.error('Failed to update inventory item:', error.message);
        return { error: 'Unable to save inventory changes.' };
    }

    revalidatePath('/admin');
    revalidatePath('/admin/inventory');
    revalidatePath('/admin/products');
    revalidatePath('/custom-cakes');
    revalidatePath('/other-treats');
    revalidatePath('/');

    return { success: true };
}
