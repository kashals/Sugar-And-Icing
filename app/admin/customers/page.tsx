import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { REVENUE_ORDER_STATUSES, TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import { CustomersInteractiveTable } from './_components/CustomersInteractiveTable';

export const metadata = {
    title: 'Customers Management - Admin',
};

export default async function AdminCustomersPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const [{ data: customers }, { data: allOrders }] = await Promise.all([
        supabase
            .from('profiles')
            .select('id, first_name, last_name, username, email, phone, avatar_url, created_at, deactivated_at')
            .eq('role', 'customer')
            .order('created_at', { ascending: false }),
        supabase.from('orders').select('user_id, total_amount, status, created_at'),
    ]);

    const revenueStatuses = new Set<string>(REVENUE_ORDER_STATUSES);
    const terminalStatuses = new Set<string>(TERMINAL_ORDER_STATUSES);
    const orderCounts: Record<string, number> = {};
    const activeOrderCounts: Record<string, number> = {};
    const totalSpent: Record<string, number> = {};
    const lastOrderDates: Record<string, string> = {};

    for (const order of allOrders ?? []) {
        if (!order.user_id) continue;
        orderCounts[order.user_id] = (orderCounts[order.user_id] ?? 0) + 1;
        const normalized = order.status.toLowerCase();
        if (!terminalStatuses.has(normalized)) {
            activeOrderCounts[order.user_id] = (activeOrderCounts[order.user_id] ?? 0) + 1;
        }
        if (revenueStatuses.has(normalized)) {
            totalSpent[order.user_id] = (totalSpent[order.user_id] ?? 0) + (Number(order.total_amount) || 0);
        }
        if (order.created_at) {
            const existing = lastOrderDates[order.user_id];
            if (!existing || new Date(order.created_at).getTime() > new Date(existing).getTime()) {
                lastOrderDates[order.user_id] = order.created_at;
            }
        }
    }

    return (
        <div className="max-w-7xl mx-auto space-y-5">
            <AdminPageHeader
                title="Customers"
                subtitle="Directory of registered accounts, activity status, and lifetime spend."
                breadcrumbs={[
                    { label: 'Dashboard', href: '/admin' },
                    { label: 'Customers' },
                ]}
            />

            <CustomersInteractiveTable
                customers={customers ?? []}
                orderCounts={orderCounts}
                activeOrderCounts={activeOrderCounts}
                totalSpent={totalSpent}
                lastOrderDates={lastOrderDates}
            />
        </div>
    );
}
