import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import { SettingsForm } from './_components/SettingsForm';

export const metadata = {
    title: 'Store Settings - Admin',
};

export default async function AdminSettingsPage() {
    const adminSession = await requireAdminPage();
    const supabase = await createClient();

    const { data: settings } = await supabase
        .from('store_settings')
        .select('store_name, monthly_revenue_target, whatsapp_number, business_hours, delivery_postcodes, delivery_slots')
        .eq('id', 1)
        .maybeSingle();

    const initialSettings = {
        store_name: settings?.store_name ?? 'Sugar And Icing',
        monthly_revenue_target: Number(settings?.monthly_revenue_target ?? 25000),
        whatsapp_number: settings?.whatsapp_number ?? '60108091351',
        business_hours: settings?.business_hours ?? 'Tue - Sun, 10:00 AM - 6:00 PM',
        delivery_postcodes: settings?.delivery_postcodes ?? ['50470'],
        delivery_slots: settings?.delivery_slots ?? ['10:00 AM - 12:00 PM', '2:00 PM - 5:00 PM'],
    };

    const adminName =
        `${adminSession.profile.first_name ?? ''} ${adminSession.profile.last_name ?? ''}`.trim() ||
        adminSession.email ||
        'Administrator';

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <AdminPageHeader
                title="Store settings"
                subtitle="Configure revenue goals, WhatsApp inquiries, delivery postcodes, and time slots."
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Settings' },
                ]}
            />

            <SettingsForm
                initialSettings={initialSettings}
                adminAccount={{
                    name: adminName,
                    email: adminSession.email ?? 'Unknown email',
                }}
            />
        </div>
    );
}
