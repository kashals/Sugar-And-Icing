import Link from 'next/link';
import Image from 'next/image';
import { Package, Plus, ArrowUpRight, ArrowDownRight, ClipboardList, AlertTriangle, Settings } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { formatCurrency } from '@/lib/utils';
import { REVENUE_ORDER_STATUSES } from '@/lib/pricing';
import { ExcelExportButton } from './_components/ExcelExportButton';
import { DashboardCharts } from './_components/DashboardCharts';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function calcDelta(current: number, previous: number): number | null {
    if (previous <= 0) {
        return current > 0 ? 100 : null;
    }
    return ((current - previous) / previous) * 100;
}

function DeltaBadge({ delta, suffix }: { delta: number | null; suffix: string }) {
    if (delta === null) {
        return <span className="text-xs font-medium text-neutral-500">No prior month data</span>;
    }
    const positive = delta >= 0;
    return (
        <div className="flex items-center gap-2 text-xs font-semibold">
            <span
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full ${
                    positive ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
                }`}
            >
                {positive ? (
                    <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                ) : (
                    <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                )}
                {Math.abs(delta).toFixed(0)}%
            </span>
            <span className="text-neutral-500">{suffix}</span>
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

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Dashboard Overview</h1>
                    <p className="text-neutral-600 mt-1 text-sm">
                        Live sales, orders, inventory alerts, and store performance.
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <ExcelExportButton
                        data={allOrders.map((order) => ({
                            OrderID: order.id,
                            TotalAmount: Number(order.total_amount) || 0,
                            Status: order.status,
                            CreatedAt: order.created_at,
                        }))}
                        columns={[
                            { header: 'Order ID', key: 'OrderID', width: 38, type: 'text' },
                            { header: 'Total Amount', key: 'TotalAmount', width: 16, type: 'currency' },
                            { header: 'Status', key: 'Status', width: 18, type: 'text' },
                            { header: 'Created At', key: 'CreatedAt', width: 22, type: 'date' },
                        ]}
                        filename="Dashboard_Orders_Report"
                        sheetName="Orders"
                    />
                    <Link
                        href="/admin/orders/new"
                        className="inline-flex items-center justify-center gap-2 px-4 h-[42px] bg-sai-charcoal rounded-xl text-sm font-semibold text-white hover:bg-black transition-colors"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        New Order
                    </Link>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <p className="text-xs font-semibold text-neutral-500 mb-3">All-Time Sales</p>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">{formatCurrency(totalSales)}</p>
                    <p className="text-xs text-neutral-500">Across all paid and fulfilled orders</p>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <p className="text-xs font-semibold text-neutral-500 mb-3">Total Orders</p>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">{allOrders.length}</p>
                    <DeltaBadge delta={calcDelta(currentMonthOrders, lastMonthOrders)} suffix="vs last month" />
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <p className="text-xs font-semibold text-neutral-500 mb-3">This Month Revenue</p>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">{formatCurrency(currentMonthRevenue)}</p>
                    <DeltaBadge delta={calcDelta(currentMonthRevenue, lastMonthRevenue)} suffix="vs last month" />
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <p className="text-xs font-semibold text-neutral-500 mb-3">Total Customers</p>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">{allCustomers.length}</p>
                    <DeltaBadge delta={calcDelta(currentMonthCustomers, lastMonthCustomers)} suffix="new vs last month" />
                </div>
            </div>

            <DashboardCharts
                monthlyData={monthlyData}
                targetGoal={targetGoal}
                currentRevenue={currentMonthRevenue}
                todayEarned={todayEarned}
                lastMonthRevenue={lastMonthRevenue}
            />

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                <div className="flex items-center justify-between p-6 border-b border-neutral-100">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal">Top Selling Products</h2>
                    <Link
                        href="/admin/products"
                        className="inline-flex items-center min-h-[38px] px-3.5 py-1.5 border border-neutral-200 rounded-lg text-sm font-semibold text-sai-charcoal hover:bg-neutral-50 transition-colors"
                    >
                        Manage Products
                    </Link>
                </div>
                <div className="w-full overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[640px]">
                        <thead>
                            <tr className="border-b border-neutral-100 bg-neutral-50/60">
                                <th className="py-3.5 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">Product</th>
                                <th className="py-3.5 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-wider">Category</th>
                                <th className="py-3.5 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-wider text-right">Avg Price</th>
                                <th className="py-3.5 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-wider text-right">Units Sold</th>
                                <th className="py-3.5 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-wider text-right">Revenue</th>
                            </tr>
                        </thead>
                        <tbody>
                            {topSellingProducts.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="py-10 text-center text-sm text-neutral-500">
                                        No completed sales data yet.
                                    </td>
                                </tr>
                            ) : (
                                topSellingProducts.map((product) => {
                                    const avgPrice = product.quantity > 0 ? product.totalAmount / product.quantity : 0;
                                    return (
                                        <tr key={product.id} className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/50 transition-colors">
                                            <td className="py-4 px-6">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-lg bg-neutral-100 overflow-hidden flex items-center justify-center shrink-0 relative">
                                                        {product.imageUrl ? (
                                                            <Image src={product.imageUrl} alt={product.name} fill className="object-cover" />
                                                        ) : (
                                                            <Package className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                                                        )}
                                                    </div>
                                                    <span className="text-sm font-semibold text-sai-charcoal">{product.name}</span>
                                                </div>
                                            </td>
                                            <td className="py-4 px-6 text-sm text-neutral-600">{product.categoryName}</td>
                                            <td className="py-4 px-6 text-sm text-neutral-700 text-right">{formatCurrency(avgPrice)}</td>
                                            <td className="py-4 px-6 text-sm font-semibold text-sai-charcoal text-right">{product.quantity}</td>
                                            <td className="py-4 px-6 text-sm font-serif font-bold text-sai-charcoal text-right">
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

            <div className="grid gap-4 md:grid-cols-3">
                <Link
                    href="/admin/orders"
                    className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 hover:border-sai-pink-dark transition-colors flex items-center justify-between"
                >
                    <div>
                        <p className="text-xs font-semibold text-neutral-500 mb-1">Orders Needing Attention</p>
                        <p className="text-2xl font-serif font-bold text-sai-charcoal">{pendingActionOrders}</p>
                        <p className="text-xs text-sai-pink-dark font-medium mt-1">Open order queue</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-sai-pink-light flex items-center justify-center text-sai-pink-dark">
                        <ClipboardList className="w-5 h-5" aria-hidden="true" />
                    </div>
                </Link>

                <Link
                    href="/admin/inventory"
                    className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 hover:border-sai-pink-dark transition-colors flex items-center justify-between"
                >
                    <div>
                        <p className="text-xs font-semibold text-neutral-500 mb-1">Low Stock Alerts</p>
                        <p className="text-2xl font-serif font-bold text-sai-charcoal">{lowStockCount}</p>
                        <p className="text-xs text-sai-pink-dark font-medium mt-1">Review inventory levels</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-amber-50 flex items-center justify-center text-amber-700">
                        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                    </div>
                </Link>

                <Link
                    href="/admin/settings"
                    className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 hover:border-sai-pink-dark transition-colors flex items-center justify-between"
                >
                    <div>
                        <p className="text-xs font-semibold text-neutral-500 mb-1">Monthly Goal</p>
                        <p className="text-2xl font-serif font-bold text-sai-charcoal">{formatCurrency(targetGoal)}</p>
                        <p className="text-xs text-sai-pink-dark font-medium mt-1">Update store settings</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-neutral-100 flex items-center justify-center text-sai-charcoal">
                        <Settings className="w-5 h-5" aria-hidden="true" />
                    </div>
                </Link>
            </div>
        </div>
    );
}
