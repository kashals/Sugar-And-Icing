import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import { OrdersInteractiveTable, type OrderProfile, type OrderRow } from './_components/OrdersInteractiveTable';

export const metadata = {
    title: 'Orders Management - Admin',
};

export default async function AdminOrdersPage() {
    await requireAdminPage();
    after(() => {
        void autoCompleteOverdueOrders();
    });
    const supabase = await createClient();

    const { data: rawOrders, error: ordersError } = await supabase
        .from('orders')
        .select('id, status, total_amount, created_at, user_id, delivery_type, delivery_date, delivery_slot, payment_method, stripe_payment_intent_id, order_items(quantity)')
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
            payment_method: order.payment_method,
            has_stripe_intent: Boolean(order.stripe_payment_intent_id),
            has_customer_account: Boolean(order.user_id),
            item_count: itemsCount,
            profiles: order.user_id ? (profilesMap.get(order.user_id) ?? null) : null,
        };
    });

    return (
        <div className="max-w-7xl mx-auto space-y-5">
            <AdminPageHeader
                title="Orders"
                subtitle="Track fulfillment status, delivery schedules, and manual orders."
                breadcrumbs={[
                    { label: 'Dashboard', href: '/admin' },
                    { label: 'Orders' },
                ]}
            />

            {ordersError ? (
                <div className="p-4 rounded-xl bg-[#FDF1F0] border border-[#F0CBC6] text-sm text-[#9A2C20]">
                    Unable to load orders right now. Refresh the page to try again.
                </div>
            ) : (
                <OrdersInteractiveTable orders={orders} />
            )}
        </div>
    );
}
