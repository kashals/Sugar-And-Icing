'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import {
    Eye,
    UserX,
    UserCheck,
    Phone,
    Calendar,
    ShoppingBag,
    ArrowUpDown,
    SlidersHorizontal,
    Users,
} from 'lucide-react';
import AlertModal from '@/app/components/AlertModal';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import { useToast } from '@/app/components/ui/ToastProvider';
import { formatCurrency, getInitials } from '@/lib/utils';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import { AdminMobileFilterMenu } from '../../_components/AdminMobileFilterMenu';
import {
    AdminBulkActionBar,
    AdminBulkToggleButton,
    BULK_EXPORT_BUTTON_CLASS,
} from '../../_components/AdminBulkActionBar';
import { bulkSetCustomersActiveState, setCustomerActiveState } from '../_actions';

type SortOption = 'newest' | 'total_spent' | 'order_count';

export interface CustomerRow {
    id: string;
    first_name: string | null;
    last_name: string | null;
    username: string | null;
    email: string | null;
    phone: string | null;
    avatar_url: string | null;
    created_at: string | null;
    deactivated_at: string | null;
}

interface CustomersInteractiveTableProps {
    customers: CustomerRow[];
    orderCounts: Record<string, number>;
    activeOrderCounts: Record<string, number>;
    totalSpent: Record<string, number>;
    lastOrderDates: Record<string, string>;
}

const AVATAR_COLORS = [
    'bg-blush text-rose',
    'bg-subtle text-ink',
    'bg-blush/70 text-ink',
    'bg-subtle text-ink-secondary',
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
    { label: 'Newest first', value: 'newest' },
    { label: 'Total spent: high to low', value: 'total_spent' },
    { label: 'Order count: high to low', value: 'order_count' },
];

const INACTIVE_THRESHOLD_DAYS = 90;

function isCustomerInactive(
    customer: CustomerRow,
    lastOrderDate: string | undefined,
    nowMs: number
): boolean {
    if (customer.deactivated_at) return false;
    const reference = lastOrderDate ?? customer.created_at;
    if (!reference) return false;
    const ageDays = (nowMs - new Date(reference).getTime()) / 86_400_000;
    return ageDays >= INACTIVE_THRESHOLD_DAYS;
}

function TableCustomerAvatar({
    avatarUrl,
    name,
    initials,
    colorClass,
}: {
    avatarUrl: string | null;
    name: string;
    initials: string;
    colorClass: string;
}) {
    const [imgError, setImgError] = useState(false);

    return (
        <div
            className={`w-10 h-10 rounded-full flex items-center justify-center font-semibold text-xs shrink-0 overflow-hidden relative border border-hairline ${
                avatarUrl && !imgError ? 'bg-subtle' : colorClass
            }`}
        >
            {avatarUrl && !imgError ? (
                <Image
                    src={avatarUrl}
                    alt={name}
                    fill
                    sizes="40px"
                    className="object-cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                initials
            )}
        </div>
    );
}

