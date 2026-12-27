'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    BarChart,
    Bar,
    PieChart,
    Pie,
    Cell,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
} from 'recharts';
import { ArrowDownRight, ArrowUpRight, ShoppingBag, TrendingUp, Users, Wallet } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { getOrderStatusLabel, REVENUE_ORDER_STATUSES } from '@/lib/pricing';
import { ExcelExportButton } from '../../_components/ExcelExportButton';

export interface AnalyticsOrder {
    id: string;
    user_id: string | null;
    total_amount: number;
    status: string;
    delivery_type: string;
    created_at: string;
    customer_name: string;
}

export interface AnalyticsOrderItem {
    order_id: string;
    product_id: string | null;
    product_name: string;
    category_name: string;
    quantity: number;
    price_at_purchase: number;
    order_status: string;
    order_created_at: string;
}

type Timeframe = '7d' | '30d' | '90d' | 'year' | 'all';

const TIMEFRAMES: { label: string; value: Timeframe }[] = [
    { label: '7 Days', value: '7d' },
    { label: '30 Days', value: '30d' },
    { label: '90 Days', value: '90d' },
    { label: 'This Year', value: 'year' },
    { label: 'All Time', value: 'all' },
];

const CHART_COLORS = ['#C2185B', '#2B2B2B', '#E91E63', '#6B7280', '#F48FB1', '#9CA3AF'];

function getRangeBounds(tf: Timeframe, now: Date): { start: Date | null; prevStart: Date | null; prevEnd: Date | null } {
    if (tf === 'all') return { start: null, prevStart: null, prevEnd: null };
    if (tf === 'year') {
        const start = new Date(now.getFullYear(), 0, 1);
        const prevStart = new Date(now.getFullYear() - 1, 0, 1);
        const prevEnd = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 23, 59, 59);
        return { start, prevStart, prevEnd };
    }
    const days = tf === '7d' ? 7 : tf === '30d' ? 30 : 90;
    const start = new Date(now.getTime() - days * 86400000);
    const prevEnd = new Date(start.getTime());
    const prevStart = new Date(start.getTime() - days * 86400000);
    return { start, prevStart, prevEnd };
}

function calcDelta(current: number, previous: number | null): number | null {
    if (previous === null) return null;
    if (previous <= 0) return current > 0 ? 100 : null;
    return ((current - previous) / previous) * 100;
}

function DeltaLabel({ delta }: { delta: number | null }) {
    if (delta === null) {
        return <span className="text-xs text-neutral-500">No prior period baseline</span>;
    }
    const positive = delta >= 0;
    return (
        <span
            className={`inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded-full ${
                positive ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
            }`}
        >
            {positive ? (
                <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
            ) : (
                <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
            )}
            {Math.abs(delta).toFixed(1)}% vs prior
        </span>
    );
}

