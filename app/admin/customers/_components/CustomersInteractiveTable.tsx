'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { Eye, Trash2 } from 'lucide-react';
import AlertModal from '@/app/components/AlertModal';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import { getInitials } from '@/lib/utils';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import { deleteCustomer } from '../_actions';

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
}

interface CustomersInteractiveTableProps {
    customers: CustomerRow[];
    orderCounts: Record<string, number>;
    totalSpent: Record<string, number>;
}

const AVATAR_COLORS = [
    'bg-blush text-rose',
    'bg-subtle text-ink',
    'bg-blush/70 text-ink',
    'bg-subtle text-ink-secondary',
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
    { label: 'Newest First', value: 'newest' },
    { label: 'Total Spent: High to Low', value: 'total_spent' },
    { label: 'Order Count: High to Low', value: 'order_count' },
];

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
    totalSpent,
}: CustomersInteractiveTableProps) {
    const router = useRouter();
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<SortOption>('newest');
    const [currentPage, setCurrentPage] = useState(1);
    const itemsPerPage = 10;
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [deleteCustomerId, setDeleteCustomerId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

    const handleDeleteConfirm = async () => {
        if (!deleteCustomerId) return false;
        setFeedback(null);
        const result = await deleteCustomer(deleteCustomerId);
        if (result.error) {
            setFeedback({ type: 'error', message: result.error });
            return true;
        }
        setSelectedIds((prev) => {
            const next = new Set(prev);
            next.delete(deleteCustomerId);
            return next;
        });
        setFeedback({ type: 'success', message: 'Customer account deleted.' });
        router.refresh();
        return true;
    };

    const filteredCustomers = useMemo(() => {
        const searchLower = searchQuery.trim().toLowerCase();

        const filtered = customers.filter((customer) => {
            const firstName = customer.first_name ?? '';
            const lastName = customer.last_name ?? '';
            const email = customer.email ?? '';
            const username = customer.username ?? '';
            const phone = customer.phone ?? '';
            const fullName = `${firstName} ${lastName}`;

            return (
                fullName.toLowerCase().includes(searchLower) ||
                email.toLowerCase().includes(searchLower) ||
                username.toLowerCase().includes(searchLower) ||
                phone.toLowerCase().includes(searchLower)
            );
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
    }, [customers, searchQuery, sortBy, orderCounts, totalSpent]);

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
                Joined_Date: customer.created_at ?? null,
                Total_Orders: orderCounts[customer.id] ?? 0,
                Total_Spent: totalSpent[customer.id] ?? 0,
            };
        });
    }, [exportSource, orderCounts, totalSpent]);

    const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / itemsPerPage));
    const paginatedCustomers = useMemo(() => {
        return filteredCustomers.slice(
            (currentPage - 1) * itemsPerPage,
            currentPage * itemsPerPage
        );
    }, [filteredCustomers, currentPage]);

    const activeSortLabel = SORT_OPTIONS.find((opt) => opt.value === sortBy)?.label ?? 'Newest First';

    return (
        <>
            {feedback && (
                <div
                    role={feedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl border px-4 py-3 text-sm font-medium flex items-center justify-between gap-4 ${
                        feedback.type === 'error'
                            ? 'bg-red-50 border-red-200 text-red-800'
                            : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                >
                    <span>{feedback.message}</span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(value) => {
                        setSearchQuery(value);
                        setCurrentPage(1);
                    }}
                    placeholder="Search by name, username, phone, or email..."
                    className="w-full"
                />

                <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
                    <SharedFilterDropdown
                        options={SORT_OPTIONS}
                        activeValue={sortBy}
                        onFilterChange={(val) => {
                            setSortBy(val as SortOption);
                            setCurrentPage(1);
                        }}
                        triggerLabel={activeSortLabel}
                        triggerIcon={null}
                    />

                    <ExcelExportButton
                        data={exportData}
                        columns={[
                            { header: 'Customer ID', key: 'ID', width: 36, type: 'text' },
                            { header: 'Username', key: 'Username', width: 20, type: 'text' },
                            { header: 'Name', key: 'Name', width: 30, type: 'text' },
                            { header: 'Email', key: 'Email', width: 30, type: 'text' },
                            { header: 'Phone', key: 'Phone', width: 20, type: 'text' },
                            { header: 'Joined Date', key: 'Joined_Date', width: 18, type: 'date' },
                            { header: 'Total Orders', key: 'Total_Orders', width: 15, type: 'number' },
                            { header: 'Total Spent (RM)', key: 'Total_Spent', width: 18, type: 'currency' },
                        ]}
                        filename="Customers_Export"
                        sheetName="Customers"
                        buttonLabel={selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export'}
                    />
                </div>
            </div>

            {selectedIds.size > 0 && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-blush border border-blush-border px-4 py-2.5 text-sm">
                    <span className="font-medium text-ink tabular-nums">
                        {selectedIds.size} customer(s) selected for export
                    </span>
                    <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="text-xs font-medium text-rose hover:underline"
                    >
                        Clear selection
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-hairline bg-admin-bg">
                                <th className="py-3 px-5 w-12 text-center">
                                    <SharedTableCheckbox checked={allSelected} onClick={toggleSelectAll} label="Select all customers" />
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">
                                    Customer
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">
                                    Phone
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">
                                    Joined
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-center">
                                    Orders
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">
                                    Total spent
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">
                                    Actions
                                </th>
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
                                const spent = totalSpent[customer.id] ?? 0;

                                return (
                                    <tr
                                        key={customer.id}
                                        className={`border-b border-hairline last:border-0 hover:bg-admin-bg/70 transition-colors group ${
                                            isSelected ? 'bg-blush/45' : ''
                                        }`}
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
                                        <td className="py-4 px-5 whitespace-nowrap text-sm font-medium text-ink tabular-nums">
                                            {customer.phone || '--'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-sm font-medium text-ink-secondary tabular-nums">
                                            {customer.created_at
                                                ? format(new Date(customer.created_at), 'MMM do, yyyy')
                                                : '--'}
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-center tabular-nums">
                                            <span className="inline-block px-2.5 py-0.5 bg-subtle rounded-md text-xs font-semibold text-ink">
                                                {realOrdersCount}
                                            </span>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap text-right text-sm font-semibold text-ink tabular-nums">
                                            {spent > 0 ? `RM ${spent.toFixed(2)}` : '-'}
                                        </td>
                                        <td className="py-5 px-6 whitespace-nowrap text-right">
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/admin/customers/${customer.id}`}
                                                    className="p-2 text-neutral-500 hover:text-sai-charcoal transition-colors hover:bg-neutral-100 rounded-lg"
                                                    title="View Customer"
                                                    aria-label="View Customer"
                                                >
                                                    <Eye className="h-4 w-4" aria-hidden="true" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    onClick={() => setDeleteCustomerId(customer.id)}
                                                    className="p-2 text-neutral-500 hover:text-red-600 transition-colors hover:bg-red-50 rounded-lg"
                                                    title="Delete Customer"
                                                    aria-label="Delete Customer"
                                                >
                                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredCustomers.length === 0 && (
                                <tr>
                                    <td colSpan={7} className="px-6 py-12 text-center text-neutral-500 text-sm">
                                        No customers found.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile List View */}
                <div className="block lg:hidden">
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
                        const spent = totalSpent[customer.id] ?? 0;

                        return (
                            <div
                                key={customer.id}
                                className={`p-4 border-b border-hairline last:border-0 flex flex-col gap-3 hover:bg-admin-bg/70 transition-colors cursor-pointer ${
                                    isSelected ? 'bg-blush/45' : 'bg-surface'
                                }`}
                                onClick={() => router.push(`/admin/customers/${customer.id}`)}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3 w-full">
                                        <div onClick={(e) => { e.stopPropagation(); toggleSelectOne(customer.id); }}>
                                            <SharedTableCheckbox checked={isSelected} onClick={() => {}} />
                                        </div>
                                        <TableCustomerAvatar
                                            avatarUrl={customer.avatar_url}
                                            name={customerName}
                                            initials={initials}
                                            colorClass={colorClass}
                                        />
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-0.5">
                                                <p
                                                    className="font-semibold text-sm text-ink truncate"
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
                                                {customer.phone || email || 'No contact'}
                                            </p>
                                            <div className="mt-1 flex items-center gap-2 text-[11px] font-medium text-ink-secondary">
                                                <span className="px-1.5 py-0.5 bg-subtle rounded">{realOrdersCount} order(s)</span>
                                                <span>•</span>
                                                <span>{spent > 0 ? `RM ${spent.toFixed(2)}` : '-'} spent</span>
                                            </div>
                                        </div>
                                    </div>
                                    <div className="shrink-0 flex items-center">
                                        <button
                                            type="button"
                                            onClick={(e) => { e.stopPropagation(); setDeleteCustomerId(customer.id); }}
                                            className="p-1.5 text-neutral-400 hover:text-red-600 transition-colors rounded"
                                            title="Delete Customer"
                                            aria-label="Delete Customer"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {filteredCustomers.length === 0 && (
                        <div className="px-6 py-12 text-center text-neutral-500 text-sm">
                            No customers found.
                        </div>
                    )}
                </div>

                <div className="border-t border-hairline p-4 flex flex-col items-center justify-center gap-3 text-sm text-ink-secondary bg-surface">
                    <span>
                        <strong className="text-ink">{filteredCustomers.length}</strong> customer(s) found
                    </span>
                    <SharedPagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </div>
            </div>

            <AlertModal
                isOpen={Boolean(deleteCustomerId)}
                onClose={() => setDeleteCustomerId(null)}
                title="Delete Customer"
                message="Deleting this customer removes their profile, saved addresses, and sign-in account while anonymizing completed orders. Customers with active orders cannot be deleted."
                type="delete"
                confirmText="Delete"
                onConfirm={handleDeleteConfirm}
            />
        </>
    );
}
