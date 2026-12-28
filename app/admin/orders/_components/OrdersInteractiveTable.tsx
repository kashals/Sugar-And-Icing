'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
    Eye,
    Trash2,
    ShoppingBag,
    Plus,
    Truck,
    Store,
    Calendar,
    Clock,
    SlidersHorizontal,
    ArrowUpDown,
    ChevronRight,
} from 'lucide-react';
import { formatCurrency, getInitials } from '@/lib/utils';
import {
    canDeleteOrderRecord,
    getAllowedAdminOrderTransitions,
    getOrderStatusBadgeClass,
    getOrderStatusLabel,
    isStripeBackedOrder,
} from '@/lib/pricing';
import { bulkDeleteOrders, bulkUpdateOrderStatus, deleteOrder } from '../_actions';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import { AdminMobileFilterMenu } from '../../_components/AdminMobileFilterMenu';
import {
    AdminBulkActionBar,
    AdminBulkActionButton,
    BULK_EXPORT_BUTTON_CLASS,
} from '../../_components/AdminBulkActionBar';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import AlertModal from '@/app/components/AlertModal';
import { buttonClass } from '@/app/components/ui/Button';
import { useToast } from '@/app/components/ui/ToastProvider';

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
    payment_method: string | null;
    has_stripe_intent: boolean;
    has_customer_account?: boolean;
    item_count: number;
    profiles: OrderProfile | null;
}

const BULK_STATUS_CANDIDATES: Array<{ status: string; label: string; tone: 'default' | 'primary' | 'danger' }> = [
    { status: 'preparing', label: 'Preparing', tone: 'default' },
    { status: 'ready_to_pickup', label: 'Ready', tone: 'default' },
    { status: 'out_for_delivery', label: 'Delivering', tone: 'default' },
    { status: 'delivered', label: 'Delivered', tone: 'primary' },
    { status: 'completed', label: 'Complete', tone: 'primary' },
    { status: 'cancelled', label: 'Cancel', tone: 'danger' },
];

function CustomerAvatar({
    avatarUrl,
    customerName,
    firstName,
    lastName,
    email,
}: {
    avatarUrl: string | null | undefined;
    customerName: string;
    firstName: string | null | undefined;
    lastName: string | null | undefined;
    email: string | null | undefined;
}) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="w-9 h-9 rounded-full bg-blush text-rose flex items-center justify-center text-xs font-semibold overflow-hidden relative shrink-0 border border-hairline">
            {avatarUrl && !imgError ? (
                <Image
                    src={avatarUrl}
                    alt={customerName}
                    fill
                    sizes="36px"
                    className="object-cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                getInitials(firstName ?? undefined, lastName ?? undefined, email ?? undefined)
            )}
        </div>
    );
}

