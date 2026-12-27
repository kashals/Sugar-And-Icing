import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { REVENUE_ORDER_STATUSES } from '@/lib/pricing';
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
            .select('id, first_name, last_name, username, email, phone, avatar_url, created_at')
            .eq('role', 'customer')
            .order('created_at', { ascending: false }),
        supabase.from('orders').select('user_id, total_amount, status'),
    ]);

    const revenueStatuses = new Set<string>(REVENUE_ORDER_STATUSES);
    const orderCounts: Record<string, number> = {};
    const totalSpent: Record<string, number> = {};

    for (const order of allOrders ?? []) {
        if (!order.user_id) continue;
        orderCounts[order.user_id] = (orderCounts[order.user_id] ?? 0) + 1;
        if (revenueStatuses.has(order.status.toLowerCase())) {
            totalSpent[order.user_id] = (totalSpent[order.user_id] ?? 0) + (Number(order.total_amount) || 0);
        }
    }

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-neutral-200 pb-6">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Customers Management</h1>
                    <nav aria-label="Breadcrumb" className="flex items-center gap-2 mt-1 text-sm font-medium text-neutral-500">
                        <Link href="/admin" className="hover:text-sai-charcoal transition-colors">
                            Dashboard
                        </Link>
                        <span className="text-neutral-300">/</span>
                        <span className="text-sai-pink-dark">Customers</span>
                    </nav>
                </div>
            </div>

            <CustomersInteractiveTable
                customers={customers ?? []}
                orderCounts={orderCounts}
                totalSpent={totalSpent}
            />
        </div>
    );
}
