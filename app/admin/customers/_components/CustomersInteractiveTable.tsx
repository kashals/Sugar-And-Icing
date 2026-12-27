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
    'bg-pink-100 text-pink-700',
    'bg-purple-100 text-purple-700',
    'bg-teal-100 text-teal-700',
    'bg-amber-100 text-amber-800',
    'bg-indigo-100 text-indigo-700',
];

const SORT_OPTIONS: { label: string; value: SortOption }[] = [
    { label: 'Newest First', value: 'newest' },
    { label: 'Total Spent: High to Low', value: 'total_spent' },
    { label: 'Order Count: High to Low', value: 'order_count' },
];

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

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(value) => {
                        setSearchQuery(value);
                        setCurrentPage(1);
                    }}
                    placeholder="Search by name, username, phone, or email..."
                    className="w-full"
                />

                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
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
                <div className="flex items-center justify-between gap-3 rounded-xl bg-pink-50 border border-pink-200 px-4 py-2.5 text-sm">
                    <span className="font-semibold text-sai-charcoal">
                        {selectedIds.size} customer(s) selected for export
                    </span>
                    <button
                        type="button"
                        onClick={() => setSelectedIds(new Set())}
                        className="text-xs font-semibold text-sai-pink-dark hover:underline"
                    >
                        Clear selection
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-neutral-100 bg-neutral-50/60">
                                <th className="py-4 px-6 w-12 text-center">
                                    <SharedTableCheckbox checked={allSelected} onClick={toggleSelectAll} />
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap">
                                    Customer Info
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap">
                                    Phone
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap">
                                    Joined Date
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap text-center">
                                    Total Orders
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap text-right">
                                    Total Spent
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest whitespace-nowrap text-right">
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
                                        className={`border-b border-neutral-100 last:border-0 hover:bg-neutral-50/50 transition-colors group ${
                                            isSelected ? 'bg-pink-50/30' : ''
                                        }`}
                                    >
                                        <td className="py-5 px-6 text-center">
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={() => toggleSelectOne(customer.id)}
                                            />
                                        </td>
                                        <td className="py-5 px-6">
                                            <Link
                                                href={`/admin/customers/${customer.id}`}
                                                className="flex items-center gap-4"
                                            >
                                                <div
                                                    className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden relative ${
                                                        customer.avatar_url ? 'bg-neutral-100' : colorClass
                                                    }`}
                                                >
                                                    {customer.avatar_url ? (
                                                        <Image
                                                            src={customer.avatar_url}
                                                            alt={customerName}
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        initials
                                                    )}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <p
                                                            className="font-bold text-sm text-sai-charcoal group-hover:text-sai-pink-dark transition-colors truncate"
                                                            title={customerName}
                                                        >
                                                            {customerName}
                                                        </p>
                                                        {username && (
                                                            <span
                                                                className="text-[10px] font-bold px-2 py-0.5 bg-pink-50 text-sai-pink-dark rounded-md lowercase tracking-wide border border-pink-100 whitespace-nowrap shrink-0"
                                                                title={`@${username}`}
                                                            >
                                                                @{username}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <p className="text-xs text-neutral-500 truncate" title={email}>
                                                        {email || 'No email'}
                                                    </p>
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="py-5 px-6 whitespace-nowrap text-[13px] font-medium text-sai-charcoal">
                                            {customer.phone || '--'}
                                        </td>
                                        <td className="py-5 px-6 whitespace-nowrap text-[13px] font-medium text-sai-charcoal">
                                            {customer.created_at
                                                ? format(new Date(customer.created_at), 'MMM do, yyyy')
                                                : '--'}
                                        </td>
                                        <td className="py-5 px-6 whitespace-nowrap text-center">
                                            <span className="inline-block px-3 py-1 bg-neutral-100 rounded-lg text-sm font-bold text-sai-charcoal">
                                                {realOrdersCount}
                                            </span>
                                        </td>
                                        <td className="py-5 px-6 whitespace-nowrap text-right text-sm font-bold text-sai-charcoal">
                                            {spent > 0 ? `RM ${spent.toFixed(2)}` : '--'}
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

                <div className="border-t border-neutral-100 p-4 pb-6 flex flex-col items-center justify-center gap-4 text-sm text-neutral-500 bg-white">
                    <span className="font-medium">
                        <b>{filteredCustomers.length}</b> customer(s) found
                    </span>
                    <div className="-mt-4">
                        <SharedPagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={setCurrentPage}
                        />
                    </div>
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
