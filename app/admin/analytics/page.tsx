import { after } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import {
    AnalyticsDashboard,
    AnalyticsOrder,
    AnalyticsOrderItem,
} from './_components/AnalyticsDashboard';

export const metadata = {
    title: 'Analytics - Admin',
};

export default async function AdminAnalyticsPage() {
    await requireAdminPage();
    after(() => {
        void autoCompleteOverdueOrders();
    });
    const supabase = await createClient();

    const [ordersRes, itemsRes, profilesRes] = await Promise.all([
        supabase
            .from('orders')
            .select('id, user_id, total_amount, status, delivery_type, created_at, delivery_address_snapshot')
            .order('created_at', { ascending: false }),
        supabase
            .from('order_items')
            .select('order_id, product_id, product_name, quantity, price_at_purchase, products(categories(name)), orders!inner(status, created_at)'),
        supabase
            .from('profiles')
            .select('id, first_name, last_name, email, role'),
    ]);

    const profileMap = new Map<string, string>();
    let totalCustomers = 0;
    for (const p of profilesRes.data ?? []) {
        if (p.role === 'customer') totalCustomers += 1;
        const label = `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() || p.email || 'Customer';
        profileMap.set(p.id, label);
    }

    const orders: AnalyticsOrder[] = (ordersRes.data ?? []).map((o) => {
        const snapshot = o.delivery_address_snapshot as Record<string, unknown> | null;
        const snapshotName = snapshot
            ? `${String(snapshot.first_name ?? '')} ${String(snapshot.last_name ?? '')}`.trim()
            : '';
        return {
            id: o.id,
            user_id: o.user_id,
            total_amount: Number(o.total_amount) || 0,
            status: o.status,
            delivery_type: o.delivery_type ?? 'delivery',
            created_at: o.created_at ?? new Date().toISOString(),
            customer_name:
                (o.user_id ? profileMap.get(o.user_id) : undefined) ||
                snapshotName ||
                'Guest Checkout',
        };
    });

    const orderItems: AnalyticsOrderItem[] = (itemsRes.data ?? []).map((item) => {
        const prod = Array.isArray(item.products) ? item.products[0] : item.products;
        const cat = prod?.categories
            ? Array.isArray(prod.categories)
                ? prod.categories[0]
                : prod.categories
            : null;
        const ord = Array.isArray(item.orders) ? item.orders[0] : item.orders;
        return {
            order_id: item.order_id,
            product_id: item.product_id,
            product_name: item.product_name,
            category_name: cat?.name ?? 'Uncategorized',
            quantity: item.quantity || 0,
            price_at_purchase: Number(item.price_at_purchase) || 0,
            order_status: ord?.status ?? '',
            order_created_at: ord?.created_at ?? new Date().toISOString(),
        };
    });

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <AdminPageHeader
                title="Sales analytics"
                subtitle="Paid revenue trends, fulfillment split, and top-performing products and customers."
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Analytics' },
                ]}
            />

            <AnalyticsDashboard
                orders={orders}
                orderItems={orderItems}
                totalCustomers={totalCustomers}
            />
        </div>
    );
}
