'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Edit, Trash2, Plus, AlertCircle } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import {
    bulkUpdateProductAvailability,
    deleteProduct,
    toggleProductAvailability,
} from '../_actions';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import AlertModal from '@/app/components/AlertModal';
import { buttonClass } from '@/app/components/ui/Button';

export interface ProductRow {
    id: string;
    name: string;
    base_price: number;
    image_url: string | null;
    stock_quantity: number | null;
    times_sold: number | null;
    is_available: boolean | null;
    product_type: string;
    created_at: string | null;
    category_name: string | null;
}

const KNOWN_TYPE_LABELS: Record<string, string> = {
    cake: 'Custom Cake',
    cupcake: 'Cupcake',
    cupcake_basic: 'Basic Cupcake',
    cupcake_premium: 'Premium Cupcake',
    brownie: 'Brownie',
    fruitcake: 'Fruit Cake',
    bread: 'Bread',
    other: 'Other',
};

function formatDisplayType(rawType: string): string {
    if (!rawType) return 'Standard';
    const mapped = KNOWN_TYPE_LABELS[rawType.toLowerCase()];
    if (mapped) return mapped;
    return rawType
        .split('_')
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ');
}

export function ProductsInteractiveTable({ products }: { products: ProductRow[] }) {
    const router = useRouter();
    const [availabilityOverrides, setAvailabilityOverrides] = useState<Record<string, boolean>>({});
    const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('All');
    const [statusFilter, setStatusFilter] = useState('All');
    const [typeFilter, setTypeFilter] = useState('All');
    const [sortOption, setSortOption] = useState('newest');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
    const [feedbackError, setFeedbackError] = useState<string | null>(null);
    const [bulkBusy, setBulkBusy] = useState(false);

    const itemsPerPage = 10;

    const effectiveProducts = useMemo(
        () =>
            products
                .filter((p) => !deletedIds.has(p.id))
                .map((p) => ({
                    ...p,
                    is_available:
                        p.id in availabilityOverrides ? availabilityOverrides[p.id] : Boolean(p.is_available),
                })),
        [products, deletedIds, availabilityOverrides]
    );

    const handleToggleAvailability = async (id: string, currentStatus: boolean) => {
        setFeedbackError(null);
        const nextStatus = !currentStatus;
        setAvailabilityOverrides((prev) => ({ ...prev, [id]: nextStatus }));
        const result = await toggleProductAvailability(id, nextStatus);
        if (result?.error) {
            setAvailabilityOverrides((prev) => ({ ...prev, [id]: currentStatus }));
            setFeedbackError(result.error);
        }
    };

    const handleConfirmDelete = async (): Promise<boolean> => {
        if (!deleteTarget) return true;
        setFeedbackError(null);
        const result = await deleteProduct(deleteTarget.id);
        if (result?.error) {
            setFeedbackError(result.error);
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

    const handleBulkAvailability = async (nextStatus: boolean) => {
        if (selectedIds.size === 0) return;
        setBulkBusy(true);
        setFeedbackError(null);
        const ids = Array.from(selectedIds);
        const result = await bulkUpdateProductAvailability(ids, nextStatus);
        if (result?.error) {
            setFeedbackError(result.error);
        } else {
            setAvailabilityOverrides((prev) => {
                const updated = { ...prev };
                ids.forEach((id) => { updated[id] = nextStatus; });
                return updated;
            });
            setSelectedIds(new Set());
            router.refresh();
        }
        setBulkBusy(false);
    };

    const uniqueCategories = useMemo(
        () => Array.from(new Set(effectiveProducts.map((p) => p.category_name || 'Uncategorized'))).sort(),
        [effectiveProducts]
    );

    const uniqueTypes = useMemo(
        () => Array.from(new Set(effectiveProducts.map((p) => formatDisplayType(p.product_type)))).sort(),
        [effectiveProducts]
    );

    const filteredProducts = useMemo(() => {
        const searchLower = searchQuery.toLowerCase();
        const filtered = effectiveProducts.filter((product) => {
            const matchesSearch = product.name.toLowerCase().includes(searchLower);
            const catLabel = product.category_name || 'Uncategorized';
            const matchesCategory = categoryFilter === 'All' || catLabel === categoryFilter;
            const matchesStatus =
                statusFilter === 'All' ||
                (statusFilter === 'Active' && product.is_available) ||
                (statusFilter === 'Hidden' && !product.is_available);
            const matchesType = typeFilter === 'All' || formatDisplayType(product.product_type) === typeFilter;
            return matchesSearch && matchesCategory && matchesStatus && matchesType;
        });

        return [...filtered].sort((a, b) => {
            if (sortOption === 'times_sold_desc') {
                return (b.times_sold ?? 0) - (a.times_sold ?? 0);
            }
            return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
        });
    }, [effectiveProducts, searchQuery, categoryFilter, statusFilter, typeFilter, sortOption]);

    const totalPages = Math.max(1, Math.ceil(filteredProducts.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const paginatedProducts = useMemo(
        () => filteredProducts.slice((safePage - 1) * itemsPerPage, safePage * itemsPerPage),
        [filteredProducts, safePage]
    );

    const exportSource = useMemo(
        () => (selectedIds.size > 0 ? filteredProducts.filter((p) => selectedIds.has(p.id)) : filteredProducts),
        [filteredProducts, selectedIds]
    );

    const exportData = useMemo(
        () =>
            exportSource.map((p) => ({
                ID: p.id,
                Name: p.name,
                Category: p.category_name || 'Uncategorized',
                Type: formatDisplayType(p.product_type),
                Price: p.product_type === 'cake' ? 'Custom Quote' : p.base_price,
                Stock: p.stock_quantity === null ? 'Unlimited' : p.stock_quantity,
                Sales: p.times_sold ?? 0,
                Available: p.is_available ? 'Yes' : 'No',
            })),
        [exportSource]
    );

    const toggleSelectAll = () => {
        if (selectedIds.size === paginatedProducts.length && paginatedProducts.length > 0) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(paginatedProducts.map((p) => p.id)));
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
            {feedbackError && (
                <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5" role="alert">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-sm text-red-800 flex-1">{feedbackError}</p>
                    <button
                        type="button"
                        onClick={() => setFeedbackError(null)}
                        className="text-xs font-semibold text-red-700 hover:underline"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 flex flex-col gap-3 mb-4">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                        placeholder="Search by product name…"
                        className="w-full"
                    />
                    <div className="flex items-center gap-2.5 shrink-0">
                        <ExcelExportButton
                            data={exportData}
                            columns={[
                                { header: 'Product ID', key: 'ID', width: 38, type: 'text' },
                                { header: 'Product Name', key: 'Name', width: 28, type: 'text' },
                                { header: 'Category', key: 'Category', width: 18, type: 'text' },
                                { header: 'Type', key: 'Type', width: 18, type: 'text' },
                                { header: 'Price', key: 'Price', width: 15, type: 'text' },
                                { header: 'Stock', key: 'Stock', width: 12, type: 'text' },
                                { header: 'Sales', key: 'Sales', width: 10, type: 'number' },
                                { header: 'Available', key: 'Available', width: 12, type: 'text' },
                            ]}
                            filename="Products_Inventory"
                            sheetName="Products"
                            buttonLabel={selectedIds.size > 0 ? `Export (${selectedIds.size})` : 'Export'}
                        />
                        <Link
                            href="/admin/products/new"
                            className={buttonClass({ variant: 'dark', size: 'md' })}
                        >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            Add product
                        </Link>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-hairline">
                    <SharedFilterDropdown
                        options={[
                            { label: 'All statuses', value: 'All' },
                            { label: 'Available', value: 'Active' },
                            { label: 'Unavailable', value: 'Hidden' },
                        ]}
                        activeValue={statusFilter}
                        onFilterChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'All categories', value: 'All' },
                            ...uniqueCategories.map((c) => ({ label: c, value: c })),
                        ]}
                        activeValue={categoryFilter}
                        onFilterChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}
                        triggerLabel={categoryFilter === 'All' ? 'Category' : categoryFilter}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'All types', value: 'All' },
                            ...uniqueTypes.map((t) => ({ label: t, value: t })),
                        ]}
                        activeValue={typeFilter}
                        onFilterChange={(v) => { setTypeFilter(v); setCurrentPage(1); }}
                        triggerLabel={typeFilter === 'All' ? 'Type' : typeFilter}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Newest first', value: 'newest' },
                            { label: 'Most sold', value: 'times_sold_desc' },
                        ]}
                        activeValue={sortOption}
                        onFilterChange={(v) => { setSortOption(v); setCurrentPage(1); }}
                    />
                </div>
            </div>

            {selectedIds.size > 0 && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-blush border border-blush-border flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-medium text-ink tabular-nums">
                        {selectedIds.size} product(s) selected
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkAvailability(true)}
                            className="px-3 py-1.5 rounded-[10px] bg-surface border border-border-strong text-[#15633B] text-xs font-medium hover:bg-[#EDF7F1] disabled:opacity-50"
                        >
                            Mark available
                        </button>
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkAvailability(false)}
                            className="px-3 py-1.5 rounded-[10px] bg-surface border border-border-strong text-ink text-xs font-medium hover:bg-subtle disabled:opacity-50"
                        >
                            Mark unavailable
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            className="px-3 py-1.5 rounded-[10px] text-ink-secondary text-xs font-medium hover:text-ink"
                        >
                            Clear
                        </button>
                    </div>
                </div>
            )}

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                {/* Desktop Table View */}
                <div className="hidden lg:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-hairline bg-admin-bg">
                                <th className="py-3 px-5 w-12 text-center">
                                    <SharedTableCheckbox
                                        checked={selectedIds.size === paginatedProducts.length && paginatedProducts.length > 0}
                                        onClick={toggleSelectAll}
                                        label="Select all products"
                                    />
                                </th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Product</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Category</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap">Price</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-center">Stock</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-center">Status</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-center">Sales</th>
                                <th className="py-3 px-5 text-xs font-medium text-ink-muted whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedProducts.map((product) => {
                                const isSelected = selectedIds.has(product.id);
                                const isLowStock = product.stock_quantity !== null && product.stock_quantity < 5;

                                return (
                                    <tr
                                        key={product.id}
                                        className={`border-b border-hairline last:border-0 hover:bg-admin-bg/70 transition-colors cursor-pointer ${isSelected ? 'bg-blush/45' : ''}`}
                                        onClick={() => router.push(`/admin/products/${product.id}/edit`)}
                                    >
                                        <td className="py-4 px-5 text-center" onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}>
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}
                                            />
                                        </td>
                                        <td className="py-4 px-5">
                                            <div className="flex items-center gap-3.5">
                                                {product.image_url ? (
                                                    <div className="relative h-12 w-12 rounded-[10px] overflow-hidden bg-subtle border border-hairline flex-shrink-0">
                                                        <Image src={product.image_url} alt={product.name} fill sizes="48px" className="object-cover" />
                                                    </div>
                                                ) : (
                                                    <div className="h-12 w-12 rounded-[10px] bg-subtle border border-hairline flex-shrink-0 flex items-center justify-center text-ink-muted text-[10px]">
                                                        No img
                                                    </div>
                                                )}
                                                <Link
                                                    href={`/admin/products/${product.id}/edit`}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="font-serif text-[17px] font-medium text-ink hover:text-rose transition-colors"
                                                >
                                                    {product.name}
                                                </Link>
                                            </div>
                                        </td>
                                        <td className="py-4 px-5 whitespace-nowrap">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-medium text-ink">
                                                    {product.category_name || 'Uncategorized'}
                                                </span>
                                                <span className="text-[11px] font-medium text-ink-muted">
                                                    {formatDisplayType(product.product_type)}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-4 px-5 font-medium text-ink whitespace-nowrap tabular-nums">
                                            {product.product_type === 'cake' ? (
                                                <span className="text-ink-secondary">Custom quote</span>
                                            ) : (
                                                formatCurrency(product.base_price)
                                            )}
                                        </td>
                                        <td className="py-5 px-5 text-center whitespace-nowrap">
                                            {product.stock_quantity === null ? (
                                                <span className="text-xs font-medium text-neutral-500">Unlimited</span>
                                            ) : (
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                                        product.stock_quantity === 0
                                                            ? 'bg-red-50 text-red-700'
                                                            : isLowStock
                                                              ? 'bg-amber-50 text-amber-800'
                                                              : 'bg-neutral-100 text-neutral-700'
                                                    }`}
                                                >
                                                    {product.stock_quantity}
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-5 px-5 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={Boolean(product.is_available)}
                                                aria-label={`Toggle availability for ${product.name}`}
                                                onClick={() => void handleToggleAvailability(product.id, Boolean(product.is_available))}
                                                className={`w-10 h-5 rounded-full inline-flex items-center p-0.5 transition-colors ${
                                                    product.is_available ? 'bg-emerald-600' : 'bg-neutral-300'
                                                }`}
                                            >
                                                <span
                                                    className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${
                                                        product.is_available ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                            <span
                                                className={`block text-[11px] font-medium mt-1 ${
                                                    product.is_available ? 'text-[#15633B]' : 'text-ink-muted'
                                                }`}
                                            >
                                                {product.is_available ? 'Active' : 'Hidden'}
                                            </span>
                                        </td>
                                        <td className="py-4 px-5 text-center whitespace-nowrap text-sm font-semibold text-ink tabular-nums">
                                            {product.times_sold ?? 0}
                                        </td>
                                        <td className="py-4 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1">
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${product.name}`}
                                                    onClick={() => setDeleteTarget(product)}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-[10px] transition-colors"
                                                >
                                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {paginatedProducts.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-neutral-500">
                                        No products match your filters.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Mobile List View */}
                <div className="block lg:hidden">
                    {paginatedProducts.map((product) => {
                        const isSelected = selectedIds.has(product.id);
                        const isLowStock = product.stock_quantity !== null && product.stock_quantity < 5;

                        return (
                            <div
                                key={product.id}
                                onClick={() => router.push(`/admin/products/${product.id}/edit`)}
                                className={`p-4 border-b border-hairline last:border-0 flex flex-col gap-3 cursor-pointer hover:bg-admin-bg/70 transition-colors ${isSelected ? 'bg-blush/45' : 'bg-surface'}`}
                            >
                                <div className="flex items-start justify-between gap-3">
                                    <div className="flex items-center gap-3">
                                        <div onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}>
                                            <SharedTableCheckbox checked={isSelected} onClick={() => {}} />
                                        </div>
                                        {product.image_url ? (
                                            <div className="relative h-12 w-12 rounded-[10px] overflow-hidden bg-subtle border border-hairline shrink-0">
                                                <Image src={product.image_url} alt={product.name} fill sizes="48px" className="object-cover" />
                                            </div>
                                        ) : (
                                            <div className="h-12 w-12 rounded-[10px] bg-subtle border border-hairline shrink-0 flex items-center justify-center text-ink-muted text-[10px]">
                                                No img
                                            </div>
                                        )}
                                        <div className="flex flex-col min-w-0">
                                            <span className="font-serif text-[15px] font-medium text-ink truncate block leading-tight">{product.name}</span>
                                            <span className="text-xs text-ink-muted truncate block mt-0.5">{product.category_name || 'Uncategorized'}</span>
                                            <div className="mt-1">
                                                {product.stock_quantity === null ? (
                                                    <span className="text-[10px] font-medium text-neutral-500">Unlimited stock</span>
                                                ) : (
                                                    <span
                                                        className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                                            product.stock_quantity === 0
                                                                ? 'bg-red-50 text-red-700'
                                                                : isLowStock
                                                                ? 'bg-amber-50 text-amber-800'
                                                                : 'bg-neutral-100 text-neutral-700'
                                                        }`}
                                                    >
                                                        {product.stock_quantity} in stock
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="text-right shrink-0 flex flex-col items-end">
                                        <p className="font-semibold text-ink text-sm tabular-nums">
                                            {product.product_type === 'cake' ? 'Quote' : formatCurrency(product.base_price)}
                                        </p>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={Boolean(product.is_available)}
                                            aria-label={`Toggle availability for ${product.name}`}
                                            onClick={(e) => { e.stopPropagation(); void handleToggleAvailability(product.id, Boolean(product.is_available)); }}
                                            className={`w-9 h-5 rounded-full inline-flex items-center p-0.5 mt-2 transition-colors ${
                                                product.is_available ? 'bg-emerald-600' : 'bg-neutral-300'
                                            }`}
                                        >
                                            <span
                                                className={`w-4 h-4 bg-white rounded-full shadow-sm transition-transform ${
                                                    product.is_available ? 'translate-x-4' : 'translate-x-0'
                                                }`}
                                            />
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                    {paginatedProducts.length === 0 && (
                        <div className="py-12 px-6 text-center text-sm text-neutral-500">
                            No products match your filters.
                        </div>
                    )}
                </div>

                <div className="border-t border-hairline p-4 flex flex-col items-center justify-center gap-3 text-sm text-ink-secondary bg-surface">
                    <span>
                        <strong className="text-ink">{filteredProducts.length}</strong> product(s) found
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
                title="Delete Product?"
                message={
                    deleteTarget
                        ? `Delete "${deleteTarget.name}"? Products referenced by past orders cannot be deleted and should be marked unavailable instead.`
                        : ''
                }
                type="delete"
                confirmText="Delete"
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}
