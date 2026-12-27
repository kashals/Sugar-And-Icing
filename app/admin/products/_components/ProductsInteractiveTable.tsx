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

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                    placeholder="Search by product name..."
                    className="w-full xl:w-72 flex-shrink-0"
                />

                <div className="flex flex-wrap items-center gap-3 w-full xl:w-auto">
                    <SharedFilterDropdown
                        options={[
                            { label: 'All Statuses', value: 'All' },
                            { label: 'Available', value: 'Active' },
                            { label: 'Unavailable', value: 'Hidden' },
                        ]}
                        activeValue={statusFilter}
                        onFilterChange={(v) => { setStatusFilter(v); setCurrentPage(1); }}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'All Categories', value: 'All' },
                            ...uniqueCategories.map((c) => ({ label: c, value: c })),
                        ]}
                        activeValue={categoryFilter}
                        onFilterChange={(v) => { setCategoryFilter(v); setCurrentPage(1); }}
                        triggerLabel={categoryFilter === 'All' ? 'Category' : categoryFilter}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'All Types', value: 'All' },
                            ...uniqueTypes.map((t) => ({ label: t, value: t })),
                        ]}
                        activeValue={typeFilter}
                        onFilterChange={(v) => { setTypeFilter(v); setCurrentPage(1); }}
                        triggerLabel={typeFilter === 'All' ? 'Type' : typeFilter}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Newest First', value: 'newest' },
                            { label: 'Most Sold', value: 'times_sold_desc' },
                        ]}
                        activeValue={sortOption}
                        onFilterChange={(v) => { setSortOption(v); setCurrentPage(1); }}
                    />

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
                        className="inline-flex items-center justify-center gap-2 px-5 bg-sai-charcoal rounded-xl text-sm font-semibold text-white hover:bg-black transition-colors h-[42px] whitespace-nowrap"
                    >
                        <Plus className="h-4 w-4" aria-hidden="true" />
                        Add New
                    </Link>
                </div>
            </div>

            {selectedIds.size > 0 && (
                <div className="mb-4 px-4 py-3 rounded-xl bg-sai-pink-light/50 border border-sai-pink/40 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-sai-charcoal">
                        {selectedIds.size} product(s) selected
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkAvailability(true)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
                        >
                            Mark Available
                        </button>
                        <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => void handleBulkAvailability(false)}
                            className="px-3 py-1.5 rounded-lg bg-neutral-700 text-white text-xs font-semibold hover:bg-neutral-900 disabled:opacity-50"
                        >
                            Mark Unavailable
                        </button>
                        <button
                            type="button"
                            onClick={() => setSelectedIds(new Set())}
                            className="px-3 py-1.5 rounded-lg border border-neutral-300 bg-white text-neutral-700 text-xs font-semibold hover:bg-neutral-50"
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
                                        checked={selectedIds.size === paginatedProducts.length && paginatedProducts.length > 0}
                                        onClick={toggleSelectAll}
                                    />
                                </th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Product</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Category</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap">Price</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-center">Stock</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-center">Status</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-center">Sales</th>
                                <th className="py-4 px-5 text-[11px] font-bold text-neutral-500 uppercase tracking-wider whitespace-nowrap text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {paginatedProducts.map((product) => {
                                const isSelected = selectedIds.has(product.id);
                                const isLowStock = product.stock_quantity !== null && product.stock_quantity < 5;

                                return (
                                    <tr
                                        key={product.id}
                                        className={`border-b border-neutral-50 last:border-0 hover:bg-neutral-50/60 transition-colors cursor-pointer ${isSelected ? 'bg-sai-pink-light/20' : ''}`}
                                        onClick={() => router.push(`/admin/products/${product.id}/edit`)}
                                    >
                                        <td className="py-5 px-5 text-center" onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}>
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={(e) => { e.stopPropagation(); toggleSelect(product.id); }}
                                            />
                                        </td>
                                        <td className="py-5 px-5">
                                            <div className="flex items-center gap-3.5">
                                                {product.image_url ? (
                                                    <div className="relative h-12 w-12 rounded-xl overflow-hidden bg-neutral-100 border border-neutral-200 flex-shrink-0">
                                                        <Image src={product.image_url} alt={product.name} fill className="object-cover" />
                                                    </div>
                                                ) : (
                                                    <div className="h-12 w-12 rounded-xl bg-neutral-100 border border-neutral-200 flex-shrink-0 flex items-center justify-center text-neutral-500 text-[10px]">
                                                        No img
                                                    </div>
                                                )}
                                                <Link
                                                    href={`/admin/products/${product.id}/edit`}
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="font-serif font-bold text-sai-charcoal hover:text-sai-pink-dark transition-colors"
                                                >
                                                    {product.name}
                                                </Link>
                                            </div>
                                        </td>
                                        <td className="py-5 px-5 whitespace-nowrap">
                                            <div className="flex flex-col">
                                                <span className="text-sm font-semibold text-sai-charcoal">
                                                    {product.category_name || 'Uncategorized'}
                                                </span>
                                                <span className="text-[11px] font-medium text-neutral-500">
                                                    {formatDisplayType(product.product_type)}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="py-5 px-5 font-medium text-neutral-700 whitespace-nowrap">
                                            {product.product_type === 'cake' ? (
                                                <span className="font-semibold text-sai-charcoal">Custom Quote</span>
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
                                                className={`block text-[10px] font-bold uppercase mt-1 ${
                                                    product.is_available ? 'text-emerald-700' : 'text-neutral-500'
                                                }`}
                                            >
                                                {product.is_available ? 'Active' : 'Hidden'}
                                            </span>
                                        </td>
                                        <td className="py-5 px-5 text-center whitespace-nowrap text-sm font-bold text-sai-charcoal">
                                            {product.times_sold ?? 0}
                                        </td>
                                        <td className="py-5 px-5 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <div className="flex items-center justify-end gap-1">
                                                <Link
                                                    href={`/admin/products/${product.id}/edit`}
                                                    aria-label={`Edit ${product.name}`}
                                                    className="p-2 text-neutral-500 hover:text-sai-charcoal hover:bg-neutral-100 rounded-lg transition-colors"
                                                >
                                                    <Edit className="h-4 w-4" aria-hidden="true" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${product.name}`}
                                                    onClick={() => setDeleteTarget(product)}
                                                    className="p-2 text-neutral-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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

                <div className="border-t border-neutral-100 p-4 flex flex-col items-center justify-center gap-3 text-sm text-neutral-600 bg-white">
                    <span>
                        <strong className="text-sai-charcoal">{filteredProducts.length}</strong> product(s) found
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
