import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminPageHeader } from '../../_components/AdminPageHeader';
import { ManualOrderForm } from './_components/ManualOrderForm';

export const metadata = {
    title: 'New Manual Order - Admin',
};

const FALLBACK_SLOTS = [
    '10:00 AM',
    '11:00 AM',
    '12:00 PM',
    '1:00 PM',
    '2:00 PM',
    '3:00 PM',
    '4:00 PM',
    '5:00 PM',
    '6:00 PM',
];

export default async function NewManualOrderPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const [customersRes, productsRes, settingsRes] = await Promise.all([
        supabase
            .from('profiles')
            .select('id, first_name, last_name, email, phone')
            .eq('role', 'customer')
            .order('first_name'),
        supabase.from('products').select('id, name, base_price, product_type').order('name'),
        supabase.from('store_settings').select('delivery_slots').eq('id', 1).maybeSingle(),
    ]);

    const slots =
        Array.isArray(settingsRes.data?.delivery_slots) && settingsRes.data.delivery_slots.length > 0
            ? settingsRes.data.delivery_slots
            : FALLBACK_SLOTS;

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-8">
            <AdminPageHeader
                title="New manual order"
                subtitle="Record a WhatsApp, walk-in, or custom cake order directly into the ledger."
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Orders', href: '/admin/orders' },
                    { label: 'New order' },
                ]}
            />

            <ManualOrderForm
                customers={customersRes.data ?? []}
                products={productsRes.data ?? []}
                defaultSlots={slots}
            />
        </div>
    );
}