export function CustomersInteractiveTable({
    customers,
    orderCounts,
    activeOrderCounts,
    totalSpent,
    lastOrderDates,
}: CustomersInteractiveTableProps) {
    const router = useRouter();
    const toast = useToast();
    const [nowMs] = useState(() => Date.now());
    const [deactivatedOverrides, setDeactivatedOverrides] = useState<Record<string, string | null>>({});
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [sortBy, setSortBy] = useState<SortOption>('newest');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [statusTarget, setStatusTarget] = useState<{
        customer: CustomerRow;
        name: string;
        nextActive: boolean;
    } | null>(null);
    const [bulkActionModal, setBulkActionModal] = useState<{
        ids: string[];
        nextActive: boolean;
    } | null>(null);
    const [bulkBusy, setBulkBusy] = useState(false);

    const effectiveCustomers = useMemo(
        () =>
            customers.map((c) => ({
                ...c,
                deactivated_at: c.id in deactivatedOverrides ? deactivatedOverrides[c.id] : c.deactivated_at,
            })),
        [customers, deactivatedOverrides]
    );

    const commitActiveChange = async (
        customerId: string,
        customerName: string,
        nextActive: boolean,
        allowUndo: boolean
    ): Promise<boolean> => {
        const result = await setCustomerActiveState(customerId, nextActive);
        if (result.error) {
            toast.error(result.error);
            return true;
        }

        setDeactivatedOverrides((prev) => ({
            ...prev,
            [customerId]: result.deactivatedAt ?? null,
        }));
        router.refresh();

        const msg = nextActive
            ? `Reactivated ${customerName}.`
            : `Deactivated ${customerName}.`;

        toast.success(msg, {
            action: allowUndo
                ? {
                      label: 'Undo',
                      onClick: async () => {
                          await commitActiveChange(customerId, customerName, !nextActive, false);
                      },
                  }
                : undefined,
        });
        return true;
    };

    const handleConfirmStatusChange = async (): Promise<boolean> => {
        if (!statusTarget) return true;
        const { customer, name, nextActive } = statusTarget;
        setStatusTarget(null);
        return commitActiveChange(customer.id, name, nextActive, true);
    };

    const filteredCustomers = useMemo(() => {
        const searchLower = searchQuery.trim().toLowerCase();
        const statusSet = new Set(statusFilters);

        const filtered = effectiveCustomers.filter((customer) => {
            const firstName = customer.first_name ?? '';
            const lastName = customer.last_name ?? '';
            const email = customer.email ?? '';
            const username = customer.username ?? '';
            const phone = customer.phone ?? '';
            const fullName = `${firstName} ${lastName}`;

            const matchesSearch =
                !searchLower ||
                fullName.toLowerCase().includes(searchLower) ||
                email.toLowerCase().includes(searchLower) ||
                username.toLowerCase().includes(searchLower) ||
                phone.toLowerCase().includes(searchLower);

            if (!matchesSearch) return false;

            if (statusSet.size === 0) return true;
            const deactivated = Boolean(customer.deactivated_at);
            const inactive = isCustomerInactive(customer, lastOrderDates[customer.id], nowMs);

            if (statusSet.has('deactivated') && deactivated) return true;
            if (statusSet.has('active') && !deactivated) return true;
            if (statusSet.has('inactive') && inactive) return true;
            return false;
        });

        return filtered.sort((a, b) => {
            if (sortBy === 'total_spent') {
                return (totalSpent[b.id] ?? 0) - (totalSpent[a.id] ?? 0);
            }
            if (sortBy === 'order_count') {
                return (orderCounts[b.id] ?? 0) - (orderCounts[a.id] ?? 0);
            }
            return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
        });
    }, [effectiveCustomers, searchQuery, statusFilters, sortBy, orderCounts, totalSpent, lastOrderDates, nowMs]);

    const filteredIds = useMemo(() => filteredCustomers.map((c) => c.id), [filteredCustomers]);
    const allSelected =
        filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));

    const toggleSelectAll = () => {
        if (allSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(filteredIds));
        }
    };

    const toggleSelectOne = (id: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const selectedCustomers = useMemo(
        () => effectiveCustomers.filter((c) => selectedIds.has(c.id)),
        [effectiveCustomers, selectedIds]
    );

    const deactivatableIds = useMemo(
        () =>
            selectedCustomers
                .filter((c) => !c.deactivated_at && (activeOrderCounts[c.id] ?? 0) === 0)
                .map((c) => c.id),
        [selectedCustomers, activeOrderCounts]
    );

    const reactivatableIds = useMemo(
        () => selectedCustomers.filter((c) => Boolean(c.deactivated_at)).map((c) => c.id),
        [selectedCustomers]
    );

    const runBulkCustomerStatus = async (ids: string[], nextActive: boolean, allowUndo: boolean) => {
        if (ids.length === 0) return;
        setBulkBusy(true);
        const res = await bulkSetCustomersActiveState(ids, nextActive);
        if (res.error) {
            toast.error(res.error);
        } else {
            const changedIds = res.updatedIds ?? [];
            const skippedCount = res.skipped ?? 0;
            if (changedIds.length > 0) {
                setDeactivatedOverrides((prev) => {
                    const next = { ...prev };
                    changedIds.forEach((id) => {
                        next[id] = nextActive ? null : (res.deactivatedAt ?? new Date().toISOString());
                    });
                    return next;
                });
                const verb = nextActive ? 'Reactivated' : 'Deactivated';
                toast.success(
                    skippedCount > 0
                        ? `${verb} ${changedIds.length} account${changedIds.length === 1 ? '' : 's'}. Skipped ${skippedCount} with active orders.`
                        : `${verb} ${changedIds.length} account${changedIds.length === 1 ? '' : 's'}.`,
                    {
                        action: allowUndo
                            ? {
                                  label: 'Undo',
                                  onClick: async () => {
                                      await runBulkCustomerStatus(changedIds, !nextActive, false);
                                  },
                              }
                            : undefined,
                    }
                );
            } else {
                toast.info('No selected accounts were eligible for that change.');
            }
            setSelectedIds(new Set());
            router.refresh();
        }
        setBulkBusy(false);
    };

    const exportSource = useMemo(() => {
        if (selectedIds.size === 0) return filteredCustomers;
        return filteredCustomers.filter((c) => selectedIds.has(c.id));
    }, [filteredCustomers, selectedIds]);

    const exportData = useMemo(() => {
        return exportSource.map((customer) => {
            const fullName = `${customer.first_name ?? ''} ${customer.last_name ?? ''}`.trim();
            return {
                ID: customer.id,
                Username: customer.username ?? 'Not Set',
                Name: fullName || customer.email || 'Unknown',
                Email: customer.email ?? '',
                Phone: customer.phone ?? '--',
                Status: customer.deactivated_at ? 'Deactivated' : 'Active',
                Joined_Date: customer.created_at ?? null,
                Total_Orders: orderCounts[customer.id] ?? 0,
                Total_Spent: totalSpent[customer.id] ?? 0,
            };
        });
    }, [exportSource, orderCounts, totalSpent]);

    const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedCustomers = useMemo(() => {
        return filteredCustomers.slice(
            (safePage - 1) * itemsPerPage,
            safePage * itemsPerPage
        );
    }, [filteredCustomers, safePage]);

    const activeSortLabel = SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Newest first';
    const activeFilterCount = statusFilters.length + (sortBy !== 'newest' ? 1 : 0);

    const resetAllFilters = () => {
        setSearchQuery('');
        setStatusFilters([]);
        setSortBy('newest');
        setCurrentPage(1);
    };

    const customerExportColumns = [
        { header: 'Customer ID', key: 'ID', width: 36, type: 'text' as const },
        { header: 'Username', key: 'Username', width: 20, type: 'text' as const },
        { header: 'Name', key: 'Name', width: 30, type: 'text' as const },
        { header: 'Email', key: 'Email', width: 30, type: 'text' as const },
        { header: 'Phone', key: 'Phone', width: 20, type: 'text' as const },
        { header: 'Status', key: 'Status', width: 14, type: 'text' as const },
        { header: 'Joined Date', key: 'Joined_Date', width: 18, type: 'date' as const },
        { header: 'Total Orders', key: 'Total_Orders', width: 15, type: 'number' as const },
        { header: 'Total Spent (RM)', key: 'Total_Spent', width: 18, type: 'currency' as const },
    ];

    const emptySearchText = searchQuery.trim()
        ? `No results for "${searchQuery.trim()}".`
        : 'No customers match your filters.';

    const requestStatusToggle = (customer: CustomerRow, customerName: string) => {
        const isDeactivated = Boolean(customer.deactivated_at);
        const pendingOrders = activeOrderCounts[customer.id] ?? 0;

        if (!isDeactivated && pendingOrders > 0) {
            toast.error(
                `${customerName} has ${pendingOrders} active order${pendingOrders === 1 ? '' : 's'} and cannot be deactivated yet.`
            );
            return;
        }

        setStatusTarget({
            customer,
            name: customerName,
            nextActive: isDeactivated,
        });
    };

    return (
        <>
            <div className="md:hidden flex items-center gap-2">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(value) => {
                        setSearchQuery(value);
                        setCurrentPage(1);
                    }}
                    placeholder="Search customers…"
                    className="flex-1 min-w-0"
                />
                <AdminMobileFilterMenu
                    activeCount={activeFilterCount}
                    ariaLabel="Filter and sort customers"
                    onReset={() => {
                        setStatusFilters([]);
                        setSortBy('newest');
                        setCurrentPage(1);
                    }}
                    groups={[
                        {
                            id: 'status',
                            label: 'Account status',
                            multi: true,
                            values: statusFilters,
                            allLabel: 'All',
                            options: [
                                { label: 'Active', value: 'active' },
                                { label: 'Deactivated', value: 'deactivated' },
                                { label: 'Inactive 90d+', value: 'inactive' },
                            ],
                            onMultiChange: (vals) => {
                                setStatusFilters(vals);
                                setCurrentPage(1);
                            },
                        },
                        {
                            id: 'sort',
                            label: 'Sort by',
                            value: sortBy,
                            options: [
                                { label: 'Newest', value: 'newest' },
                                { label: 'Highest spent', value: 'total_spent' },
                                { label: 'Most orders', value: 'order_count' },
                            ],
                            onChange: (val) => {
                                setSortBy(val as SortOption);
                                setCurrentPage(1);
                            },
                        },
                    ]}
                />
            </div>

            <div className="hidden md:flex rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 justify-between items-center gap-2.5">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(value) => {
                        setSearchQuery(value);
                        setCurrentPage(1);
                    }}
                    placeholder="Search by name, username, phone, or email…"
                    className="w-full"
                />

                <div className="flex items-center gap-2 shrink-0">
                    <SharedFilterDropdown
                        multi
                        allLabel="All accounts"
                        triggerLabel="Status"
                        options={[
                            { label: 'Active', value: 'active' },
                            { label: 'Deactivated', value: 'deactivated' },
                            { label: 'Inactive 90d+', value: 'inactive' },
                        ]}
                        selectedValues={statusFilters}
                        onMultiChange={(vals) => {
                            setStatusFilters(vals);
                            setCurrentPage(1);
                        }}
                        align="start"
                        triggerIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        options={SORT_OPTIONS}
                        activeValue={sortBy}
                        onFilterChange={(val) => {
                            setSortBy(val as SortOption);
                            setCurrentPage(1);
                        }}
                        triggerLabel={activeSortLabel}
                        align="start"
                        triggerIcon={<ArrowUpDown className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />

                    <ExcelExportButton
                        data={exportData}
                        columns={customerExportColumns}
                        filename="Customers_Export"
                        sheetName="Customers"
                        buttonLabel={selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export'}
                    />
                </div>
            </div>

            <AdminBulkActionBar
                count={selectedIds.size}
                noun={selectedIds.size === 1 ? 'customer' : 'customers'}
                onClear={() => setSelectedIds(new Set())}
            >
                {(deactivatableIds.length > 0 || reactivatableIds.length > 0) && (
                    deactivatableIds.length > 0 ? (
                        <AdminBulkToggleButton
                            checked
                            label={
                                deactivatableIds.length < selectedCustomers.length
                                    ? `Active (${deactivatableIds.length})`
                                    : 'Active'
                            }
                            ariaLabel="Deactivate selected customer accounts"
                            disabled={bulkBusy}
                            onToggle={() =>
                                setBulkActionModal({ ids: deactivatableIds, nextActive: false })
                            }
                        />
                    ) : (
                        <AdminBulkToggleButton
                            checked={false}
                            label={
                                reactivatableIds.length < selectedCustomers.length
                                    ? `Deactivated (${reactivatableIds.length})`
                                    : 'Deactivated'
                            }
                            ariaLabel="Reactivate selected customer accounts"
                            disabled={bulkBusy}
                            onToggle={() =>
                                void runBulkCustomerStatus(reactivatableIds, true, true)
                            }
                        />
                    )
                )}
                <ExcelExportButton
                    data={exportData}
                    columns={customerExportColumns}
                    filename="Customers_Export"
                    sheetName="Customers"
                    buttonLabel="Export"
                    className={BULK_EXPORT_BUTTON_CLASS}
                />
            </AdminBulkActionBar>

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="md:hidden">
                    {paginatedCustomers.length > 0 && (
                        <div className="flex items-center justify-between px-4 py-2.5 bg-admin-bg border-b border-hairline">
                            <div className="flex items-center gap-2.5">
                                <SharedTableCheckbox
                                    checked={allSelected}
                                    onClick={toggleSelectAll}
                                    label="Select all customers"
                                />
                                <span className="text-xs font-medium text-ink-muted">Select all</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-ink-muted tabular-nums">
                                    {filteredCustomers.length} total
                                </span>
                                <ExcelExportButton
                                    data={exportData}
                                    columns={customerExportColumns}
                                    filename="Customers_Export"
                                    sheetName="Customers"
                                    iconOnly
                                    ariaLabel={selectedIds.size > 0 ? `Export ${selectedIds.size} selected customers` : 'Export customers'}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-45 transition-colors"
                                />
                            </div>
                        </div>
                    )}

                    <div className="divide-y divide-hairline">
                        {paginatedCustomers.map((customer, index) => {
                            const firstName = customer.first_name ?? '';
                            const lastName = customer.last_name ?? '';
                            const email = customer.email ?? '';
                            const username = customer.username ?? '';
                            const customerName =
                                `${firstName} ${lastName}`.trim() || email || 'Unknown Customer';
                            const initials = getInitials(firstName, lastName, email);
                            const colorClass = AVATAR_COLORS[index % AVATAR_COLORS.length];
                            const isSelected = selectedIds.has(customer.id);
                            const realOrdersCount = orderCounts[customer.id] ?? 0;
                            const activeCount = activeOrderCounts[customer.id] ?? 0;
                            const spent = totalSpent[customer.id] ?? 0;
                            const isDeactivated = Boolean(customer.deactivated_at);
                            const inactive = isCustomerInactive(customer, lastOrderDates[customer.id], nowMs);

                            return (
                                <div
                                    key={customer.id}
                                    className={`p-4 transition-colors ${isSelected ? 'bg-blush/40' : ''} ${isDeactivated ? 'opacity-75' : ''}`}
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="pt-1">
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={() => toggleSelectOne(customer.id)}
                                                label={`Select ${customerName}`}
                                            />
                                        </div>

                                        <Link
                                            href={`/admin/customers/${customer.id}`}
                                            className="flex items-start gap-3 min-w-0 flex-1 group"
                                        >
                                            <TableCustomerAvatar
                                                avatarUrl={customer.avatar_url}
                                                name={customerName}
                                                initials={initials}
                                                colorClass={colorClass}
                                            />
                                            <div className="min-w-0 flex-1">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <p className="text-sm font-semibold text-ink group-hover:text-rose transition-colors truncate">
                                                        {customerName}
                                                    </p>
                                                    {username && (
                                                        <span className="text-[11px] font-medium px-1.5 py-0.5 bg-blush text-rose rounded border border-blush-border shrink-0">
                                                            @{username}
                                                        </span>
                                                    )}
                                                    {isDeactivated && (
                                                        <span className="text-[10px] font-medium px-1.5 py-0.5 bg-[#FDF1F0] text-[#9A2C20] rounded border border-[#F0CBC6] shrink-0">
                                                            Deactivated
                                                        </span>
                                                    )}
                                                    {!isDeactivated && inactive && (
                                                        <span className="text-[10px] font-medium px-1.5 py-0.5 bg-[#FEF6E7] text-[#8F5109] rounded border border-[#F4D9A6] shrink-0">
                                                            Inactive 90d+
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-ink-muted truncate mt-0.5">
                                                    {email || 'No email'}
                                                </p>
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-ink-secondary">
                                                    {customer.phone && (
                                                        <span className="inline-flex items-center gap-1 tabular-nums">
                                                            <Phone className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                                                            {customer.phone}
                                                        </span>
                                                    )}
                                                    <span className="inline-flex items-center gap-1">
                                                        <Calendar className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                                                        {customer.created_at
                                                            ? format(new Date(customer.created_at), 'MMM d, yyyy')
                                                            : '--'}
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                    </div>

                                    <div className="mt-3 pt-2.5 border-t border-hairline flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-3 text-xs tabular-nums">
                                            <span className="inline-flex items-center gap-1 text-ink-secondary font-medium">
                                                <ShoppingBag className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                                                {realOrdersCount} order{realOrdersCount === 1 ? '' : 's'}
                                            </span>
                                            <span className="font-semibold text-ink">
                                                {spent > 0 ? formatCurrency(spent) : 'RM 0.00'}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1">
                                            <Link
                                                href={`/admin/customers/${customer.id}`}
                                                aria-label={`View ${customerName}`}
                                                className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle rounded-[10px] transition-colors"
                                            >
                                                <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                            </Link>
                                            <button
                                                type="button"
                                                aria-label={
                                                    isDeactivated
                                                        ? `Reactivate ${customerName}`
                                                        : `Deactivate ${customerName}`
                                                }
                                                title={
                                                    isDeactivated
                                                        ? 'Reactivate account'
                                                        : activeCount > 0
                                                          ? `Cannot deactivate (${activeCount} active order${activeCount === 1 ? '' : 's'})`
                                                          : 'Deactivate account'
                                                }
                                                onClick={() => requestStatusToggle(customer, customerName)}
                                                className={`w-9 h-9 inline-flex items-center justify-center rounded-[10px] transition-colors ${
                                                    isDeactivated
                                                        ? 'text-[#15633B] hover:bg-[#EDF7F1]'
                                                        : activeCount > 0
                                                          ? 'text-border-strong cursor-not-allowed'
                                                          : 'text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0]'
                                                }`}
                                            >
                                                {isDeactivated ? (
                                                    <UserCheck className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                ) : (
                                                    <UserX className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                )}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {filteredCustomers.length === 0 && (
                            <div className="px-6 py-12 text-center text-ink-muted space-y-2.5">
                                <Users className="w-8 h-8 text-border-strong mx-auto" strokeWidth={1.5} aria-hidden="true" />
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
                                    <SharedTableCheckbox checked={allSelected} onClick={toggleSelectAll} label="Select all customers" />
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Customer</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Status</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Phone</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Joined</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-center">Orders</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">Total spent</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedCustomers.map((customer, index) => {
                                const firstName = customer.first_name ?? '';
                                const lastName = customer.last_name ?? '';
                                const email = customer.email ?? '';
                                const username = customer.username ?? '';
                                const customerName =
                                    `${firstName} ${lastName}`.trim() || email || 'Unknown Customer';
                                const initials = getInitials(firstName, lastName, email);
                                const colorClass = AVATAR_COLORS[index % AVATAR_COLORS.length];
                                const isSelected = selectedIds.has(customer.id);
                                const realOrdersCount = orderCounts[customer.id] ?? 0;
                                const activeCount = activeOrderCounts[customer.id] ?? 0;
                                const spent = totalSpent[customer.id] ?? 0;
                                const isDeactivated = Boolean(customer.deactivated_at);
                                const inactive = isCustomerInactive(customer, lastOrderDates[customer.id], nowMs);

                                return (
                                    <tr
                                        key={customer.id}
                                        className={`border-b border-hairline last:border-0 hover:bg-admin-bg/70 transition-colors group ${
                                            isSelected ? 'bg-blush/45' : ''
                                        } ${isDeactivated ? 'opacity-75' : ''}`}
                                    >
                                        <td className="py-4 px-5 text-center">
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={() => toggleSelectOne(customer.id)}
                                            />
                                        </td>
                                        <td className="py-4 px-5">
                                            <Link
                                                href={`/admin/customers/${customer.id}`}
                                                className="flex items-center gap-3.5"
                                            >
                                                <TableCustomerAvatar
                                                    avatarUrl={customer.avatar_url}
                                                    name={customerName}
                                                    initials={initials}
                                                    colorClass={colorClass}
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <p
                                                            className="font-semibold text-sm text-ink group-hover:text-rose transition-colors truncate"
                                                            title={customerName}
                                                        >
                                                            {customerName}
                                                        </p>
                                                        {username && (
                                                            <span
                                                                className="text-[11px] font-medium px-2 py-0.5 bg-blush text-rose rounded-md lowercase border border-blush-border whitespace-nowrap shrink-0"
                                                                title={`@${username}`}
                                                            >
                                                                @{username}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-ink-muted truncate" title={email}>
                                                        {email || 'No email'}
                                                    </p>
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            {isDeactivated ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FDF1F0] text-[#9A2C20] border border-[#F0CBC6]">
                                                    Deactivated
                                                </span>
                                            ) : inactive ? (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#FEF6E7] text-[#8F5109] border border-[#F4D9A6]">
                                                    Inactive 90d+
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-[#EDF7F1] text-[#15633B] border border-[#C5E5D2]">
                                                    Active
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-sm font-medium text-ink tabular-nums">
                                            {customer.phone || '--'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-sm font-medium text-ink-secondary tabular-nums">
                                            {customer.created_at
                                                ? format(new Date(customer.created_at), 'MMM d, yyyy')
                                                : '--'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-center tabular-nums">
                                            <span className="inline-block px-2.5 py-0.5 bg-subtle rounded-md text-xs font-semibold text-ink">
                                                {realOrdersCount}
                                            </span>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-right text-sm font-semibold text-ink tabular-nums">
                                            {spent > 0 ? formatCurrency(spent) : '-'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/admin/customers/${customer.id}`}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink transition-colors hover:bg-subtle rounded-[10px]"
                                                    title="View customer"
                                                    aria-label={`View ${customerName}`}
                                                >
                                                    <Eye className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => requestStatusToggle(customer, customerName)}
                                                    className={`w-9 h-9 inline-flex items-center justify-center transition-colors rounded-[10px] ${
                                                        isDeactivated
                                                            ? 'text-[#15633B] hover:bg-[#EDF7F1]'
                                                            : activeCount > 0
                                                              ? 'text-border-strong cursor-not-allowed'
                                                              : 'text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0]'
                                                    }`}
                                                    title={
                                                        isDeactivated
                                                            ? 'Reactivate customer'
                                                            : activeCount > 0
                                                              ? `Cannot deactivate (${activeCount} active order${activeCount === 1 ? '' : 's'})`
                                                              : 'Deactivate customer'
                                                    }
                                                    aria-label={
                                                        isDeactivated
                                                            ? `Reactivate ${customerName}`
                                                            : `Deactivate ${customerName}`
                                                    }
                                                >
                                                    {isDeactivated ? (
                                                        <UserCheck className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                    ) : (
                                                        <UserX className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                    )}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredCustomers.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-ink-muted text-sm">
                                        <Users className="w-8 h-8 text-border-strong mx-auto mb-2" strokeWidth={1.5} aria-hidden="true" />
                                        <p className="font-medium text-ink-secondary">{emptySearchText}</p>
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
                        <strong className="text-ink">{filteredCustomers.length}</strong> customer(s) found
                    </span>
                    <SharedPagination
                        currentPage={safePage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            </div>

            <AlertModal
                isOpen={Boolean(statusTarget)}
                onClose={() => setStatusTarget(null)}
                title={statusTarget?.nextActive ? 'Reactivate customer' : 'Deactivate customer'}
                message={
                    statusTarget?.nextActive
                        ? `Restore sign-in access for ${statusTarget.name}? Their profile, addresses, and order history remain intact.`
                        : `Suspend sign-in access for ${statusTarget?.name ?? 'this customer'}? Their order history and profile remain preserved, and you can reactivate the account anytime.`
                }
                type={statusTarget?.nextActive ? 'confirm' : 'delete'}
                confirmText={statusTarget?.nextActive ? 'Reactivate' : 'Deactivate'}
                onConfirm={handleConfirmStatusChange}
            />
            <AlertModal
                isOpen={Boolean(bulkActionModal && bulkActionModal.ids.length > 0)}
                onClose={() => setBulkActionModal(null)}
                title="Deactivate selected customers"
                message={
                    bulkActionModal
                        ? `Suspend sign-in access for ${bulkActionModal.ids.length} eligible customer${bulkActionModal.ids.length === 1 ? '' : 's'} with no active orders? Order histories remain preserved and accounts can be reactivated anytime.`
                        : ''
                }
                type="delete"
                confirmText="Deactivate"
                onConfirm={async () => {
                    if (bulkActionModal) {
                        const { ids, nextActive } = bulkActionModal;
                        setBulkActionModal(null);
                        await runBulkCustomerStatus(ids, nextActive, true);
                    }
                    return true;
                }}
            />
        </>
    );
}
