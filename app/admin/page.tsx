import Link from 'next/link';
import Image from 'next/image';
import dynamic from 'next/dynamic';
import { after } from 'next/server';
import {
    Package,
    Plus,
    ArrowUpRight,
    ArrowDownRight,
    Wallet,
    ShoppingBag,
    TrendingUp,
    Users,
    AlertTriangle,
    Target,
    ChevronRight,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';
import { formatCurrency } from '@/lib/utils';
import { REVENUE_ORDER_STATUSES } from '@/lib/pricing';
import { ExcelExportButton } from './_components/ExcelExportButton';
import { AdminPageHeader } from './_components/AdminPageHeader';
import { buttonClass } from '@/app/components/ui/Button';

const DashboardCharts = dynamic(
    () => import('./_components/DashboardCharts').then((m) => m.DashboardCharts)
);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function calcDelta(current: number, previous: number): number | null {
    if (previous <= 0) {
        return current > 0 ? 100 : null;
    }
    return ((current - previous) / previous) * 100;
}

function DeltaBadge({ delta, suffix }: { delta: number | null; suffix: string }) {
    if (delta === null) {
        return <span className="text-[11px] sm:text-xs text-ink-muted">No prior baseline</span>;
    }
    const positive = delta >= 0;
    return (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] sm:text-xs font-medium tabular-nums">
            <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md border ${
                    positive
                        ? 'text-[#15633B] bg-[#EDF7F1] border-[#C5E5D2]'
                        : 'text-[#9A2C20] bg-[#FDF1F0] border-[#F0CBC6]'
                }`}
            >
                {positive ? (
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                ) : (
                    <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                )}
                {Math.abs(delta).toFixed(0)}%
            </span>
            <span className="text-ink-muted">{suffix}</span>
        </div>
    );
}

interface TopProductAgg {
    id: string;
    name: string;
    categoryName: string;
    imageUrl: string | null;
    quantity: number;
    totalAmount: number;
}

export default async function AdminDashboardPage() {
    await requireAdminPage();
    after(() => {
        void autoCompleteOverdueOrders();
    });
    const supabase = await createClient();

    const [ordersRes, productsRes, customersRes, settingsRes, orderItemsRes] = await Promise.all([
        supabase.from('orders').select('id, total_amount, status, created_at'),
        supabase.from('products').select('id, stock_quantity, is_available'),
        supabase.from('profiles').select('id, created_at').eq('role', 'customer'),
        supabase.from('store_settings').select('monthly_revenue_target').eq('id', 1).maybeSingle(),
        supabase
            .from('order_items')
            .select('quantity, price_at_purchase, product_id, product_name, products(name, image_url, categories(name)), orders!inner(status)')
            .in('orders.status', [...REVENUE_ORDER_STATUSES]),
    ]);

    const allOrders = ordersRes.data ?? [];
    const allProducts = productsRes.data ?? [];
    const allCustomers = customersRes.data ?? [];
    const targetGoal = Number(settingsRes.data?.monthly_revenue_target ?? 25000);

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const prevMonthDate = new Date(currentYear, currentMonth - 1, 1);
    const prevMonth = prevMonthDate.getMonth();
    const prevYear = prevMonthDate.getFullYear();
    const todayKey = now.toISOString().split('T')[0];

    const revenueSet = new Set<string>(REVENUE_ORDER_STATUSES);

    let totalSales = 0;
    let currentMonthRevenue = 0;
    let lastMonthRevenue = 0;
    let currentMonthOrders = 0;
    let lastMonthOrders = 0;
    let todayEarned = 0;
    let pendingActionOrders = 0;

    const monthlyData = MONTHS.map((name) => ({ name, revenue: 0 }));

    for (const order of allOrders) {
        const status = order.status?.toLowerCase() ?? '';
        const amount = Number(order.total_amount) || 0;
        const createdAt = order.created_at ? new Date(order.created_at) : null;

        if (status === 'paid' || status === 'preparing' || status === 'pending_payment' || status === 'pending') {
            pendingActionOrders += 1;
        }

        if (createdAt && !Number.isNaN(createdAt.getTime())) {
            const m = createdAt.getMonth();
            const y = createdAt.getFullYear();
            if (y === currentYear && m === currentMonth) currentMonthOrders += 1;
            if (y === prevYear && m === prevMonth) lastMonthOrders += 1;

            if (revenueSet.has(status)) {
                totalSales += amount;
                if (y === currentYear) {
                    monthlyData[m].revenue += amount;
                }
                if (y === currentYear && m === currentMonth) {
                    currentMonthRevenue += amount;
                } else if (y === prevYear && m === prevMonth) {
                    lastMonthRevenue += amount;
                }
                if (order.created_at?.startsWith(todayKey)) {
                    todayEarned += amount;
                }
            }
        } else if (revenueSet.has(status)) {
            totalSales += amount;
        }
    }

    let currentMonthCustomers = 0;
    let lastMonthCustomers = 0;
    for (const customer of allCustomers) {
        if (!customer.created_at) continue;
        const d = new Date(customer.created_at);
        if (d.getFullYear() === currentYear && d.getMonth() === currentMonth) currentMonthCustomers += 1;
        if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) lastMonthCustomers += 1;
    }

    const lowStockCount = allProducts.filter(
        (p) => p.stock_quantity !== null && p.stock_quantity < 5
    ).length;

    const productSalesMap = new Map<string, TopProductAgg>();
    for (const item of orderItemsRes.data ?? []) {
        const key = item.product_id ?? item.product_name;
        const prodObj = Array.isArray(item.products) ? item.products[0] : item.products;
        const catObj = prodObj?.categories
            ? Array.isArray(prodObj.categories)
                ? prodObj.categories[0]
                : prodObj.categories
            : null;
        const existing = productSalesMap.get(key) ?? {
            id: key,
            name: prodObj?.name ?? item.product_name,
            categoryName: catObj?.name ?? 'Uncategorized',
            imageUrl: prodObj?.image_url ?? null,
            quantity: 0,
            totalAmount: 0,
        };
        existing.quantity += item.quantity || 0;
        existing.totalAmount += (item.quantity || 0) * (Number(item.price_at_purchase) || 0);
        productSalesMap.set(key, existing);
    }

    const topSellingProducts = Array.from(productSalesMap.values())
        .sort((a, b) => b.totalAmount - a.totalAmount)
        .slice(0, 5);

    const exportOrdersData = allOrders.map((order) => ({
        OrderID: order.id,
        TotalAmount: Number(order.total_amount) || 0,
        Status: order.status,
        CreatedAt: order.created_at,
    }));

    const exportOrdersColumns = [
        { header: 'Order ID', key: 'OrderID', width: 38, type: 'text' as const },
        { header: 'Total Amount', key: 'TotalAmount', width: 16, type: 'currency' as const },
        { header: 'Status', key: 'Status', width: 18, type: 'text' as const },
        { header: 'Created At', key: 'CreatedAt', width: 22, type: 'date' as const },
    ];

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <AdminPageHeader
                title="Overview"
                subtitle="Live sales, orders, inventory alerts, and store performance."
                mobileActions={
                    <>
                        <ExcelExportButton
                            data={exportOrdersData}
                            columns={exportOrdersColumns}
                            filename="Dashboard_Orders_Report"
                            sheetName="Orders"
                            iconOnly
                            ariaLabel="Export orders report"
                        />
                        <Link
                            href="/admin/orders/new"
                            aria-label="New order"
                            title="New order"
                            className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-ink text-surface hover:bg-ink/90 transition-colors shrink-0"
                        >
                            <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                        </Link>
                    </>
                }
                actions={
                    <>
                        <ExcelExportButton
                            data={exportOrdersData}
                            columns={exportOrdersColumns}
                            filename="Dashboard_Orders_Report"
                            sheetName="Orders"
                        />
                        <Link
                            href="/admin/orders/new"
                            className={buttonClass({ variant: 'dark', size: 'md' })}
                        >
                            <Plus className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                            New order
                        </Link>
                    </>
                }
            />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-xs font-medium text-ink-muted truncate">All-time sales</p>
                        <Wallet className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-xl sm:text-[26px] leading-tight font-sans font-semibold text-ink tabular-nums mb-1.5">
                        {formatCurrency(totalSales)}
                    </p>
                    <p className="text-[11px] sm:text-xs text-ink-muted">Paid and fulfilled</p>
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-xs font-medium text-ink-muted truncate">Total orders</p>
                        <ShoppingBag className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-xl sm:text-[26px] leading-tight font-sans font-semibold text-ink tabular-nums mb-1.5">
                        {allOrders.length}
                    </p>
                    <DeltaBadge delta={calcDelta(currentMonthOrders, lastMonthOrders)} suffix="vs last mo" />
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-xs font-medium text-ink-muted truncate">This month</p>
                        <TrendingUp className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-xl sm:text-[26px] leading-tight font-sans font-semibold text-ink tabular-nums mb-1.5">
                        {formatCurrency(currentMonthRevenue)}
                    </p>
                    <DeltaBadge delta={calcDelta(currentMonthRevenue, lastMonthRevenue)} suffix="vs last mo" />
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2 mb-2.5">
                        <p className="text-xs font-medium text-ink-muted truncate">Customers</p>
                        <Users className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-xl sm:text-[26px] leading-tight font-sans font-semibold text-ink tabular-nums mb-1.5">
                        {allCustomers.length}
                    </p>
                    <DeltaBadge delta={calcDelta(currentMonthCustomers, lastMonthCustomers)} suffix="vs last mo" />
                </div>
            </div>

            <DashboardCharts
                monthlyData={monthlyData}
                targetGoal={targetGoal}
                currentRevenue={currentMonthRevenue}
                todayEarned={todayEarned}
                lastMonthRevenue={lastMonthRevenue}
            />

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="flex items-center justify-between gap-3 px-4 py-4 sm:p-5 border-b border-hairline">
                    <h2 className="text-lg sm:text-xl font-serif font-medium text-ink">Top selling products</h2>
                    <Link
                        href="/admin/products"
                        className={buttonClass({ variant: 'secondary', size: 'sm' })}
                    >
                        Manage
                    </Link>
                </div>

                <div className="md:hidden divide-y divide-hairline">
                    {topSellingProducts.length === 0 ? (
                        <div className="py-10 px-4 text-center text-sm text-ink-muted">
                            No completed sales data yet.
                        </div>
                    ) : (
                        topSellingProducts.map((product) => {
                            const avgPrice = product.quantity > 0 ? product.totalAmount / product.quantity : 0;
                            return (
                                <div key={product.id} className="p-4 flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-[10px] bg-subtle overflow-hidden flex items-center justify-center shrink-0 relative border border-hairline">
                                        {product.imageUrl ? (
                                            <Image src={product.imageUrl} alt={product.name} fill sizes="44px" className="object-cover" />
                                        ) : (
                                            <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-ink truncate">{product.name}</p>
                                        <p className="text-xs text-ink-muted truncate mt-0.5">
                                            {product.categoryName} · {product.quantity} sold · {formatCurrency(avgPrice)} avg
                                        </p>
                                    </div>
                                    <div className="text-right shrink-0">
                                        <p className="text-sm font-semibold text-ink tabular-nums">
                                            {formatCurrency(product.totalAmount)}
                                        </p>
                                    </div>
                                </div>
                            );
                        })
                    )}
                </div>

                <div className="hidden md:block w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-hairline bg-admin-bg">
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted">Product</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted">Category</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted text-right">Avg price</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted text-right">Units sold</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted text-right">Revenue</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline">
                            {topSellingProducts.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-10 text-center text-sm text-ink-muted">
                                        No completed sales data yet.
                                    </td>
                                </tr>
                            ) : (
                                topSellingProducts.map((product) => {
                                    const avgPrice = product.quantity > 0 ? product.totalAmount / product.quantity : 0;
                                    return (
                                        <tr key={product.id} className="hover:bg-admin-bg/70 transition-colors">
                                            <td className="py-3.5 px-5">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-9 h-9 rounded-lg bg-subtle overflow-hidden flex items-center justify-center shrink-0 relative border border-hairline">
                                                        {product.imageUrl ? (
                                                            <Image src={product.imageUrl} alt={product.name} fill sizes="36px" className="object-cover" />
                                                        ) : (
                                                            <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                                        )}
                                                    </div>
                                                    <span className="text-sm font-medium text-ink">{product.name}</span>
                                                </div>
                                            </td>
                                            <td className="py-3.5 px-5 text-sm text-ink-secondary">{product.categoryName}</td>
                                            <td className="py-3.5 px-5 text-sm text-ink-secondary text-right tabular-nums">{formatCurrency(avgPrice)}</td>
                                            <td className="py-3.5 px-5 text-sm font-medium text-ink text-right tabular-nums">{product.quantity}</td>
                                            <td className="py-3.5 px-5 text-sm font-semibold text-ink text-right tabular-nums">
                                                {formatCurrency(product.totalAmount)}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className="grid gap-3 sm:gap-4 md:grid-cols-3">
                <Link
                    href="/admin/orders"
                    className="group rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5 hover:border-rose hover:shadow-[var(--shadow-card-hover)] transition-[border-color,box-shadow] flex items-center justify-between gap-3"
                >
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-medium text-ink-muted mb-1">
                            <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            <span>Orders needing attention</span>
                        </div>
                        <p className="text-2xl font-sans font-semibold text-ink tabular-nums">{pendingActionOrders}</p>
                        <p className="text-xs text-rose font-medium mt-1.5">Open order queue</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-rose shrink-0 transition-colors" aria-hidden="true" />
                </Link>

                <Link
                    href="/admin/inventory"
                    className="group rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5 hover:border-rose hover:shadow-[var(--shadow-card-hover)] transition-[border-color,box-shadow] flex items-center justify-between gap-3"
                >
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-medium text-ink-muted mb-1">
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            <span>Low stock alerts</span>
                        </div>
                        <p className="text-2xl font-sans font-semibold text-ink tabular-nums">{lowStockCount}</p>
                        <p className="text-xs text-rose font-medium mt-1.5">Review inventory levels</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-rose shrink-0 transition-colors" aria-hidden="true" />
                </Link>

                <Link
                    href="/admin/settings"
                    className="group rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5 hover:border-rose hover:shadow-[var(--shadow-card-hover)] transition-[border-color,box-shadow] flex items-center justify-between gap-3"
                >
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs font-medium text-ink-muted mb-1">
                            <Target className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            <span>Monthly goal</span>
                        </div>
                        <p className="text-2xl font-sans font-semibold text-ink tabular-nums">{formatCurrency(targetGoal)}</p>
                        <p className="text-xs text-rose font-medium mt-1.5">Update store settings</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-rose shrink-0 transition-colors" aria-hidden="true" />
                </Link>
            </div>
        </div>
    );
}
