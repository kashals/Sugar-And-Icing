'use server';

import { revalidatePath } from 'next/cache';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { storeSettingsSchema } from '@/lib/validations';

export interface StoreSettingsInput {
    store_name: string;
    monthly_revenue_target: number;
    whatsapp_number: string;
    business_hours: string;
    delivery_postcodes: string[];
    delivery_slots: string[];
}

export async function updateStoreSettings(
    input: StoreSettingsInput
): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();

    const parsed = storeSettingsSchema.safeParse(input);
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid store settings.' };
    }

    const admin = createAdminClient();
    const { error } = await admin.from('store_settings').upsert(
        {
            id: 1,
            store_name: parsed.data.store_name,
            monthly_revenue_target: parsed.data.monthly_revenue_target,
            whatsapp_number: parsed.data.whatsapp_number,
            business_hours: parsed.data.business_hours,
            delivery_postcodes: parsed.data.delivery_postcodes,
            delivery_slots: parsed.data.delivery_slots,
            updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
    );

    if (error) {
        console.error('Failed to update store settings:', error.message);
        return { error: 'Unable to save store settings.' };
    }

    revalidatePath('/admin');
    revalidatePath('/admin/settings');
    revalidatePath('/custom-cakes');
    revalidatePath('/checkout');
    revalidatePath('/orders');

    return { success: true };
}
