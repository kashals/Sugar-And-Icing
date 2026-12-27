import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { OrdersInteractiveTable, type OrderProfile, type OrderRow } from './_components/OrdersInteractiveTable';

export const metadata = {
    title: 'Orders Management - Admin',
};

export default async function AdminOrdersPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const { data: rawOrders, error: ordersError } = await supabase
        .from('orders')
        .select('id, status, total_amount, created_at, user_id, delivery_type, delivery_date, delivery_slot, order_items(quantity)')
        .order('created_at', { ascending: false });

    if (ordersError) {
        console.error('Failed to fetch admin orders:', ordersError.message);
    }

    const userIds = Array.from(
        new Set((rawOrders ?? []).map((o) => o.user_id).filter((id): id is string => Boolean(id)))
    );

    const { data: profilesData } =
        userIds.length > 0
            ? await supabase
                  .from('profiles')
                  .select('id, first_name, last_name, email, username, avatar_url')
                  .in('id', userIds)
            : { data: [] };

    const profilesMap = new Map<string, OrderProfile>(
        (profilesData ?? []).map((p) => [p.id, p])
    );

    const orders: OrderRow[] = (rawOrders ?? []).map((order) => {
        const itemsCount = (order.order_items ?? []).reduce(
            (sum, item) => sum + (item.quantity || 0),
            0
        );
        return {
            id: order.id,
            status: order.status,
            total_amount: Number(order.total_amount),
            created_at: order.created_at,
            delivery_type: order.delivery_type,
            delivery_date: order.delivery_date,
            delivery_slot: order.delivery_slot,
            item_count: itemsCount,
            profiles: order.user_id ? (profilesMap.get(order.user_id) ?? null) : null,
        };
    });

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="border-b border-neutral-200 pb-5">
                <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Orders Management</h1>
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 mt-1 text-sm font-medium text-neutral-500">
                    <Link href="/admin" className="hover:text-sai-charcoal transition-colors">Dashboard</Link>
                    <span className="text-neutral-300" aria-hidden="true">/</span>
                    <span className="text-sai-pink-dark">Orders</span>
                </nav>
            </div>

            {ordersError ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                    Unable to load orders right now. Refresh the page to try again.
                </div>
            ) : (
                <OrdersInteractiveTable orders={orders} />
            )}
        </div>
    );
}
