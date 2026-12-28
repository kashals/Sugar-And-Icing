'use client';

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
    Edit,
    Trash2,
    Plus,
    Package,
    Tag,
    ShoppingBag,
    SlidersHorizontal,
    ArrowUpDown,
    Layers,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import {
    bulkDeleteProducts,
    bulkUpdateProductAvailability,
    bulkUpdateProductStock,
    deleteProduct,
    toggleProductAvailability,
} from '../_actions';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import { AdminMobileFilterMenu } from '../../_components/AdminMobileFilterMenu';
import {
    AdminBulkActionBar,
    AdminBulkActionButton,
    AdminBulkToggleButton,
    BULK_EXPORT_BUTTON_CLASS,
} from '../../_components/AdminBulkActionBar';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { PRODUCT_LIMITS, sanitizeIntegerInput } from '@/lib/input-guards';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import SharedTableCheckbox from '@/app/components/ui/SharedTableCheckbox';
import AlertModal from '@/app/components/AlertModal';
import { buttonClass } from '@/app/components/ui/Button';
import { useToast } from '@/app/components/ui/ToastProvider';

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
    const toast = useToast();
    const [availabilityOverrides, setAvailabilityOverrides] = useState<Record<string, boolean>>({});
    const [stockOverrides, setStockOverrides] = useState<Record<string, number | null>>({});
    const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());
    const [searchQuery, setSearchQuery] = useState('');
    const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
    const [statusFilters, setStatusFilters] = useState<string[]>([]);
    const [typeFilters, setTypeFilters] = useState<string[]>([]);
    const [sortOption, setSortOption] = useState('newest');
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [currentPage, setCurrentPage] = useState(1);
    const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
    const [bulkDeleteConfirm, setBulkDeleteConfirm] = useState(false);
    const [bulkStockOpen, setBulkStockOpen] = useState(false);
    const [bulkStockMode, setBulkStockMode] = useState<'unlimited' | 'tracked'>('tracked');
    const [bulkStockValue, setBulkStockValue] = useState('10');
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
                    stock_quantity:
                        p.id in stockOverrides ? stockOverrides[p.id] : p.stock_quantity,
                })),
        [products, deletedIds, availabilityOverrides, stockOverrides]
    );

    const selectedProducts = useMemo(
        () => effectiveProducts.filter((p) => selectedIds.has(p.id)),
        [effectiveProducts, selectedIds]
    );

    const allSelectedAvailable =
        selectedProducts.length > 0 && selectedProducts.every((p) => Boolean(p.is_available));

    const commitToggleAvailability = async (
        id: string,
        name: string,
        currentStatus: boolean,
        allowUndo: boolean
    ) => {
        const nextStatus = !currentStatus;
        setAvailabilityOverrides((prev) => ({ ...prev, [id]: nextStatus }));
        const result = await toggleProductAvailability(id, nextStatus);
        if (result?.error) {
            setAvailabilityOverrides((prev) => ({ ...prev, [id]: currentStatus }));
            toast.error(result.error);
            return;
        }
        toast.success(
            nextStatus ? `${name} is now active.` : `${name} is now hidden.`,
            {
                action: allowUndo
                    ? {
                          label: 'Undo',
                          onClick: async () => {
                              await commitToggleAvailability(id, name, nextStatus, false);
                          },
                      }
                    : undefined,
            }
        );
    };

    const handleConfirmDelete = async (): Promise<boolean> => {
        if (!deleteTarget) return true;
        const result = await deleteProduct(deleteTarget.id);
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
        toast.success(`Deleted "${deleteTarget.name}".`);
        setDeleteTarget(null);
        router.refresh();
        return true;
    };

    const handleBulkAvailability = async (nextStatus: boolean) => {
        if (selectedIds.size === 0) return;
        setBulkBusy(true);
        const ids = Array.from(selectedIds);
        const previousStates = new Map<string, boolean>();
        for (const p of effectiveProducts) {
            if (selectedIds.has(p.id)) {
                previousStates.set(p.id, Boolean(p.is_available));
            }
        }

        const result = await bulkUpdateProductAvailability(ids, nextStatus);
        if (result?.error) {
            toast.error(result.error);
        } else {
            setAvailabilityOverrides((prev) => {
                const updated = { ...prev };
                ids.forEach((id) => {
                    updated[id] = nextStatus;
                });
                return updated;
            });
            setSelectedIds(new Set());
            router.refresh();

            toast.success(
                `${ids.length} product${ids.length === 1 ? '' : 's'} marked ${nextStatus ? 'active' : 'hidden'}.`,
                {
                    action: {
                        label: 'Undo',
                        onClick: async () => {
                            const restoreActive = ids.filter((id) => previousStates.get(id) === true);
                            const restoreHidden = ids.filter((id) => previousStates.get(id) === false);
                            if (restoreActive.length > 0) {
                                await bulkUpdateProductAvailability(restoreActive, true);
                            }
                            if (restoreHidden.length > 0) {
                                await bulkUpdateProductAvailability(restoreHidden, false);
                            }
                            setAvailabilityOverrides((prev) => {
                                const restored = { ...prev };
                                ids.forEach((id) => {
                                    restored[id] = previousStates.get(id) ?? !nextStatus;
                                });
                                return restored;
                            });
                            router.refresh();
                            toast.info('Reverted product availability.');
                        },
                    },
                }
            );
        }
        setBulkBusy(false);
    };

    const handleApplyBulkStock = async () => {
        if (selectedIds.size === 0) return;
        const targetStock =
            bulkStockMode === 'unlimited'
                ? null
                : Math.min(PRODUCT_LIMITS.STOCK_MAX, Math.max(0, Number.parseInt(bulkStockValue || '0', 10) || 0));

        setBulkBusy(true);
        const ids = Array.from(selectedIds);
        const previousStock = new Map<string, number | null>();
        for (const p of effectiveProducts) {
            if (selectedIds.has(p.id)) {
                previousStock.set(p.id, p.stock_quantity);
            }
        }

        const result = await bulkUpdateProductStock(ids, targetStock);
        if (result?.error) {
            toast.error(result.error);
        } else {
            setStockOverrides((prev) => {
                const updated = { ...prev };
                ids.forEach((id) => {
                    updated[id] = targetStock;
                });
                return updated;
            });
            setBulkStockOpen(false);
            setSelectedIds(new Set());
            router.refresh();

            const stockLabel = targetStock === null ? 'unlimited' : String(targetStock);
            toast.success(
                `Updated stock to ${stockLabel} for ${ids.length} product${ids.length === 1 ? '' : 's'}.`,
                {
                    action: {
                        label: 'Undo',
                        onClick: async () => {
                            const grouped = new Map<string, { value: number | null; groupIds: string[] }>();
                            ids.forEach((id) => {
                                const prevVal = previousStock.get(id) ?? null;
                                const key = prevVal === null ? 'null' : String(prevVal);
                                const existing = grouped.get(key) ?? { value: prevVal, groupIds: [] };
                                existing.groupIds.push(id);
                                grouped.set(key, existing);
                            });

                            for (const group of grouped.values()) {
                                await bulkUpdateProductStock(group.groupIds, group.value);
                            }

                            setStockOverrides((prev) => {
                                const restored = { ...prev };
                                ids.forEach((id) => {
                                    restored[id] = previousStock.get(id) ?? null;
                                });
                                return restored;
                            });
                            router.refresh();
                            toast.info('Reverted product stock.');
                        },
                    },
                }
            );
        }
        setBulkBusy(false);
    };

    const handleBulkDeleteConfirm = async (): Promise<boolean> => {
        if (selectedIds.size === 0) return true;
        setBulkBusy(true);
        const ids = Array.from(selectedIds);
        const result = await bulkDeleteProducts(ids);
        if (result?.error) {
            toast.error(result.error);
        } else {
            const removedIds = result.deletedIds ?? [];
            const skippedCount = result.skipped ?? 0;
            if (removedIds.length > 0) {
                setDeletedIds((prev) => {
                    const next = new Set(prev);
                    removedIds.forEach((id) => next.add(id));
                    return next;
                });
                toast.success(
                    skippedCount > 0
                        ? `Deleted ${removedIds.length} product${removedIds.length === 1 ? '' : 's'}. Skipped ${skippedCount} tied to past orders.`
                        : `Deleted ${removedIds.length} product${removedIds.length === 1 ? '' : 's'}.`
                );
            } else {
                toast.info('Selected products are tied to past orders. Hide them instead.');
            }
            setSelectedIds(new Set());
            router.refresh();
        }
        setBulkBusy(false);
        setBulkDeleteConfirm(false);
        return true;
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
        const searchLower = searchQuery.trim().toLowerCase();
        const catSet = new Set(categoryFilters);
        const statusSet = new Set(statusFilters);
        const typeSet = new Set(typeFilters);

        const filtered = effectiveProducts.filter((product) => {
            const matchesSearch = !searchLower || product.name.toLowerCase().includes(searchLower);
            const catLabel = product.category_name || 'Uncategorized';
            const matchesCategory = catSet.size === 0 || catSet.has(catLabel);
            const matchesStatus =
                statusSet.size === 0 ||
                (statusSet.has('Active') && product.is_available) ||
                (statusSet.has('Hidden') && !product.is_available);
            const matchesType = typeSet.size === 0 || typeSet.has(formatDisplayType(product.product_type));
            return matchesSearch && matchesCategory && matchesStatus && matchesType;
        });

        return [...filtered].sort((a, b) => {
            if (sortOption === 'times_sold_desc') {
                return (b.times_sold ?? 0) - (a.times_sold ?? 0);
            }
            return new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
        });
    }, [effectiveProducts, searchQuery, categoryFilters, statusFilters, typeFilters, sortOption]);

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

    const activeFilterCount =
        statusFilters.length +
        categoryFilters.length +
        typeFilters.length +
        (sortOption !== 'newest' ? 1 : 0);

    const resetAllFilters = () => {
        setSearchQuery('');
        setStatusFilters([]);
        setCategoryFilters([]);
        setTypeFilters([]);
        setSortOption('newest');
        setCurrentPage(1);
    };

    const productExportColumns = [
        { header: 'Product ID', key: 'ID', width: 38, type: 'text' as const },
        { header: 'Product Name', key: 'Name', width: 28, type: 'text' as const },
        { header: 'Category', key: 'Category', width: 18, type: 'text' as const },
        { header: 'Type', key: 'Type', width: 18, type: 'text' as const },
        { header: 'Price', key: 'Price', width: 15, type: 'text' as const },
        { header: 'Stock', key: 'Stock', width: 12, type: 'text' as const },
        { header: 'Sales', key: 'Sales', width: 10, type: 'number' as const },
        { header: 'Available', key: 'Available', width: 12, type: 'text' as const },
    ];

    const emptySearchText = searchQuery.trim()
        ? `No results for "${searchQuery.trim()}".`
        : 'No products match your filters.';

    return (
        <>
            <div className="md:hidden flex items-center gap-2 mb-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                    placeholder="Search products…"
                    className="flex-1 min-w-0"
                />
                <AdminMobileFilterMenu
                    activeCount={activeFilterCount}
                    ariaLabel="Filter products"
                    onReset={() => {
                        setStatusFilters([]);
                        setCategoryFilters([]);
                        setTypeFilters([]);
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
                                { label: 'Available', value: 'Active' },
                                { label: 'Unavailable', value: 'Hidden' },
                            ],
                            onMultiChange: (vals) => { setStatusFilters(vals); setCurrentPage(1); },
                        },
                        {
                            id: 'category',
                            label: 'Category',
                            multi: true,
                            values: categoryFilters,
                            allLabel: 'All',
                            options: uniqueCategories.map((c) => ({ label: c, value: c })),
                            onMultiChange: (vals) => { setCategoryFilters(vals); setCurrentPage(1); },
                        },
                        {
                            id: 'type',
                            label: 'Type',
                            multi: true,
                            values: typeFilters,
                            allLabel: 'All',
                            options: uniqueTypes.map((t) => ({ label: t, value: t })),
                            onMultiChange: (vals) => { setTypeFilters(vals); setCurrentPage(1); },
                        },
                        {
                            id: 'sort',
                            label: 'Sort by',
                            value: sortOption,
                            options: [
                                { label: 'Newest', value: 'newest' },
                                { label: 'Most sold', value: 'times_sold_desc' },
                            ],
                            onChange: (v) => { setSortOption(v); setCurrentPage(1); },
                        },
                    ]}
                />
                <Link
                    href="/admin/products/new"
                    aria-label="Add product"
                    title="Add product"
                    className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] bg-ink text-surface hover:bg-ink/90 transition-colors shrink-0"
                >
                    <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                </Link>
            </div>

            <div className="hidden md:flex rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 flex-col gap-3 mb-4">
                <div className="flex items-center gap-2.5">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={(v) => { setSearchQuery(v); setCurrentPage(1); }}
                        placeholder="Search by product name…"
                        className="w-full"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                        <ExcelExportButton
                            data={exportData}
                            columns={productExportColumns}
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

                <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide pt-2.5 border-t border-hairline">
                    <SharedFilterDropdown
                        multi
                        allLabel="All statuses"
                        triggerLabel="Status"
                        options={[
                            { label: 'Available', value: 'Active' },
                            { label: 'Unavailable', value: 'Hidden' },
                        ]}
                        selectedValues={statusFilters}
                        onMultiChange={(vals) => { setStatusFilters(vals); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        multi
                        allLabel="All categories"
                        triggerLabel="Category"
                        options={uniqueCategories.map((c) => ({ label: c, value: c }))}
                        selectedValues={categoryFilters}
                        onMultiChange={(vals) => { setCategoryFilters(vals); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<Tag className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        multi
                        allLabel="All types"
                        triggerLabel="Type"
                        options={uniqueTypes.map((t) => ({ label: t, value: t }))}
                        selectedValues={typeFilters}
                        onMultiChange={(vals) => { setTypeFilters(vals); setCurrentPage(1); }}
                        align="start"
                        triggerIcon={<Layers className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Newest first', value: 'newest' },
                            { label: 'Most sold', value: 'times_sold_desc' },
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
                noun={selectedIds.size === 1 ? 'product' : 'products'}
                onClear={() => setSelectedIds(new Set())}
            >
                <AdminBulkToggleButton
                    checked={allSelectedAvailable}
                    label={allSelectedAvailable ? 'Active' : 'Hidden'}
                    ariaLabel={
                        allSelectedAvailable
                            ? 'Hide selected products'
                            : 'Activate selected products'
                    }
                    disabled={bulkBusy}
                    onToggle={() => void handleBulkAvailability(!allSelectedAvailable)}
                />
                <AdminBulkActionButton
                    tone="default"
                    disabled={bulkBusy}
                    onClick={() => {
                        setBulkStockMode('tracked');
                        setBulkStockValue('10');
                        setBulkStockOpen(true);
                    }}
                >
                    <Package className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                    Stock
                </AdminBulkActionButton>
                <ExcelExportButton
                    data={exportData}
                    columns={productExportColumns}
                    filename="Products_Inventory"
                    sheetName="Products"
                    buttonLabel="Export"
                    className={BULK_EXPORT_BUTTON_CLASS}
                />
                <AdminBulkActionButton
                    tone="danger"
                    disabled={bulkBusy}
                    onClick={() => setBulkDeleteConfirm(true)}
                >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                    Delete
                </AdminBulkActionButton>
            </AdminBulkActionBar>

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="md:hidden">
                    {paginatedProducts.length > 0 && (
                        <div className="flex items-center justify-between px-4 py-2.5 bg-admin-bg border-b border-hairline">
                            <div className="flex items-center gap-2.5">
                                <SharedTableCheckbox
                                    checked={selectedIds.size === paginatedProducts.length && paginatedProducts.length > 0}
                                    onClick={toggleSelectAll}
                                    label="Select all products on page"
                                />
                                <span className="text-xs font-medium text-ink-muted">Select page</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-ink-muted tabular-nums">
                                    {filteredProducts.length} total
                                </span>
                                <ExcelExportButton
                                    data={exportData}
                                    columns={productExportColumns}
                                    filename="Products_Inventory"
                                    sheetName="Products"
                                    iconOnly
                                    ariaLabel={selectedIds.size > 0 ? `Export ${selectedIds.size} selected products` : 'Export products'}
                                    className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-45 transition-colors"
                                />
                            </div>
                        </div>
                    )}

                    <div className="divide-y divide-hairline">
                        {paginatedProducts.map((product) => {
                            const isSelected = selectedIds.has(product.id);
                            const isLowStock = product.stock_quantity !== null && product.stock_quantity < 5;

                            return (
                                <div
                                    key={product.id}
                                    className={`p-4 transition-colors ${isSelected ? 'bg-blush/40' : ''}`}
                                >
                                    <div className="flex items-start gap-3">
                                        <div className="pt-1">
                                            <SharedTableCheckbox
                                                checked={isSelected}
                                                onClick={() => toggleSelect(product.id)}
                                                label={`Select ${product.name}`}
                                            />
                                        </div>

                                        <Link
                                            href={`/admin/products/${product.id}/edit`}
                                            className="flex items-start gap-3 min-w-0 flex-1 group"
                                        >
                                            <div className="relative h-14 w-14 rounded-[10px] overflow-hidden bg-subtle border border-hairline shrink-0 flex items-center justify-center">
                                                {product.image_url ? (
                                                    <Image src={product.image_url} alt={product.name} fill sizes="56px" className="object-cover" />
                                                ) : (
                                                    <Package className="w-5 h-5 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                                )}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <p className="font-serif text-[16px] leading-snug font-medium text-ink group-hover:text-rose transition-colors truncate">
                                                    {product.name}
                                                </p>
                                                <p className="text-xs text-ink-muted mt-0.5 truncate">
                                                    {product.category_name || 'Uncategorized'} · {formatDisplayType(product.product_type)}
                                                </p>
                                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs">
                                                    <span className="font-semibold text-ink tabular-nums">
                                                        {product.product_type === 'cake'
                                                            ? product.base_price > 0
                                                                ? `From ${formatCurrency(product.base_price)}`
                                                                : 'Custom quote'
                                                            : formatCurrency(product.base_price)}
                                                    </span>
                                                    <span
                                                        className={`inline-flex items-center gap-1 font-medium tabular-nums ${
                                                            product.stock_quantity === 0
                                                                ? 'text-[#9A2C20]'
                                                                : isLowStock
                                                                  ? 'text-[#8F5109]'
                                                                  : 'text-ink-muted'
                                                        }`}
                                                    >
                                                        <Package className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                                                        {product.stock_quantity === null ? 'Unlimited' : `${product.stock_quantity} left`}
                                                    </span>
                                                    <span className="inline-flex items-center gap-1 text-ink-muted tabular-nums">
                                                        <ShoppingBag className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                                                        {product.times_sold ?? 0} sold
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                    </div>

                                    <div className="mt-3 pt-2.5 border-t border-hairline flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-2.5">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={Boolean(product.is_available)}
                                                aria-label={`Toggle availability for ${product.name}`}
                                                onClick={() =>
                                                    void commitToggleAvailability(
                                                        product.id,
                                                        product.name,
                                                        Boolean(product.is_available),
                                                        true
                                                    )
                                                }
                                                className={`w-10 h-5 rounded-full inline-flex items-center p-0.5 transition-colors ${
                                                    product.is_available ? 'bg-[#15633B]' : 'bg-border-strong'
                                                }`}
                                            >
                                                <span
                                                    className={`w-4 h-4 bg-surface rounded-full shadow-sm transition-transform ${
                                                        product.is_available ? 'translate-x-5' : 'translate-x-0'
                                                    }`}
                                                />
                                            </button>
                                            <span
                                                className={`text-xs font-medium ${
                                                    product.is_available ? 'text-[#15633B]' : 'text-ink-muted'
                                                }`}
                                            >
                                                {product.is_available ? 'Active' : 'Hidden'}
                                            </span>
                                        </div>

                                        <div className="flex items-center gap-1">
                                            <Link
                                                href={`/admin/products/${product.id}/edit`}
                                                aria-label={`Edit ${product.name}`}
                                                className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle rounded-[10px] transition-colors"
                                            >
                                                <Edit className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                            </Link>
                                            <button
                                                type="button"
                                                aria-label={`Delete ${product.name}`}
                                                onClick={() => setDeleteTarget(product)}
                                                className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-[10px] transition-colors"
                                            >
                                                <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {paginatedProducts.length === 0 && (
                            <div className="px-6 py-12 text-center text-sm text-ink-muted space-y-2.5">
                                <Package className="w-8 h-8 text-border-strong mx-auto" strokeWidth={1.5} aria-hidden="true" />
                                <p className="font-medium text-ink-secondary">{emptySearchText}</p>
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
                                                    <div className="h-12 w-12 rounded-[10px] bg-subtle border border-hairline flex-shrink-0 flex items-center justify-center text-ink-muted">
                                                        <Package className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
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
                                                <span className="text-ink-secondary">
                                                    {product.base_price > 0 ? `From ${formatCurrency(product.base_price)}` : 'Custom quote'}
                                                </span>
                                            ) : (
                                                formatCurrency(product.base_price)
                                            )}
                                        </td>
                                        <td className="py-4 px-5 text-center whitespace-nowrap">
                                            {product.stock_quantity === null ? (
                                                <span className="text-xs font-medium text-ink-muted">Unlimited</span>
                                            ) : (
                                                <span
                                                    className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border tabular-nums ${
                                                        product.stock_quantity === 0
                                                            ? 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6]'
                                                            : isLowStock
                                                              ? 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]'
                                                              : 'bg-subtle text-ink-secondary border-hairline'
                                                    }`}
                                                >
                                                    {product.stock_quantity}
                                                </span>
                                            )}
                                        </td>
                                        <td className="py-4 px-5 text-center whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={Boolean(product.is_available)}
                                                aria-label={`Toggle availability for ${product.name}`}
                                                onClick={() =>
                                                    void commitToggleAvailability(
                                                        product.id,
                                                        product.name,
                                                        Boolean(product.is_available),
                                                        true
                                                    )
                                                }
                                                className={`w-10 h-5 rounded-full inline-flex items-center p-0.5 transition-colors ${
                                                    product.is_available ? 'bg-[#15633B]' : 'bg-border-strong'
                                                }`}
                                            >
                                                <span
                                                    className={`w-4 h-4 bg-surface rounded-full shadow-sm transition-transform ${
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
                                                <Link
                                                    href={`/admin/products/${product.id}/edit`}
                                                    aria-label={`Edit ${product.name}`}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle rounded-[10px] transition-colors"
                                                >
                                                    <Edit className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                </Link>
                                                <button
                                                    type="button"
                                                    aria-label={`Delete ${product.name}`}
                                                    onClick={() => setDeleteTarget(product)}
                                                    className="w-9 h-9 inline-flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-[10px] transition-colors"
                                                >
                                                    <Trash2 className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                            {paginatedProducts.length === 0 && (
                                <tr>
                                    <td colSpan={8} className="px-6 py-12 text-center text-sm text-ink-muted">
                                        <Package className="w-8 h-8 text-border-strong mx-auto mb-2" strokeWidth={1.5} aria-hidden="true" />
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
                title="Delete product"
                message={
                    deleteTarget
                        ? `Delete "${deleteTarget.name}"? Products referenced by past orders cannot be deleted and should be marked unavailable instead.`
                        : ''
                }
                type="delete"
                confirmText="Delete"
                onConfirm={handleConfirmDelete}
            />
            <AlertModal
                isOpen={bulkDeleteConfirm}
                onClose={() => setBulkDeleteConfirm(false)}
                title="Delete selected products"
                message={`Delete ${selectedIds.size} selected product${selectedIds.size === 1 ? '' : 's'}? Products referenced by past orders will be safely skipped.`}
                type="delete"
                confirmText="Delete products"
                onConfirm={handleBulkDeleteConfirm}
            />

            <Modal
                isOpen={bulkStockOpen}
                onClose={() => {
                    if (!bulkBusy) setBulkStockOpen(false);
                }}
                size="sm"
                preventClose={bulkBusy}
                ariaLabel="Update stock for selected products"
            >
                <ModalHeader
                    title="Update stock"
                    description={`Set inventory for ${selectedIds.size} selected product${selectedIds.size === 1 ? '' : 's'}.`}
                    onClose={() => setBulkStockOpen(false)}
                    closeDisabled={bulkBusy}
                    bordered
                />
                <ModalBody className="space-y-4">
                    <div className="inline-flex w-full p-1 rounded-xl bg-canvas border border-hairline">
                        <button
                            type="button"
                            aria-pressed={bulkStockMode === 'unlimited'}
                            onClick={() => setBulkStockMode('unlimited')}
                            className={`flex-1 h-9 rounded-lg text-xs font-medium transition-colors ${
                                bulkStockMode === 'unlimited'
                                    ? 'bg-ink text-surface'
                                    : 'text-ink-secondary hover:text-ink'
                            }`}
                        >
                            Unlimited
                        </button>
                        <button
                            type="button"
                            aria-pressed={bulkStockMode === 'tracked'}
                            onClick={() => setBulkStockMode('tracked')}
                            className={`flex-1 h-9 rounded-lg text-xs font-medium transition-colors ${
                                bulkStockMode === 'tracked'
                                    ? 'bg-ink text-surface'
                                    : 'text-ink-secondary hover:text-ink'
                            }`}
                        >
                            Tracked
                        </button>
                    </div>

                    {bulkStockMode === 'tracked' ? (
                        <div className="space-y-3">
                            <div>
                                <label
                                    htmlFor="bulk-stock-qty"
                                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                                >
                                    Stock quantity
                                </label>
                                <input
                                    id="bulk-stock-qty"
                                    type="text"
                                    inputMode="numeric"
                                    value={bulkStockValue}
                                    onChange={(e) =>
                                        setBulkStockValue(
                                            sanitizeIntegerInput(e.target.value, PRODUCT_LIMITS.STOCK_MAX)
                                        )
                                    }
                                    placeholder="0"
                                    className="w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus:ring-2 focus:ring-ink/10 focus-visible:outline-none text-sm font-medium text-ink tabular-nums"
                                />
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                {[
                                    { label: 'Out of stock (0)', value: '0' },
                                    { label: '10', value: '10' },
                                    { label: '25', value: '25' },
                                ].map((preset) => (
                                    <button
                                        key={preset.value}
                                        type="button"
                                        onClick={() => setBulkStockValue(preset.value)}
                                        className={`px-3 h-8 rounded-lg border text-xs font-medium transition-colors tabular-nums ${
                                            bulkStockValue === preset.value
                                                ? 'border-ink bg-subtle text-ink'
                                                : 'border-hairline bg-surface text-ink-secondary hover:border-border-strong hover:text-ink'
                                        }`}
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ) : (
                        <p className="text-xs text-ink-secondary leading-relaxed">
                            Customers can order these products without a stock limit.
                        </p>
                    )}
                </ModalBody>
                <ModalFooter>
                    <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => setBulkStockOpen(false)}
                        className={buttonClass({ variant: 'secondary', size: 'md' })}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => void handleApplyBulkStock()}
                        className={buttonClass({ variant: 'dark', size: 'md' })}
                    >
                        {bulkBusy ? 'Updating...' : 'Apply stock'}
                    </button>
                </ModalFooter>
            </Modal>
        </>
    );
}
