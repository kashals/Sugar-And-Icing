'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { ShoppingBag } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';

export interface CustomerOrderItem {
    id: string;
    status: string;
    total_amount: number;
    created_at: string | null;
}

const STATUS_FILTER_OPTIONS = [
    { label: 'All Statuses', value: 'all' },
    { label: 'To Pay', value: 'pending_payment' },
    { label: 'Paid', value: 'paid' },
    { label: 'Preparing', value: 'preparing' },
    { label: 'Ready to Pickup', value: 'ready_to_pickup' },
    { label: 'Out for Delivery', value: 'out_for_delivery' },
    { label: 'Completed', value: 'completed' },
    { label: 'Cancelled', value: 'cancelled' },
    { label: 'Refunded', value: 'refunded' },
];

export function CustomerOrderHistory({ orders }: { orders: CustomerOrderItem[] }) {
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    const filteredOrders = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        return orders.filter((order) => {
            const matchesStatus =
                statusFilter === 'all' || order.status.toLowerCase() === statusFilter;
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
    }, [orders, searchQuery, statusFilter]);

    const activeLabel =
        STATUS_FILTER_OPTIONS.find((opt) => opt.value === statusFilter)?.label ?? 'All Statuses';

    return (
        <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h2 className="text-xl font-serif font-bold text-sai-charcoal tracking-tight">
                    Order History
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        placeholder="Search order ID or date..."
                        className="w-full sm:w-64"
                    />
                    <SharedFilterDropdown
                        options={STATUS_FILTER_OPTIONS}
                        activeValue={statusFilter}
                        onFilterChange={setStatusFilter}
                        triggerLabel={activeLabel}
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 shadow-sm overflow-hidden">
                {filteredOrders.length === 0 ? (
                    <div className="p-12 text-center text-neutral-500 flex flex-col items-center justify-center">
                        <div className="bg-neutral-50 h-14 w-14 rounded-full flex items-center justify-center mb-3">
                            <ShoppingBag className="h-6 w-6 text-neutral-400" aria-hidden="true" />
                        </div>
                        <h3 className="font-semibold text-sai-charcoal mb-1">
                            {orders.length === 0 ? 'No Orders Placed' : 'No Matching Orders'}
                        </h3>
                        <p className="text-sm">
                            {orders.length === 0
                                ? 'This customer has not placed any orders yet.'
                                : 'Adjust the search or status filter to view orders.'}
                        </p>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-neutral-50/80 text-neutral-500 text-[11px] uppercase font-bold tracking-wider border-b border-neutral-200">
                                <tr>
                                    <th className="py-4 px-6">Order ID</th>
                                    <th className="py-4 px-6">Date</th>
                                    <th className="py-4 px-6">Status</th>
                                    <th className="py-4 px-6 text-right">Total</th>
                                    <th className="py-4 px-6 text-right">Action</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-neutral-100">
                                {filteredOrders.map((order) => (
                                    <tr key={order.id} className="hover:bg-neutral-50/50 transition-colors">
                                        <td className="py-4 px-6 whitespace-nowrap">
                                            <span className="font-medium text-sai-charcoal bg-neutral-100 px-2.5 py-1 rounded-md text-xs font-mono">
                                                #{order.id.slice(0, 8)}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 text-neutral-600 whitespace-nowrap">
                                            {order.created_at
                                                ? format(new Date(order.created_at), 'MMM d, yyyy')
                                                : 'N/A'}
                                        </td>
                                        <td className="py-4 px-6 whitespace-nowrap">
                                            <span
                                                className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider border ${getOrderStatusBadgeClass(order.status)}`}
                                            >
                                                {getOrderStatusLabel(order.status)}
                                            </span>
                                        </td>
                                        <td className="py-4 px-6 font-bold text-sai-charcoal whitespace-nowrap text-right">
                                            {formatCurrency(order.total_amount)}
                                        </td>
                                        <td className="py-4 px-6 text-right whitespace-nowrap">
                                            <Link
                                                href={`/admin/orders/${order.id}`}
                                                className="inline-flex items-center justify-center py-1.5 px-3 rounded-lg text-xs font-semibold text-sai-pink-dark bg-pink-50 hover:bg-sai-pink-dark hover:text-white transition-colors"
                                            >
                                                View Order
                                            </Link>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
}
