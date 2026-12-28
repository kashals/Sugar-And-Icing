'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { Calendar, ChevronRight, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import { buttonClass } from '@/app/components/ui/Button';

export interface CustomerOrderItem {
    id: string;
    status: string;
    total_amount: number;
    created_at: string | null;
}

const STATUS_FILTER_OPTIONS = [
    { label: 'To pay', value: 'pending_payment' },
    { label: 'Paid', value: 'paid' },
    { label: 'Preparing', value: 'preparing' },
    { label: 'Ready to pickup', value: 'ready_to_pickup' },
    { label: 'Out for delivery', value: 'out_for_delivery' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
    { label: 'Refunded', value: 'refunded' },
];

export function CustomerOrderHistory({ orders }: { orders: CustomerOrderItem[] }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilters, setStatusFilters] = useState<string[]>([]);

    const filteredOrders = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        const statusSet = new Set(statusFilters);
        return orders.filter((order) => {
            const matchesStatus =
                statusSet.size === 0 || statusSet.has(order.status.toLowerCase());
            const formattedDate = order.created_at
                ? format(new Date(order.created_at), 'MMM d, yyyy').toLowerCase()
                : '';
            const matchesSearch =
                !needle ||
                order.id.toLowerCase().includes(needle) ||
                order.status.toLowerCase().replace(/_/g, ' ').includes(needle) ||
                formattedDate.includes(needle);
            return matchesStatus && matchesSearch;
        });
    }, [orders, searchQuery, statusFilters]);

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-lg font-serif font-medium text-ink">Order history</h2>
                <div className="flex flex-wrap items-center gap-2.5">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        placeholder="Search order ID or date..."
                        className="w-full sm:w-64"
                    />
                    <SharedFilterDropdown
                        multi
                        allLabel="All statuses"
                        triggerLabel="Status"
                        options={STATUS_FILTER_OPTIONS}
                        selectedValues={statusFilters}
                        onMultiChange={setStatusFilters}
                    />
                </div>
            </div>

            <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
                {filteredOrders.length === 0 ? (
                    <div className="p-10 text-center text-ink-muted flex flex-col items-center justify-center">
                        <div className="bg-canvas h-12 w-12 rounded-full flex items-center justify-center mb-3 border border-hairline">
                            <ShoppingBag className="h-5 w-5 text-ink-muted" aria-hidden="true" />
                        </div>
                        <h3 className="font-semibold text-sm text-ink mb-1">
                            {orders.length === 0
                                ? 'No orders placed'
                                : searchQuery.trim()
                                  ? `No results for "${searchQuery.trim()}"`
                                  : 'No matching orders'}
                        </h3>
                        <p className="text-xs text-ink-muted">
                            {orders.length === 0
                                ? 'This customer has not placed any orders yet.'
                                : 'Adjust the search or status filter to view orders.'}
                        </p>
                        {(searchQuery.trim() || statusFilters.length > 0) && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setStatusFilters([]);
                                }}
                                className="mt-3 text-xs font-medium text-rose hover:underline"
                            >
                                Clear search and filters
                            </button>
                        )}
                    </div>
                ) : (
                    <>
                        <div className="md:hidden divide-y divide-hairline">
                            {filteredOrders.map((order) => (
                                <Link
                                    key={order.id}
                                    href={`/admin/orders/${order.id}`}
                                    className="flex items-center justify-between gap-3 p-4 hover:bg-canvas/50 transition-colors"
                                >
                                    <div className="min-w-0 space-y-1.5">
                                        <div className="flex items-center gap-2">
                                            <span className="font-mono text-xs font-medium text-ink bg-canvas border border-hairline px-2 py-0.5 rounded-md">
                                                #{order.id.slice(0, 8)}
                                            </span>
                                            <span
                                                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border ${getOrderStatusBadgeClass(order.status)}`}
                                            >
                                                {getOrderStatusLabel(order.status)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-ink-muted flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                                            {order.created_at
                                                ? format(new Date(order.created_at), 'MMM d, yyyy')
                                                : 'N/A'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className="text-sm font-semibold text-ink tabular-nums">
                                            {formatCurrency(order.total_amount)}
                                        </span>
                                        <ChevronRight className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                    </div>
                                </Link>
                            ))}
                        </div>

                        <div className="hidden md:block overflow-x-auto">
                            <table className="w-full text-sm text-left">
                                <thead className="bg-admin-bg text-ink-muted text-xs font-medium border-b border-hairline">
                                    <tr>
                                        <th className="py-3.5 px-6">Order ID</th>
                                        <th className="py-3.5 px-6">Date</th>
                                        <th className="py-3.5 px-6">Status</th>
                                        <th className="py-3.5 px-6 text-right">Total</th>
                                        <th className="py-3.5 px-6 text-right">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-hairline">
                                    {filteredOrders.map((order) => (
                                        <tr key={order.id} className="hover:bg-canvas/50 transition-colors">
                                            <td className="py-4 px-6 whitespace-nowrap">
                                                <span className="font-medium text-ink bg-canvas border border-hairline px-2.5 py-1 rounded-md text-xs font-mono">
                                                    #{order.id.slice(0, 8)}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 text-ink-secondary whitespace-nowrap">
                                                {order.created_at
                                                    ? format(new Date(order.created_at), 'MMM d, yyyy')
                                                    : 'N/A'}
                                            </td>
                                            <td className="py-4 px-6 whitespace-nowrap">
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderStatusBadgeClass(order.status)}`}
                                                >
                                                    {getOrderStatusLabel(order.status)}
                                                </span>
                                            </td>
                                            <td className="py-4 px-6 font-semibold text-ink whitespace-nowrap text-right tabular-nums">
                                                {formatCurrency(order.total_amount)}
                                            </td>
                                            <td className="py-4 px-6 text-right whitespace-nowrap">
                                                <Link
                                                    href={`/admin/orders/${order.id}`}
                                                    className={buttonClass({ variant: 'soft', size: 'sm' })}
                                                >
                                                    View order
                                                </Link>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </div>
        </div>
    );
}