export function OrdersInteractiveTable({ orders }: { orders: OrderRow[] }) {
    const router = useRouter();
    const toast = useToast();
    const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [fulfillmentFilters, setFulfillmentFilters] = useState<string[]>([]);
    const [sortOption, setSortOption] = useState('newest');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteTarget, setDeleteTarget] = useState<OrderRow | null>(null);
    const [bulkCancelIds, setBulkCancelIds] = useState<string[] | null>(null);
    const [bulkDeleteIds, setBulkDeleteIds] = useState<string[] | null>(null);
    const [bulkBusy, setBulkBusy] = useState(false);

    const itemsPerPage = 10;

    const visibleOrders = useMemo(
        () => orders.filter((o) => !deletedIds.has(o.id)),
        [orders, deletedIds]
    );

    const filteredOrders = useMemo(() => {
        const searchLower = searchQuery.trim().toLowerCase();
        const statusSet = new Set(statusFilters.map((s) => s.toLowerCase()));
        const fulfillmentSet = new Set(fulfillmentFilters.map((f) => f.toLowerCase()));

        const filtered = visibleOrders.filter((order) => {
            const p = order.profiles;
            const customerName = p ? `${p.first_name ?? ''} ${p.last_name ?? ''}`.trim() : 'Guest';
            const matchesSearch =
                !searchLower ||
                order.id.toLowerCase().includes(searchLower) ||
                customerName.toLowerCase().includes(searchLower) ||
                (p?.username ?? '').toLowerCase().includes(searchLower) ||
                (p?.email ?? '').toLowerCase().includes(searchLower);

            const matchesStatus = statusSet.size === 0 || statusSet.has(order.status.toLowerCase());
            const dType = (order.delivery_type ?? '').toLowerCase();
            const matchesFulfillment = fulfillmentSet.size === 0 || fulfillmentSet.has(dType);

            return matchesSearch && matchesStatus && matchesFulfillment;
        });

        return [...filtered].sort((a, b) => {
            if (sortOption === 'amount_desc') return Number(b.total_amount) - Number(a.total_amount);
            if (sortOption === 'amount_asc') return Number(a.total_amount) - Number(b.total_amount);
            if (sortOption === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
            return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        });
    }, [visibleOrders, searchQuery, statusFilters, fulfillmentFilters, sortOption]);

    const totalPages = Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedOrders = useMemo(
        () => filteredOrders.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage),
        [filteredOrders, safePage]
    );

    const selectedOrders = useMemo(
        () => visibleOrders.filter((o) => selectedIds.has(o.id)),
        [visibleOrders, selectedIds]
    );

    const eligibleBulkActions = useMemo(() => {
        if (selectedOrders.length === 0) return [];
        return BULK_STATUS_CANDIDATES.map((candidate) => {
            const eligibleIds = selectedOrders
                .filter((order) => {
                    const stripeOrder = isStripeBackedOrder({
                        payment_method: order.payment_method,
                        stripe_payment_intent_id: order.has_stripe_intent ? 'linked' : null,
                    });
                    const hasCustomerAccount = order.has_customer_account ?? Boolean(order.profiles);
                    const allowed = getAllowedAdminOrderTransitions(
                        order.status.toLowerCase(),
                        stripeOrder,
                        hasCustomerAccount
                    );
                    return allowed.includes(candidate.status);
                })
                .map((order) => order.id);

            return {
                ...candidate,
                eligibleIds,
            };
        }).filter((action) => action.eligibleIds.length > 0);
    }, [selectedOrders]);

    const deletableSelectedIds = useMemo(
        () =>
            selectedOrders
                .filter((order) =>
                    canDeleteOrderRecord({
                        status: order.status,
                        stripe_payment_intent_id: order.has_stripe_intent ? 'linked' : null,
                    })
                )
                .map((order) => order.id),
        [selectedOrders]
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
        const result = await deleteOrder(deleteTarget.id);
        if (result?.error) {
            toast.error(result.error);
            return true;
        }
        setDeletedIds((prev) => new Set(prev).add(deleteTarget.id));
        setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(deleteTarget.id);
            return next;
        });
        toast.success(`Order #${deleteTarget.id.slice(0, 8).toUpperCase()} deleted.`);
        setDeleteTarget(null);
        router.refresh();
        return true;
    };

    const runBulkStatus = async (targetIds: string[], status: string) => {
        if (targetIds.length === 0) return;
        setBulkBusy(true);
        const res = await bulkUpdateOrderStatus(targetIds, status);
        if (res.error) {
            toast.error(res.error);
        } else {
            const updatedCount = res.updated ?? 0;
            if (updatedCount > 0) {
                toast.success(
                    `Updated ${updatedCount} order${updatedCount === 1 ? '' : 's'} to ${getOrderStatusLabel(status)}.`
                );
            } else {
                toast.info('No selected orders were eligible for that status.');
            }
            setSelectedIds(new Set());
            router.refresh();
        }
        setBulkBusy(false);
    };

    const runBulkDelete = async (targetIds: string[]) => {
        if (targetIds.length === 0) return;
        setBulkBusy(true);
        const res = await bulkDeleteOrders(targetIds);
        if (res.error) {
            toast.error(res.error);
        } else {
            const removedIds = res.deletedIds ?? [];
            const deletedCount = res.deleted ?? removedIds.length;
            if (deletedCount > 0) {
                setDeletedIds((prev) => {
                    const next = new Set(prev);
                    removedIds.forEach((id) => next.add(id));
                    return next;
                });
                toast.success(
                    `Deleted ${deletedCount} cancelled order${deletedCount === 1 ? '' : 's'}.`
                );
            } else {
                toast.info('No selected orders were eligible for deletion.');
            }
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

    const activeFilterCount =
        statusFilters.length +
        fulfillmentFilters.length +
        (sortOption !== 'newest' ? 1 : 0);

    const resetAllFilters = () => {
        setSearchQuery('');
        setStatusFilters([]);
        setFulfillmentFilters([]);
        setSortOption('newest');
        setCurrentPage(1);
    };

    const orderExportColumns = [
        { header: 'Order ID', key: 'ID', width: 38, type: 'text' as const },
        { header: 'Customer', key: 'Customer', width: 22, type: 'text' as const },
        { header: 'Email', key: 'Email', width: 26, type: 'text' as const },
        { header: 'Status', key: 'Status', width: 16, type: 'text' as const },
        { header: 'Fulfillment', key: 'Fulfillment', width: 14, type: 'text' as const },
        { header: 'Schedule', key: 'Schedule', width: 22, type: 'text' as const },
        { header: 'Items', key: 'Items', width: 8, type: 'number' as const },
        { header: 'Total', key: 'Total', width: 14, type: 'currency' as const },
        { header: 'Order Date', key: 'Date', width: 20, type: 'date' as const },
    ];

    const emptySearchText = searchQuery.trim()
        ? `No results for "${searchQuery.trim()}".`
        : 'No orders match your filters.';

    return (
        <>
            <div className="md:hidden flex items-center gap-2 mb-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                    placeholder="Search orders or customers…"
                    className="flex-1 min-w-0"
                />
                <AdminMobileFilterMenu
                    activeCount={activeFilterCount}
                    ariaLabel="Filter orders"
                    onReset={() => {
                        setStatusFilters([]);
                        setFulfillmentFilters([]);
                        setSortOption('newest');
                        setCurrentPage(1);
                    }}
                    groups={[
                        {
                            id: 'status',
                            label: 'Status',
                            multi: true,
                            values: statusFilters,
                            allLabel: 'All',
                            options: [
                                { label: 'To pay', value: 'pending_payment' },
                                { label: 'Paid', value: 'paid' },
                                { label: 'Preparing', value: 'preparing' },
                                { label: 'Ready', value: 'ready_to_pickup' },
                                { label: 'Delivering', value: 'out_for_delivery' },
                                { label: 'Delivered', value: 'delivered' },
                                { label: 'Completed', value: 'completed' },
                                { label: 'Cancelled', value: 'cancelled' },
                                { label: 'Refunded', value: 'refunded' },
                            ],
                            onMultiChange: (vals) => { setStatusFilters(vals); setCurrentPage(1); },
                        },
                        {
                            id: 'fulfillment',
                            label: 'Fulfillment',
                            multi: true,
                            values: fulfillmentFilters,
                            allLabel: 'All',
                            options: [
                                { label: 'Delivery', value: 'delivery' },
                                { label: 'Pickup', value: 'pickup' },
                            ],
                            onMultiChange: (vals) => { setFulfillmentFilters(vals); setCurrentPage(1); },
                        },
                        {
                            id: 'sort',
                            label: 'Sort by',
                            value: sortOption,
                            options: [
                                { label: 'Newest', value: 'newest' },
                                { label: 'Oldest', value: 'oldest' },
                                { label: 'Highest', value: 'amount_desc' },
                                { label: 'Lowest', value: 'amount_asc' },
                            ],
                            onChange: (v) => { setSortOption(v); setCurrentPage(1); },
                        },
                    ]}
                />
                <Link
                    href="/admin/orders/new"
                    aria-label="New order"
                    title="New order"
                    className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-ink text-surface hover:bg-ink/90 transition-colors shrink-0"
                >
                    <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>
            </div>

            <div className="hidden md:block rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 space-y-3 mb-4">
                <div className="flex items-center gap-2.5">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                        placeholder="Search order ID, customer, or email…"
                        className="w-full"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                        <ExcelExportButton
                            data={exportData}
                            columns={orderExportColumns}
                            filename="Orders_Export"
                            sheetName="Orders"
                            buttonLabel={selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export'}
                        />
                        <Link
                            href="/admin/orders/new"
                            className={buttonClass({ variant: 'dark', size: 'md' })}
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            New order
                        </Link>
                    </div>
                </div>

                <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pt-2.5 border-t border-hairline">
                    <SharedFilterDropdown
                        multi
                        allLabel="All statuses"
                        triggerLabel="Status"
                        options={[
                            { label: 'To pay', value: 'pending_payment' },
                            { label: 'Paid', value: 'paid' },
                            { label: 'Preparing', value: 'preparing' },
                            { label: 'Ready to pickup', value: 'ready_to_pickup' },
                            { label: 'Out for delivery', value: 'out_for_delivery' },
                            { label: 'Delivered', value: 'delivered' },
                            { label: 'Completed', value: 'completed' },
                            { label: 'Cancelled', value: 'cancelled' },
                            { label: 'Refunded', value: 'refunded' },
                        ]}
                        selectedValues={statusFilters}
                        onMultiChange={(vals) => { setStatusFilters(vals); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        multi
                        allLabel="All types"
                        triggerLabel="Fulfillment"
                        options={[
                            { label: 'Delivery', value: 'delivery' },
                            { label: 'Pickup', value: 'pickup' },
                        ]}
                        selectedValues={fulfillmentFilters}
                        onMultiChange={(vals) => { setFulfillmentFilters(vals); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<Truck className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Newest first', value: 'newest' },
                            { label: 'Oldest first', value: 'oldest' },
                            { label: 'Highest total', value: 'amount_desc' },
                            { label: 'Lowest total', value: 'amount_asc' },
                        ]}
                        activeValue={sortOption}
                        onFilterChange={(v) => { setSortOption(v); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<ArrowUpDown className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    {activeFilterCount > 0 && (
                        <button
                            type="button"
                            onClick={resetAllFilters}
                            className="text-xs font-medium text-rose hover:underline px-2 whitespace-nowrap"
                        >
                            Reset filters
                        </button>
                    )}
                </div>
            </div>

            <AdminBulkActionBar
                count={selectedIds.size}
                noun={selectedIds.size === 1 ? 'order' : 'orders'}
                onClear={() => setSelectedIds(new Set())}
            >
                {eligibleBulkActions
                    .filter((action) => action.tone !== 'danger')
                    .map((action) => {
                        const showCount = action.eligibleIds.length < selectedOrders.length;
                        return (
                            <AdminBulkActionButton
                                key={action.status}
                                tone={action.tone}
                                disabled={bulkBusy}
                                onClick={() => void runBulkStatus(action.eligibleIds, action.status)}
                            >
                                {action.label}
                                {showCount ? ` (${action.eligibleIds.length})` : ''}
                            </AdminBulkActionButton>
                        );
                    })}
                <ExcelExportButton
                    data={exportData}
                    columns={orderExportColumns}
                    filename="Orders_Export"
                    sheetName="Orders"
                    buttonLabel="Export"
                    className={BULK_EXPORT_BUTTON_CLASS}
                />
                {eligibleBulkActions
                    .filter((action) => action.tone === 'danger')
                    .map((action) => {
                        const showCount = action.eligibleIds.length < selectedOrders.length;
                        return (
                            <AdminBulkActionButton
                                key={action.status}
                                tone="danger"
                                disabled={bulkBusy}
                                onClick={() => setBulkCancelIds(action.eligibleIds)}
                            >
                                {action.label}
                                {showCount ? ` (${action.eligibleIds.length})` : ''}
                            </AdminBulkActionButton>
                        );
                    })}
                {deletableSelectedIds.length > 0 && (
                    <AdminBulkActionButton
                        tone="danger"
                        disabled={bulkBusy}
                        onClick={() => setBulkDeleteIds(deletableSelectedIds)}
                    >
                        <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                        Delete{deletableSelectedIds.length < selectedOrders.length ? ` (${deletableSelectedIds.length})` : ''}
                    </AdminBulkActionButton>
                )}
            </AdminBulkActionBar>

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="md:hidden">
                    {paginatedOrders.length > 0 && (
                        <div className="flex items-center justify-between px-4 py-2.5 bg-admin-bg border-b border-hairline">
                            <div className="flex items-center gap-2.5">
                                <SharedTableCheckbox
                                    checked={selectedIds.size === paginatedOrders.length && paginatedOrders.length > 0}
                                    onClick={toggleSelectAll}
                                    label="Select all orders on page"
                                />
                                <span className="text-xs font-medium text-ink-muted">Select page</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-ink-muted tabular-nums">
                                    {filteredOrders.length} total
                                </span>
                                <ExcelExportButton
                                    data={exportData}
                                    columns={orderExportColumns}
                                    filename="Orders_Export"
                                    sheetName="Orders"
                                    iconOnly
                                    ariaLabel={selectedIds.size > 0 ? `Export ${selectedIds.size} selected orders` : 'Export orders'}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-45 transition-colors"
                                />
                            </div>
                        </div>
                    )}

                    <div className="divide-y divide-hairline">
                        {paginatedOrders.map((order) => {
                            const isSelected = selectedIds.has(order.id);
                            const p = order.profiles;
                            const customerName = p
                                ? [p.first_name, p.last_name].filter(Boolean).join(' ').trim() || p.email || 'Customer'
                                : 'Walk-in / Guest';
                            const isDelivery = (order.delivery_type ?? '').toLowerCase() === 'delivery';

                            return (
                                <div
                                    key={order.id}
                                    className={`p-4 transition-colors ${isSelected ? 'bg-blush/40' : ''}`}
                                >
                                    <div className="flex items-center justify-between gap-2 mb-3">
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={() => toggleSelect(order.id)}
                                                label={`Select order ${order.id.slice(0, 8)}`}
                                            />
                                            <Link
                                                href={`/admin/orders/${order.id}`}
                                                className="font-mono text-xs font-semibold text-ink hover:text-rose transition-colors"
                                            >
                                                #{order.id.slice(0, 8).toUpperCase()}
                                            </Link>
                                            <span className="text-[11px] text-ink-muted">
                                                {format(new Date(order.created_at), 'MMM d')}
                                            </span>
                                        </div>
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium border shrink-0 ${getOrderStatusBadgeClass(order.status)}`}>
                                            {getOrderStatusLabel(order.status)}
                                        </span>
                                    </div>

                                    <Link
                                        href={`/admin/orders/${order.id}`}
                                        className="flex items-center justify-between gap-3 group"
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <CustomerAvatar
                                                avatarUrl={p?.avatar_url}
                                                customerName={customerName}
                                                firstName={p?.first_name}
                                                lastName={p?.last_name}
                                                email={p?.email}
                                            />
                                            <div className="min-w-0">
                                                <p className="text-sm font-medium text-ink group-hover:text-rose transition-colors truncate">
                                                    {customerName}
                                                </p>
                                                <p className="text-xs text-ink-muted tabular-nums">
                                                    {order.item_count} item{order.item_count === 1 ? '' : 's'}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className="text-sm font-semibold text-ink tabular-nums">
                                                {formatCurrency(Number(order.total_amount))}
                                            </span>
                                            <ChevronRight className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                        </div>
                                    </Link>

                                    <div className="mt-3 pt-2.5 border-t border-hairline flex items-center justify-between gap-2">
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary min-w-0">
                                            <span className="inline-flex items-center gap-1 capitalize">
                                                {isDelivery ? (
                                                    <Truck className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                ) : (
                                                    <Store className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                )}
                                                {order.delivery_type || 'Pickup'}
                                            </span>
                                            {order.delivery_date ? (
                                                <span className="inline-flex items-center gap-1">
                                                    <Calendar className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                    {format(new Date(order.delivery_date), 'MMM d')}
                                                    {order.delivery_slot ? ` · ${order.delivery_slot}` : ''}
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 text-ink-muted">
                                                    <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                    Unscheduled
                                                </span>
                                            )}
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            <Link
                                                href={`/admin/orders/${order.id}`}
                                                aria-label={`View order ${order.id.slice(0, 8)}`}
                                                className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle rounded-[10px] transition-colors"
                                            >
                                                <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                            </Link>
                                            {canDeleteOrderRecord({
                                                status: order.status,
                                                stripe_payment_intent_id: order.has_stripe_intent ? 'linked' : null,
                                            }) && (
                                                <button
                                                    type="button"
                                                    aria-label={`Delete order ${order.id.slice(0, 8)}`}
                                                    onClick={() => setDeleteTarget(order)}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-[10px] transition-colors"
                                                >
                                                    <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {paginatedOrders.length === 0 && (
                            <div className="py-12 px-6 text-center text-ink-muted space-y-2.5">
                                <ShoppingBag className="w-8 h-8 text-border-strong mx-auto" strokeWidth={1.5} aria-hidden="true" />
                                <p className="text-sm font-medium text-ink-secondary">{emptySearchText}</p>
                                {(searchQuery.trim() || activeFilterCount > 0) && (
                                    <button
                                        type="button"
                                        onClick={resetAllFilters}
                                        className="text-xs font-medium text-rose hover:underline"
                                    >
                                        Clear search and filters
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-hairline bg-admin-bg">
                                <th className="py-3 px-5 w-12 text-center">
                                    <SharedTableCheckbox
                                        checked={selectedIds.size === paginatedOrders.length && paginatedOrders.length > 0}
                                        onClick={toggleSelectAll}
                                        label="Select all orders"
                                    />
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Order</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Customer</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Status</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Fulfillment</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Schedule</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">Total</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">Actions</th>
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
                                        className={`border-b border-hairline last:border-0 hover:bg-admin-bg/70 transition-colors cursor-pointer ${isSelected ? 'bg-blush/50' : ''}`}
                                    >
                                        <td className="py-4 px-5 text-center" onClick={(e) => { e.stopPropagation(); toggleSelect(order.id); }}>
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={(e) => { e.stopPropagation(); toggleSelect(order.id); }}
                                            />
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            <p className="font-mono text-xs font-semibold text-ink">
                                                #{order.id.slice(0, 8).toUpperCase()}
                                            </p>
                                            <p className="text-[11px] text-ink-muted mt-0.5">
                                                {format(new Date(order.created_at), 'MMM d, yyyy')}
                                            </p>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            <div className="flex items-center gap-3">
                                                <CustomerAvatar
                                                    avatarUrl={p?.avatar_url}
                                                    customerName={customerName}
                                                    firstName={p?.first_name}
                                                    lastName={p?.last_name}
                                                    email={p?.email}
                                                />
                                                <div>
                                                    <p className="text-sm font-medium text-ink">{customerName}</p>
                                                    <p className="text-xs text-ink-muted">
                                                        {order.item_count} item{order.item_count === 1 ? '' : 's'}
                                                    </p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderStatusBadgeClass(order.status)}`}>
                                                {getOrderStatusLabel(order.status)}
                                            </span>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-sm text-ink-secondary capitalize">
                                            {order.delivery_type || 'N/A'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            {order.delivery_date ? (
                                                <div>
                                                    <p className="text-sm font-medium text-ink">
                                                        {format(new Date(order.delivery_date), 'MMM d, yyyy')}
                                                    </p>
                                                    {order.delivery_slot && (
                                                        <p className="text-xs text-ink-muted">{order.delivery_slot}</p>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-ink-muted">Unscheduled</span>
                                            )}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-right font-semibold text-ink tabular-nums">
                                            {formatCurrency(Number(order.total_amount))}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/admin/orders/${order.id}`}
                                                    aria-label={`View order ${order.id.slice(0, 8)}`}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle rounded-[10px] transition-colors"
                                                >
                                                    <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                </Link>
                                                {canDeleteOrderRecord({
                                                    status: order.status,
                                                    stripe_payment_intent_id: order.has_stripe_intent ? 'linked' : null,
                                                }) && (
                                                    <button
                                                        type="button"
                                                        aria-label={`Delete order ${order.id.slice(0, 8)}`}
                                                        onClick={() => setDeleteTarget(order)}
                                                        className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-[10px] transition-colors"
                                                    >
                                                        <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {paginatedOrders.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="py-12 px-6 text-center text-ink-muted">
                                        <ShoppingBag className="w-8 h-8 text-border-strong mx-auto mb-2" strokeWidth={1.5} aria-hidden="true" />
                                        <p className="text-sm font-medium text-ink-secondary">{emptySearchText}</p>
                                        {(searchQuery.trim() || activeFilterCount > 0) && (
                                            <button
                                                type="button"
                                                onClick={resetAllFilters}
                                                className="mt-2 text-xs font-medium text-rose hover:underline"
                                            >
                                                Clear search and filters
                                            </button>
                                        )}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="border-t border-hairline p-4 flex flex-col items-center justify-center gap-3 text-sm text-ink-secondary bg-surface">
                    <span className="tabular-nums">
                        <strong className="text-ink">{filteredOrders.length}</strong> order(s) found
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
                title="Delete order"
                message={
                    deleteTarget
                        ? `Permanently delete cancelled offline order #${deleteTarget.id.slice(0, 8).toUpperCase()}?`
                        : ''
                }
                type="delete"
                confirmText="Delete order"
                onConfirm={handleDeleteConfirm}
            />

            <AlertModal
                isOpen={Boolean(bulkCancelIds && bulkCancelIds.length > 0)}
                onClose={() => setBulkCancelIds(null)}
                title="Cancel selected orders"
                message={
                    bulkCancelIds
                        ? `Cancel ${bulkCancelIds.length} eligible unpaid order${bulkCancelIds.length === 1 ? '' : 's'} and restore reserved stock? Unpaid Stripe intents will also be verified before cancelling.`
                        : ''
                }
                type="confirm"
                confirmText="Cancel orders"
                onConfirm={async () => {
                    if (bulkCancelIds) {
                        const ids = bulkCancelIds;
                        setBulkCancelIds(null);
                        await runBulkStatus(ids, 'cancelled');
                    }
                    return true;
                }}
            />
            <AlertModal
                isOpen={Boolean(bulkDeleteIds && bulkDeleteIds.length > 0)}
                onClose={() => setBulkDeleteIds(null)}
                title="Delete selected orders"
                message={
                    bulkDeleteIds
                        ? `Permanently delete ${bulkDeleteIds.length} cancelled offline order${bulkDeleteIds.length === 1 ? '' : 's'}? This cannot be undone.`
                        : ''
                }
                type="delete"
                confirmText="Delete orders"
                onConfirm={async () => {
                    if (bulkDeleteIds) {
                        const ids = bulkDeleteIds;
                        setBulkDeleteIds(null);
                        await runBulkDelete(ids);
                    }
                    return true;
                }}
            />
        </>
    );
}