export function AnalyticsDashboard({
    orders,
    orderItems,
    totalCustomers,
}: {
    orders: AnalyticsOrder[];
    orderItems: AnalyticsOrderItem[];
    totalCustomers: number;
}) {
    const [timeframe, setTimeframe] = useState<Timeframe>('30d');
    const revenueSet = useMemo(() => new Set<string>(REVENUE_ORDER_STATUSES), []);

    const analytics = useMemo(() => {
        const now = new Date();
        const { start, prevStart, prevEnd } = getRangeBounds(timeframe, now);

        const inCurrent = orders.filter((o) => {
            if (!start) return true;
            return new Date(o.created_at) >= start;
        });

        const inPrevious =
            prevStart && prevEnd
                ? orders.filter((o) => {
                      const d = new Date(o.created_at);
                      return d >= prevStart && d < prevEnd;
                  })
                : null;

        const paidCurrent = inCurrent.filter((o) => revenueSet.has(o.status.toLowerCase()));
        const paidPrevious = inPrevious
            ? inPrevious.filter((o) => revenueSet.has(o.status.toLowerCase()))
            : null;

        const revenue = paidCurrent.reduce((sum, o) => sum + o.total_amount, 0);
        const prevRevenue = paidPrevious
            ? paidPrevious.reduce((sum, o) => sum + o.total_amount, 0)
            : null;

        const orderCount = inCurrent.length;
        const prevOrderCount = inPrevious ? inPrevious.length : null;

        const aov = paidCurrent.length > 0 ? revenue / paidCurrent.length : 0;
        const prevAov =
            paidPrevious && paidPrevious.length > 0
                ? (prevRevenue ?? 0) / paidPrevious.length
                : null;

        const activeCustomerIds = new Set(paidCurrent.map((o) => o.user_id).filter(Boolean));
        const prevCustomerIds = paidPrevious
            ? new Set(paidPrevious.map((o) => o.user_id).filter(Boolean))
            : null;

        const trendMap = new Map<string, { label: string; sortKey: string; revenue: number; orders: number }>();
        const groupByMonth = timeframe === 'year' || timeframe === 'all';
        for (const o of inCurrent) {
            const d = new Date(o.created_at);
            if (Number.isNaN(d.getTime())) continue;
            const sortKey = groupByMonth
                ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
                : d.toISOString().split('T')[0];
            const label = groupByMonth
                ? d.toLocaleDateString('en-MY', { month: 'short', year: '2-digit' })
                : d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short' });
            const bucket = trendMap.get(sortKey) ?? { label, sortKey, revenue: 0, orders: 0 };
            bucket.orders += 1;
            if (revenueSet.has(o.status.toLowerCase())) {
                bucket.revenue += o.total_amount;
            }
            trendMap.set(sortKey, bucket);
        }
        const trendData = Array.from(trendMap.values()).sort((a, b) => a.sortKey.localeCompare(b.sortKey));

        const statusMap = new Map<string, number>();
        let pickupCount = 0;
        let deliveryCount = 0;
        for (const o of inCurrent) {
            const label = getOrderStatusLabel(o.status);
            statusMap.set(label, (statusMap.get(label) ?? 0) + 1);
            if (o.delivery_type === 'pickup') pickupCount += 1;
            else deliveryCount += 1;
        }
        const statusData = Array.from(statusMap.entries())
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        const fulfillmentData = [
            { name: 'Delivery', value: deliveryCount },
            { name: 'Pickup', value: pickupCount },
        ].filter((item) => item.value > 0);

        const currentOrderIds = new Set(paidCurrent.map((o) => o.id));
        const categoryMap = new Map<string, number>();
        const productMap = new Map<string, { id: string; name: string; category: string; units: number; revenue: number }>();

        for (const item of orderItems) {
            if (!currentOrderIds.has(item.order_id)) continue;
            const lineTotal = item.quantity * item.price_at_purchase;
            categoryMap.set(item.category_name, (categoryMap.get(item.category_name) ?? 0) + lineTotal);

            const key = item.product_id ?? item.product_name;
            const prod = productMap.get(key) ?? {
                id: key,
                name: item.product_name,
                category: item.category_name,
                units: 0,
                revenue: 0,
            };
            prod.units += item.quantity;
            prod.revenue += lineTotal;
            productMap.set(key, prod);
        }

        const categoryData = Array.from(categoryMap.entries())
            .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
            .sort((a, b) => b.value - a.value);

        const topProducts = Array.from(productMap.values())
            .sort((a, b) => b.revenue - a.revenue)
            .slice(0, 6);

        const customerMap = new Map<string, { id: string | null; name: string; orders: number; spent: number }>();
        for (const o of paidCurrent) {
            const key = o.user_id ?? `guest:${o.customer_name}`;
            const entry = customerMap.get(key) ?? {
                id: o.user_id,
                name: o.customer_name,
                orders: 0,
                spent: 0,
            };
            entry.orders += 1;
            entry.spent += o.total_amount;
            customerMap.set(key, entry);
        }
        const topCustomers = Array.from(customerMap.values())
            .sort((a, b) => b.spent - a.spent)
            .slice(0, 6);

        return {
            revenue,
            revenueDelta: calcDelta(revenue, prevRevenue),
            orderCount,
            orderDelta: calcDelta(orderCount, prevOrderCount),
            aov,
            aovDelta: calcDelta(aov, prevAov),
            activeCustomers: activeCustomerIds.size,
            customerDelta: calcDelta(activeCustomerIds.size, prevCustomerIds ? prevCustomerIds.size : null),
            trendData,
            statusData,
            fulfillmentData,
            categoryData,
            topProducts,
            topCustomers,
            exportRows: inCurrent.map((o) => ({
                OrderID: o.id,
                Customer: o.customer_name,
                Status: getOrderStatusLabel(o.status),
                Fulfillment: o.delivery_type,
                Total: o.total_amount,
                Date: o.created_at,
            })),
        };
    }, [orders, orderItems, timeframe, revenueSet]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div className="inline-flex flex-wrap items-center gap-1 rounded-xl border border-neutral-200 bg-white p-1 shadow-sm">
                    {TIMEFRAMES.map((tf) => (
                        <button
                            key={tf.value}
                            type="button"
                            onClick={() => setTimeframe(tf.value)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                timeframe === tf.value
                                    ? 'bg-sai-charcoal text-white'
                                    : 'text-neutral-600 hover:bg-neutral-100'
                            }`}
                        >
                            {tf.label}
                        </button>
                    ))}
                </div>

                <ExcelExportButton
                    data={analytics.exportRows}
                    columns={[
                        { header: 'Order ID', key: 'OrderID', width: 38, type: 'text' },
                        { header: 'Customer', key: 'Customer', width: 26, type: 'text' },
                        { header: 'Status', key: 'Status', width: 18, type: 'text' },
                        { header: 'Fulfillment', key: 'Fulfillment', width: 14, type: 'text' },
                        { header: 'Total (RM)', key: 'Total', width: 16, type: 'currency' },
                        { header: 'Date', key: 'Date', width: 22, type: 'date' },
                    ]}
                    filename={`Analytics_${timeframe}`}
                    sheetName="Orders"
                    buttonLabel="Export Period"
                />
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-neutral-500">Paid Revenue</span>
                        <Wallet className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">
                        {formatCurrency(analytics.revenue)}
                    </p>
                    <DeltaLabel delta={analytics.revenueDelta} />
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-neutral-500">Orders Placed</span>
                        <ShoppingBag className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">
                        {analytics.orderCount}
                    </p>
                    <DeltaLabel delta={analytics.orderDelta} />
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-neutral-500">Average Order Value</span>
                        <TrendingUp className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">
                        {formatCurrency(analytics.aov)}
                    </p>
                    <DeltaLabel delta={analytics.aovDelta} />
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <div className="flex items-center justify-between mb-3">
                        <span className="text-xs font-semibold text-neutral-500">Active Buyers</span>
                        <Users className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                    </div>
                    <p className="text-3xl font-serif font-bold text-sai-charcoal mb-2">
                        {analytics.activeCustomers}
                    </p>
                    <span className="text-xs text-neutral-500">Out of {totalCustomers} registered customers</span>
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal">Revenue Trend</h2>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-6">Paid and fulfilled order totals</p>
                    {analytics.trendData.length === 0 ? (
                        <div className="h-[280px] flex items-center justify-center text-sm text-neutral-500">
                            No orders recorded in this period.
                        </div>
                    ) : (
                        <div className="h-[280px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={analytics.trendData} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                                    <YAxis
                                        tick={{ fontSize: 12, fill: '#6b7280' }}
                                        axisLine={false}
                                        tickLine={false}
                                        tickFormatter={(v: number) => `RM ${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                                    />
                                    <Tooltip
                                        formatter={(value, name) =>
                                            name === 'revenue'
                                                ? [formatCurrency(Number(value ?? 0)), 'Revenue']
                                                : [Number(value ?? 0), 'Orders']
                                        }
                                    />
                                    <Area
                                        type="monotone"
                                        dataKey="revenue"
                                        stroke="#C2185B"
                                        strokeWidth={2.5}
                                        fill="#FCE4EC"
                                    />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal">Fulfillment Split</h2>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-4">Delivery vs studio pickup</p>
                    {analytics.fulfillmentData.length === 0 ? (
                        <div className="h-[260px] flex items-center justify-center text-sm text-neutral-500">
                            No orders in this period.
                        </div>
                    ) : (
                        <>
                            <div className="h-[220px] w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={analytics.fulfillmentData}
                                            dataKey="value"
                                            nameKey="name"
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={55}
                                            outerRadius={82}
                                            paddingAngle={3}
                                        >
                                            {analytics.fulfillmentData.map((entry, idx) => (
                                                <Cell key={entry.name} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <Tooltip />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="flex justify-center gap-6 mt-2">
                                {analytics.fulfillmentData.map((entry, idx) => (
                                    <div key={entry.name} className="flex items-center gap-2 text-xs font-semibold text-sai-charcoal">
                                        <span
                                            className="w-3 h-3 rounded-full"
                                            style={{ backgroundColor: CHART_COLORS[idx % CHART_COLORS.length] }}
                                        />
                                        {entry.name}: {entry.value}
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal">Revenue by Category</h2>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-6">Line-item sales from paid orders</p>
                    {analytics.categoryData.length === 0 ? (
                        <div className="h-[240px] flex items-center justify-center text-sm text-neutral-500">
                            No category sales in this period.
                        </div>
                    ) : (
                        <div className="h-[240px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={analytics.categoryData} layout="vertical" margin={{ left: 16, right: 16 }}>
                                    <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f4f4f5" />
                                    <XAxis type="number" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                                    <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12, fill: '#374151' }} axisLine={false} tickLine={false} />
                                    <Tooltip formatter={(value) => [formatCurrency(Number(value ?? 0)), 'Revenue']} />
                                    <Bar dataKey="value" fill="#C2185B" radius={[0, 6, 6, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal">Order Status Breakdown</h2>
                    <p className="text-xs text-neutral-500 mt-0.5 mb-6">Count of orders by current status</p>
                    {analytics.statusData.length === 0 ? (
                        <div className="h-[240px] flex items-center justify-center text-sm text-neutral-500">
                            No orders in this period.
                        </div>
                    ) : (
                        <div className="h-[240px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={analytics.statusData} margin={{ left: 0, right: 16 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                                    <Tooltip />
                                    <Bar dataKey="value" fill="#2B2B2B" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-neutral-100">
                        <h2 className="text-xl font-serif font-bold text-sai-charcoal">Top Products</h2>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-neutral-50/70 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-100">
                                <tr>
                                    <th className="py-3 px-6">Product</th>
                                    <th className="py-3 px-4 text-right">Units</th>
                                    <th className="py-3 px-6 text-right">Revenue</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                                {analytics.topProducts.length === 0 ? (
                                    <tr>
                                        <td colSpan={3} className="py-10 text-center text-neutral-500">
                                            No product sales in this period.
                                        </td>
                                    </tr>
                                ) : (
                                    analytics.topProducts.map((p) => (
                                        <tr key={p.id}>
                                            <td className="py-3.5 px-6">
                                                <p className="font-semibold text-sai-charcoal">{p.name}</p>
                                                <p className="text-xs text-neutral-500">{p.category}</p>
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-semibold text-sai-charcoal">{p.units}</td>
                                            <td className="py-3.5 px-6 text-right font-bold text-sai-charcoal">
                                                {formatCurrency(p.revenue)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                    <div className="p-6 border-b border-neutral-100">
                        <h2 className="text-xl font-serif font-bold text-sai-charcoal">Top Customers</h2>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead className="bg-neutral-50/70 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-100">
                                <tr>
                                    <th className="py-3 px-6">Customer</th>
                                    <th className="py-3 px-4 text-right">Orders</th>
                                    <th className="py-3 px-6 text-right">Total Spent</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                                {analytics.topCustomers.length === 0 ? (
                                    <tr>
                                        <td colSpan={3} className="py-10 text-center text-neutral-500">
                                            No customer purchases in this period.
                                        </td>
                                    </tr>
                                ) : (
                                    analytics.topCustomers.map((c) => (
                                        <tr key={c.id ?? c.name}>
                                            <td className="py-3.5 px-6 font-semibold text-sai-charcoal">
                                                {c.id ? (
                                                    <Link href={`/admin/customers/${c.id}`} className="hover:text-sai-pink-dark hover:underline">
                                                        {c.name}
                                                    </Link>
                                                ) : (
                                                    c.name
                                                )}
                                            </td>
                                            <td className="py-3.5 px-4 text-right font-semibold text-sai-charcoal">{c.orders}</td>
                                            <td className="py-3.5 px-6 text-right font-bold text-sai-charcoal">
                                                {formatCurrency(c.spent)}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
