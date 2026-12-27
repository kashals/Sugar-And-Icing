'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Eye, Trash2, ShoppingBag, Plus, AlertCircle } from 'lucide-react';
import { formatCurrency, getInitials } from '@/lib/utils';
import { getOrderStatusLabel, getOrderStatusBadgeClass } from '@/lib/pricing';
import { bulkUpdateOrderStatus, deleteOrder } from '../_actions';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import AlertModal from '@/app/components/AlertModal';

export interface OrderProfile {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    username: string | null;
    avatar_url: string | null;
}

export interface OrderRow {
    id: string;
    status: string;
    total_amount: number;
    created_at: string;
    delivery_type: string | null;
    delivery_date: string | null;
    delivery_slot: string | null;
    item_count: number;
    profiles: OrderProfile | null;
}

export function OrdersInteractiveTable({ orders }: { orders: OrderRow[] }) {
    const router = useRouter();
    const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('All');
    const [fulfillmentFilter, setFulfillmentFilter] = useState('All');
    const [sortOption, setSortOption] = useState('newest');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteTarget, setDeleteTarget] = useState<OrderRow | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);
    const [bulkBusy, setBulkBusy] = useState(false);

    const itemsPerPage = 10;

    const visibleOrders = useMemo(
        () => orders.filter((o) => !deletedIds.has(o.id)),
        [orders, deletedIds]
    );

    const filteredOrders = useMemo(() => {
        const searchLower = searchQuery.toLowerCase();
        const filtered = visibleOrders.filter((order) => {
            const p = order.profiles;
            const customerName = p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : 'Guest';
            const matchesSearch =
                order.id.toLowerCase().includes(searchLower) ||
                customerName.toLowerCase().includes(searchLower) ||
                (p?.username ?? '').toLowerCase().includes(searchLower) ||
                (p?.email ?? '').toLowerCase().includes(searchLower);

            const matchesStatus = statusFilter === 'All' || order.status.toLowerCase() === statusFilter.toLowerCase();
            const dType = (order.delivery_type ?? '').toLowerCase();
            const matchesFulfillment =
                fulfillmentFilter === 'All' ||
                (fulfillmentFilter === 'delivery' && dType === 'delivery') ||
                (fulfillmentFilter === 'pickup' && dType === 'pickup');

            return matchesSearch && matchesStatus && matchesFulfillment;
        });

        return [...filtered].sort((a, b) => {
            if (sortOption === 'amount_desc') return Number(b.total_amount) - Number(a.total_amount);
            if (sortOption === 'amount_asc') return Number(a.total_amount) - Number(b.total_amount);
            if (sortOption === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
    }, [visibleOrders, searchQuery, statusFilter, fulfillmentFilter, sortOption]);

    const totalPages = Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedOrders = useMemo(
        () => filteredOrders.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage),
        [filteredOrders, safePage]
    );

    const exportSource = useMemo(
        () => (selectedIds.size > 0 ? filteredOrders.filter((o) => selectedIds.has(o.id)) : filteredOrders),
        [filteredOrders, selectedIds]
    );

    const exportData = useMemo(
        () =>
            exportSource.map((o) => ({
                ID: o.id,
                Customer: o.profiles ? `${o.profiles.first_name ?? ''} ${o.profiles.last_name ?? ''}`.trim() : 'Guest',
                Email: o.profiles?.email ?? '',
                Status: getOrderStatusLabel(o.status),
                Fulfillment: o.delivery_type ?? 'N/A',
                Schedule: o.delivery_date ? `${format(new Date(o.delivery_date), 'yyyy-MM-dd')} ${o.delivery_slot ?? ''}`.trim() : '',
                Items: o.item_count,
                Total: Number(o.total_amount),
                Date: o.created_at,
            })),
        [exportSource]
    );

    const handleDeleteConfirm = async (): Promise<boolean> => {
        if (!deleteTarget) return true;
        setFeedback(null);
        const result = await deleteOrder(deleteTarget.id);
        if (result?.error) {
            setFeedback({ type: 'error', message: result.error });
            return true;
        }
        setDeletedIds((prev) => new Set(prev).add(deleteTarget.id));
        setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(deleteTarget.id);
            return next;
        });
        setDeleteTarget(null);
        router.refresh();
        return true;
    };

    const handleBulkStatus = async (status: string) => {
        if (selectedIds.size === 0) return;
        setBulkBusy(true);
        setFeedback(null);
        const res = await bulkUpdateOrderStatus(Array.from(selectedIds), status);
        if (res.error) {
            setFeedback({ type: 'error', message: res.error });
        } else {
            setFeedback({
                type: 'success',
                message: `Updated ${res.updated ?? 0} order(s)${res.skipped ? `, skipped ${res.skipped} due to status transition rules.` : '.'}`,
            });
            setSelectedIds(new Set());
            router.refresh();
        }
        setBulkBusy(false);
    };

    const toggleSelectAll = () => {
        if (selectedIds.size === paginatedOrders.length && paginatedOrders.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(paginatedOrders.map((o) => o.id)));
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    return (
        <>
            {feedback && (
                <div
                    role="alert"
                    className={`mb-4 p-4 rounded-xl border flex items-start gap-2.5 text-sm ${
                        feedback.type === 'error'
                            ? 'bg-red-50 border-red-200 text-red-800'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="flex-1">{feedback.message}</span>
                    <button type="button" onClick={() => setFeedback(null)} className="text-xs font-semibold hover:underline">
                        Dismiss
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                    placeholder="Search order ID, name, or email..."
                    className="w-full xl:w-72 flex-shrink-0"
                />

                <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
                    <SharedFilterDropdown
                        options={[
                            { label: 'All Statuses', value: 'All' },
                            { label: 'To Pay', value: 'pending_payment' },
                            { label: 'Paid', value: 'paid' },
                            { label: 'Preparing', value: 'preparing' },
                            { label: 'Ready to Pickup', value: 'ready_to_pickup' },
                            { label: 'Out for Delivery', value: 'out_for_delivery' },
                            { label: 'Delivered', value: 'delivered' },
                            { label: 'Completed', value: 'completed' },
                            { label: 'Cancelled', value: 'cancelled' },
                            { label: 'Refunded', value: 'refunded' },
                        ]}
                        activeValue={statusFilter}
                        onFilterChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'All Types', value: 'All' },
                            { label: 'Delivery', value: 'delivery' },
                            { label: 'Pickup', value: 'pickup' },
                        ]}
                        activeValue={fulfillmentFilter}
                        onFilterChange={(v) => { setFulfillmentFilter(v); setCurrentPage(1); }}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Newest First', value: 'newest' },
                            { label: 'Oldest First', value: 'oldest' },
                            { label: 'Highest Total', value: 'amount_desc' },
                            { label: 'Lowest Total', value: 'amount_asc' },
                        ]}
                        activeValue={sortOption}
                        onFilterChange={(v) => { setSortOption(v); setCurrentPage(1); }}
                    />
                    <ExcelExportButton
                        data={exportData}
                        columns={[
                            { header: 'Order ID', key: 'ID', width: 38, type: 'text' },
                            { header: 'Customer', key: 'Customer', width: 22, type: 'text' },
                            { header: 'Email', key: 'Email', width: 26, type: 'text' },
                            { header: 'Status', key: 'Status', width: 16, type: 'text' },
                            { header: 'Fulfillment', key: 'Fulfillment', width: 14, type: 'text' },
                            { header: 'Schedule', key: 'Schedule', width: 22, type: 'text' },
                            { header: 'Items', key: 'Items', width: 8, type: 'number' },
                            { header: 'Total', key: 'Total', width: 14, type: 'currency' },
                            { header: 'Order Date', key: 'Date', width: 20, type: 'date' },
                        ]}
                        filename="Orders_Export"
                        sheetName="Orders"
                        buttonLabel={selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export'}
                    />
                    <Link
                        href="/admin/orders/new"
                        className="inline-flex items-center justify-center gap-2 px-5 bg-sai-charcoal rounded-xl text-sm font-semibold text-white hover:bg-black transition-colors h-[42px] whitespace-nowrap"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        New Order
                    </Link>
                </div>
            </div>

            {selectedIds.size > 0 && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-sai-pink-light/50 border border-sai-pink/40 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-sai-charcoal">
                        {selectedIds.size} order(s) selected
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkStatus('preparing')}
                            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                        >
                            Mark Preparing
                        </button>
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkStatus('ready_to_pickup')}
                            className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-semibold hover:bg-purple-700 disabled:opacity-50"
                        >
                            Ready to Pickup
                        </button>
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkStatus('completed')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                        >
                            Mark Completed
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-xs font-semibold"
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-neutral-100 bg-neutral-50/50">
                                <th className="py-4 px-5 w-12 text-center">
                                    <SharedTableCheckbox
                                        checked={selectedIds.size === paginatedOrders.length && paginatedOrders.length > 0}
                                        onClick={toggleSelectAll}
                                    />
                                </th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Order</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Customer</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Status</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Fulfillment</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Schedule</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-right">Total</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedOrders.map((order) => {
                                const isSelected = selectedIds.has(order.id);
                                const p = order.profiles;
                                const customerName = p
                                    ? [p.first_name, p.last_name].filter(Boolean).join(' ').trim() || p.email || 'Customer'
                                    : 'Walk-in / Guest';

                                return (
                                    <tr
                                        key={order.id}
                                        onClick={() => router.push(`/admin/orders/${order.id}`)}
                                        className={`border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60 transition-colors cursor-pointer ${isSelected ? 'bg-sai-pink-light/20' : ''}`}
                                    >
                                        <td className="py-5 px-5 text-center" onClick={(e) => { e.stopPropagation(); toggleSelect(order.id); }}>
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={(e) => { e.stopPropagation(); toggleSelect(order.id); }}
                                            />
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap">
                                            <p className="font-mono text-xs font-bold text-sai-charcoal">
                                                #{order.id.slice(0, 8).toUpperCase()}
                                            </p>
                                            <p className="text-[11px] text-neutral-500 mt-0.5">
                                                {format(new Date(order.created_at), 'MMM d, yyyy')}
                                            </p>
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                <div className="w-9 h-9 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-xs font-bold overflow-hidden relative shrink-0">
                                                    {p?.avatar_url ? (
                                                        <Image src={p.avatar_url} alt={customerName} fill className="object-cover" />
                                                    ) : (
                                                        getInitials(p?.first_name ?? undefined, p?.last_name ?? undefined, p?.email ?? undefined)
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-semibold text-sai-charcoal">{customerName}</p>
                                                    <p className="text-xs text-neutral-500">
                                                        {order.item_count} item{order.item_count === 1 ? '' : 's'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${getOrderStatusBadgeClass(order.status)}`}>
                                                {getOrderStatusLabel(order.status)}
                                            </span>
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap text-sm text-neutral-700 capitalize">
                                            {order.delivery_type || 'N/A'}
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap">
                                            {order.delivery_date ? (
                                                <div>
                                                    <p className="text-sm font-medium text-sai-charcoal">
                                                        {format(new Date(order.delivery_date), 'MMM d, yyyy')}
                                                    </p>
                                                    {order.delivery_slot && (
                                                        <p className="text-xs text-neutral-500">{order.delivery_slot}</p>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-neutral-500">Unscheduled</span>
                                            )}
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap text-right font-serif font-bold text-sai-charcoal">
                                            {formatCurrency(Number(order.total_amount))}
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/admin/orders/${order.id}`}
                                                    aria-label={`View order ${order.id.slice(0, 8)}`}
                                                    className="p-2 text-neutral-500 hover:text-sai-charcoal hover:bg-neutral-100 rounded-lg transition-colors"
                                                >
                                                    <Eye className="h-4 w-4" aria-hidden="true" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    aria-label={`Delete order ${order.id.slice(0, 8)}`}
                                                    onClick={() => setDeleteTarget(order)}
                                                    className="p-2 text-neutral-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                >
                                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {paginatedOrders.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-12 px-6 text-center text-neutral-500">
                                        <ShoppingBag className="w-8 h-8 text-neutral-300 mx-auto mb-2" aria-hidden="true" />
                                        <p className="text-sm font-medium">No orders match your filters.</p>
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="border-t border-neutral-100 p-4 flex flex-col items-center justify-center gap-3 text-sm text-neutral-600 bg-white">
                    <span>
                        <strong className="text-sai-charcoal">{filteredOrders.length}</strong> order(s) found
                    </span>
                    <SharedPagination
                        currentPage={safePage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            </div>

            <AlertModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                title="Delete Order?"
                message={
                    deleteTarget
                        ? `Permanently delete order #${deleteTarget.id.slice(0, 8).toUpperCase()}? Stock will be restored if it is still awaiting payment.`
                        : ''
                }
                type="delete"
                confirmText="Delete Order"
                onConfirm={handleDeleteConfirm}
            />
        </>
    );
}
