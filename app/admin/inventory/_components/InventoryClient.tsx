'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    Infinity as InfinityIcon,
    Loader2,
    Minus,
    Package,
    Plus,
    AlertTriangle,
    XCircle,
    EyeOff,
    Clock,
    SlidersHorizontal,
    Tag,
} from 'lucide-react';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import { useToast } from '@/app/components/ui/ToastProvider';
import { formatCurrency } from '@/lib/utils';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
import { AdminMobileFilterMenu } from '../../_components/AdminMobileFilterMenu';
import { updateInventoryItem } from '../_actions';

export interface InventoryProductRow {
    id: string;
    name: string;
    product_type: string;
    category_name: string;
    image_url: string | null;
    base_price: number;
    stock_quantity: number | null;
    min_notice_days: number;
    is_available: boolean;
}

const STOCK_FILTER_OPTIONS = [
    { label: 'Low stock (< 5)', value: 'low_stock' },
    { label: 'Out of stock (0)', value: 'out_of_stock' },
    { label: 'Unlimited stock', value: 'unlimited' },
    { label: 'Unavailable', value: 'unavailable' },
];

function StatusPill({
    isSaving,
    isAvailable,
    isOut,
    isLow,
}: {
    isSaving: boolean;
    isAvailable: boolean;
    isOut: boolean;
    isLow: boolean;
}) {
    if (isSaving) {
        return (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                Saving…
            </span>
        );
    }
    if (!isAvailable) {
        return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-subtle text-ink-secondary border border-hairline">
                Hidden
            </span>
        );
    }
    if (isOut) {
        return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FDF1F0] text-[#9A2C20] border border-[#F0CBC6]">
                Out of stock
            </span>
        );
    }
    if (isLow) {
        return (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#FEF6E7] text-[#8F5109] border border-[#F4D9A6]">
                Low stock
            </span>
        );
    }
    return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#EDF7F1] text-[#15633B] border border-[#C5E5D2]">
            In stock
        </span>
    );
}

export function InventoryClient({ initialProducts }: { initialProducts: InventoryProductRow[] }) {
    const router = useRouter();
    const toast = useToast();
    const [products, setProducts] = useState<InventoryProductRow[]>(initialProducts);
    const [searchQuery, setSearchQuery] = useState('');
    const [stockFilters, setStockFilters] = useState<string[]>([]);
    const [categoryFilters, setCategoryFilters] = useState<string[]>([]);
    const [savingId, setSavingId] = useState<string | null>(null);

    const kpis = useMemo(() => {
        const total = products.length;
        const lowStock = products.filter(
            (p) => p.stock_quantity !== null && p.stock_quantity > 0 && p.stock_quantity < 5
        ).length;
        const outOfStock = products.filter((p) => p.stock_quantity === 0).length;
        const unavailable = products.filter((p) => !p.is_available).length;
        return { total, lowStock, outOfStock, unavailable };
    }, [products]);

    const uniqueCategories = useMemo(
        () => Array.from(new Set(products.map((p) => p.category_name))).sort(),
        [products]
    );

    const filteredProducts = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        const stockSet = new Set(stockFilters);
        const catSet = new Set(categoryFilters);

        return products.filter((product) => {
            const matchesSearch =
                !needle ||
                product.name.toLowerCase().includes(needle) ||
                product.category_name.toLowerCase().includes(needle) ||
                product.product_type.toLowerCase().includes(needle);

            if (!matchesSearch) return false;

            if (catSet.size > 0 && !catSet.has(product.category_name)) {
                return false;
            }

            if (stockSet.size === 0) return true;
            if (stockSet.has('low_stock') && product.stock_quantity !== null && product.stock_quantity < 5) {
                return true;
            }
            if (stockSet.has('out_of_stock') && product.stock_quantity === 0) {
                return true;
            }
            if (stockSet.has('unlimited') && product.stock_quantity === null) {
                return true;
            }
            if (stockSet.has('unavailable') && !product.is_available) {
                return true;
            }
            return false;
        });
    }, [products, searchQuery, stockFilters, categoryFilters]);

    const applyUpdate = async (
        productId: string,
        patch: Partial<Pick<InventoryProductRow, 'stock_quantity' | 'min_notice_days' | 'is_available'>>,
        allowUndo = true
    ) => {
        const current = products.find((p) => p.id === productId);
        if (!current) return;

        const previousValues = {
            stock_quantity: current.stock_quantity,
            min_notice_days: current.min_notice_days,
            is_available: current.is_available,
        };

        const nextState: InventoryProductRow = {
            ...current,
            ...patch,
        };

        setSavingId(productId);

        const result = await updateInventoryItem({
            productId,
            stock_quantity: nextState.stock_quantity,
            min_notice_days: nextState.min_notice_days,
            is_available: nextState.is_available,
        });

        setSavingId(null);

        if (result.error) {
            toast.error(`${current.name}: ${result.error}`);
            return;
        }

        setProducts((prev) => prev.map((p) => (p.id === productId ? nextState : p)));
        router.refresh();
        toast.success(`Saved inventory for ${current.name}.`, {
            action: allowUndo
                ? {
                      label: 'Undo',
                      onClick: async () => {
                          const revertRes = await updateInventoryItem({
                              productId,
                              ...previousValues,
                          });
                          if (revertRes.error) {
                              toast.error(`Could not undo changes for ${current.name}.`);
                              return;
                          }
                          setProducts((prev) =>
                              prev.map((p) =>
                                  p.id === productId ? { ...p, ...previousValues } : p
                              )
                          );
                          router.refresh();
                          toast.info(`Reverted inventory for ${current.name}.`);
                      },
                  }
                : undefined,
        });
    };

    const exportData = useMemo(() => {
        return filteredProducts.map((p) => ({
            Name: p.name,
            Category: p.category_name,
            Type: p.product_type,
            Price: p.base_price,
            Stock: p.stock_quantity === null ? 'Unlimited' : p.stock_quantity,
            LeadTimeDays: p.min_notice_days,
            Available: p.is_available ? 'Yes' : 'No',
        }));
    }, [filteredProducts]);

    const activeFilterCount = stockFilters.length + categoryFilters.length;

    const resetAllFilters = () => {
        setSearchQuery('');
        setStockFilters([]);
        setCategoryFilters([]);
    };

    const inventoryExportColumns = [
        { header: 'Product Name', key: 'Name', width: 32, type: 'text' as const },
        { header: 'Category', key: 'Category', width: 20, type: 'text' as const },
        { header: 'Type', key: 'Type', width: 18, type: 'text' as const },
        { header: 'Base Price (RM)', key: 'Price', width: 16, type: 'currency' as const },
        { header: 'Stock Quantity', key: 'Stock', width: 16, type: 'text' as const },
        { header: 'Notice Days', key: 'LeadTimeDays', width: 14, type: 'number' as const },
        { header: 'Available', key: 'Available', width: 12, type: 'text' as const },
    ];

    const emptySearchText = searchQuery.trim()
        ? `No results for "${searchQuery.trim()}".`
        : 'No products match the selected filter.';

    return (
        <div className="space-y-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-muted truncate">Total items</p>
                        <Package className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-2xl sm:text-[26px] leading-tight font-sans font-semibold text-ink tabular-nums mt-2">
                        {kpis.total}
                    </p>
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-muted truncate">Low stock</p>
                        <AlertTriangle className="w-4 h-4 text-[#8F5109] shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-2xl sm:text-[26px] leading-tight font-sans font-semibold text-[#8F5109] tabular-nums mt-2">
                        {kpis.lowStock}
                    </p>
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-muted truncate">Out of stock</p>
                        <XCircle className="w-4 h-4 text-[#9A2C20] shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-2xl sm:text-[26px] leading-tight font-sans font-semibold text-[#9A2C20] tabular-nums mt-2">
                        {kpis.outOfStock}
                    </p>
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink-muted truncate">Hidden</p>
                        <EyeOff className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <p className="text-2xl sm:text-[26px] leading-tight font-sans font-semibold text-ink-secondary tabular-nums mt-2">
                        {kpis.unavailable}
                    </p>
                </div>
            </div>

            <div className="md:hidden flex items-center gap-2">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    placeholder="Search inventory…"
                    className="flex-1 min-w-0"
                />
                <AdminMobileFilterMenu
                    activeCount={activeFilterCount}
                    ariaLabel="Filter inventory"
                    onReset={() => {
                        setStockFilters([]);
                        setCategoryFilters([]);
                    }}
                    groups={[
                        {
                            id: 'stock',
                            label: 'Stock status',
                            multi: true,
                            values: stockFilters,
                            allLabel: 'All',
                            options: STOCK_FILTER_OPTIONS,
                            onMultiChange: setStockFilters,
                        },
                        {
                            id: 'category',
                            label: 'Category',
                            multi: true,
                            values: categoryFilters,
                            allLabel: 'All',
                            options: uniqueCategories.map((c) => ({ label: c, value: c })),
                            onMultiChange: setCategoryFilters,
                        },
                    ]}
                />
            </div>

            <div className="hidden md:flex rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-4 justify-between items-center gap-2.5">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    placeholder="Search products, categories, or types…"
                    className="w-full"
                />

                <div className="flex items-center gap-2 shrink-0">
                    <SharedFilterDropdown
                        multi
                        allLabel="All stock levels"
                        triggerLabel="Stock"
                        options={STOCK_FILTER_OPTIONS}
                        selectedValues={stockFilters}
                        onMultiChange={setStockFilters}
                        align="start"
                        triggerIcon={<SlidersHorizontal className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <SharedFilterDropdown
                        multi
                        allLabel="All categories"
                        triggerLabel="Category"
                        options={uniqueCategories.map((c) => ({ label: c, value: c }))}
                        selectedValues={categoryFilters}
                        onMultiChange={setCategoryFilters}
                        align="start"
                        triggerIcon={<Tag className="w-3.5 h-3.5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />}
                    />
                    <ExcelExportButton
                        data={exportData}
                        columns={inventoryExportColumns}
                        filename="Inventory_Report"
                        sheetName="Inventory"
                    />
                </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="md:hidden">
                    <div className="flex items-center justify-between px-4 py-2.5 bg-admin-bg border-b border-hairline">
                        <span className="text-xs font-medium text-ink-muted tabular-nums">
                            {filteredProducts.length} item{filteredProducts.length === 1 ? '' : 's'}
                        </span>
                        <ExcelExportButton
                            data={exportData}
                            columns={inventoryExportColumns}
                            filename="Inventory_Report"
                            sheetName="Inventory"
                            iconOnly
                            ariaLabel="Export inventory report"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-45 transition-colors"
                        />
                    </div>
                    <div className="divide-y divide-hairline">
                        {filteredProducts.map((product) => {
                            const isSaving = savingId === product.id;
                            const isUnlimited = product.stock_quantity === null;
                            const isLow = !isUnlimited && (product.stock_quantity ?? 0) > 0 && (product.stock_quantity ?? 0) < 5;
                            const isOut = product.stock_quantity === 0;

                            return (
                                <div key={product.id} className="p-4 space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <Link
                                            href={`/admin/products/${product.id}/edit`}
                                            className="flex items-center gap-3 min-w-0 flex-1 group"
                                        >
                                            <div className="w-12 h-12 rounded-[10px] bg-subtle border border-hairline overflow-hidden shrink-0 relative flex items-center justify-center">
                                                {product.image_url ? (
                                                    <Image
                                                        src={product.image_url}
                                                        alt={product.name}
                                                        fill
                                                        sizes="48px"
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                                )}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-ink group-hover:text-rose transition-colors truncate">
                                                    {product.name}
                                                </p>
                                                <p className="text-xs text-ink-muted truncate mt-0.5">
                                                    {product.category_name} · {formatCurrency(product.base_price)}
                                                </p>
                                            </div>
                                        </Link>
                                        <div className="shrink-0">
                                            <StatusPill
                                                isSaving={isSaving}
                                                isAvailable={product.is_available}
                                                isOut={isOut}
                                                isLow={isLow}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-hairline">
                                        <div className="space-y-1.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-[11px] font-medium text-ink-muted">Stock</span>
                                                <button
                                                    type="button"
                                                    disabled={isSaving}
                                                    onClick={() =>
                                                        void applyUpdate(product.id, {
                                                            stock_quantity: isUnlimited ? 10 : null,
                                                        })
                                                    }
                                                    className="text-[11px] font-medium text-rose hover:underline disabled:opacity-50"
                                                >
                                                    {isUnlimited ? 'Track' : 'Unlimited'}
                                                </button>
                                            </div>

                                            {isUnlimited ? (
                                                <div className="h-9 px-2.5 rounded-[10px] bg-canvas border border-hairline inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary w-full">
                                                    <InfinityIcon className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                                                    Unlimited
                                                </div>
                                            ) : (
                                                <div className="flex items-center border border-border-strong rounded-[10px] bg-surface overflow-hidden h-9">
                                                    <button
                                                        type="button"
                                                        disabled={isSaving || (product.stock_quantity ?? 0) <= 0}
                                                        onClick={() =>
                                                            void applyUpdate(product.id, {
                                                                stock_quantity: Math.max(0, (product.stock_quantity ?? 0) - 1),
                                                            })
                                                        }
                                                        aria-label={`Decrease stock for ${product.name}`}
                                                        className="w-9 h-9 flex items-center justify-center text-ink-secondary hover:bg-subtle disabled:opacity-40"
                                                    >
                                                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                    <input
                                                        type="number"
                                                        min={0}
                                                        max={100000}
                                                        aria-label={`Stock quantity for ${product.name}`}
                                                        defaultValue={product.stock_quantity ?? 0}
                                                        key={`${product.id}-m-stock-${product.stock_quantity}`}
                                                        onBlur={(e) => {
                                                            const parsed = Number.parseInt(e.target.value, 10);
                                                            if (
                                                                Number.isFinite(parsed) &&
                                                                parsed >= 0 &&
                                                                parsed !== product.stock_quantity
                                                            ) {
                                                                void applyUpdate(product.id, { stock_quantity: parsed });
                                                            }
                                                        }}
                                                        disabled={isSaving}
                                                        className="flex-1 min-w-0 h-9 text-center text-sm font-semibold text-ink tabular-nums focus:outline-none border-x border-hairline"
                                                    />
                                                    <button
                                                        type="button"
                                                        disabled={isSaving}
                                                        onClick={() =>
                                                            void applyUpdate(product.id, {
                                                                stock_quantity: (product.stock_quantity ?? 0) + 1,
                                                            })
                                                        }
                                                        aria-label={`Increase stock for ${product.name}`}
                                                        className="w-9 h-9 flex items-center justify-center text-ink-secondary hover:bg-subtle disabled:opacity-40"
                                                    >
                                                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <span className="text-[11px] font-medium text-ink-muted inline-flex items-center gap-1">
                                                <Clock className="w-3 h-3" aria-hidden="true" />
                                                Notice (days)
                                            </span>
                                            <div className="flex items-center justify-between gap-2">
                                                <input
                                                    type="number"
                                                    min={0}
                                                    max={365}
                                                    aria-label={`Minimum notice days for ${product.name}`}
                                                    defaultValue={product.min_notice_days}
                                                    key={`${product.id}-m-notice-${product.min_notice_days}`}
                                                    disabled={isSaving}
                                                    onBlur={(e) => {
                                                        const parsed = Number.parseInt(e.target.value, 10);
                                                        if (
                                                            Number.isFinite(parsed) &&
                                                            parsed >= 0 &&
                                                            parsed <= 365 &&
                                                            parsed !== product.min_notice_days
                                                        ) {
                                                            void applyUpdate(product.id, { min_notice_days: parsed });
                                                        }
                                                    }}
                                                    className="w-16 h-9 px-2.5 text-sm font-semibold text-ink tabular-nums border border-border-strong rounded-[10px] bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose"
                                                />
                                                <button
                                                    type="button"
                                                    role="switch"
                                                    aria-checked={product.is_available}
                                                    aria-label={`Toggle availability for ${product.name}`}
                                                    disabled={isSaving}
                                                    onClick={() =>
                                                        void applyUpdate(product.id, {
                                                            is_available: !product.is_available,
                                                        })
                                                    }
                                                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 shrink-0 ${
                                                        product.is_available ? 'bg-[#15633B]' : 'bg-border-strong'
                                                    }`}
                                                >
                                                    <span
                                                        className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                                                            product.is_available ? 'translate-x-6' : 'translate-x-1'
                                                        }`}
                                                    />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}

                        {filteredProducts.length === 0 && (
                            <div className="py-12 px-4 text-center text-sm text-ink-muted space-y-2.5">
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
                                <th className="py-3 px-6 text-xs font-medium text-ink-muted">Product</th>
                                <th className="py-3 px-4 text-xs font-medium text-ink-muted">Price</th>
                                <th className="py-3 px-4 text-xs font-medium text-ink-muted">Stock level</th>
                                <th className="py-3 px-4 text-xs font-medium text-ink-muted">Min notice (days)</th>
                                <th className="py-3 px-4 text-xs font-medium text-ink-muted text-center">Available</th>
                                <th className="py-3 px-6 text-xs font-medium text-ink-muted text-right">Status</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-hairline">
                            {filteredProducts.map((product) => {
                                const isSaving = savingId === product.id;
                                const isUnlimited = product.stock_quantity === null;
                                const isLow = !isUnlimited && (product.stock_quantity ?? 0) > 0 && (product.stock_quantity ?? 0) < 5;
                                const isOut = product.stock_quantity === 0;

                                return (
                                    <tr key={product.id} className="hover:bg-admin-bg/70 transition-colors">
                                        <td className="py-4 px-6">
                                            <Link
                                                href={`/admin/products/${product.id}/edit`}
                                                className="flex items-center gap-3 group"
                                            >
                                                <div className="w-11 h-11 rounded-[10px] bg-subtle border border-hairline overflow-hidden shrink-0 relative flex items-center justify-center">
                                                    {product.image_url ? (
                                                        <Image
                                                            src={product.image_url}
                                                            alt={product.name}
                                                            fill
                                                            sizes="44px"
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-ink group-hover:text-rose transition-colors truncate">
                                                        {product.name}
                                                    </p>
                                                    <p className="text-xs text-ink-muted capitalize">
                                                        {product.category_name} · {product.product_type.replace(/_/g, ' ')}
                                                    </p>
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="py-4 px-4 text-sm font-semibold text-ink whitespace-nowrap tabular-nums">
                                            {formatCurrency(product.base_price)}
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                {isUnlimited ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-subtle text-ink-secondary text-xs font-medium">
                                                        <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                                        Unlimited
                                                    </span>
                                                ) : (
                                                    <div className="inline-flex items-center border border-border-strong rounded-[10px] bg-surface overflow-hidden">
                                                        <button
                                                            type="button"
                                                            disabled={isSaving || (product.stock_quantity ?? 0) <= 0}
                                                            onClick={() =>
                                                                void applyUpdate(product.id, {
                                                                    stock_quantity: Math.max(0, (product.stock_quantity ?? 0) - 1),
                                                                })
                                                            }
                                                            aria-label={`Decrease stock for ${product.name}`}
                                                            className="w-8 h-8 flex items-center justify-center text-ink-secondary hover:bg-subtle disabled:opacity-40"
                                                        >
                                                            <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                        <input
                                                            type="number"
                                                            min={0}
                                                            max={100000}
                                                            aria-label={`Stock quantity for ${product.name}`}
                                                            defaultValue={product.stock_quantity ?? 0}
                                                            key={`${product.id}-stock-${product.stock_quantity}`}
                                                            onBlur={(e) => {
                                                                const parsed = Number.parseInt(e.target.value, 10);
                                                                if (
                                                                    Number.isFinite(parsed) &&
                                                                    parsed >= 0 &&
                                                                    parsed !== product.stock_quantity
                                                                ) {
                                                                    void applyUpdate(product.id, { stock_quantity: parsed });
                                                                }
                                                            }}
                                                            disabled={isSaving}
                                                            className="w-14 h-8 text-center text-sm font-semibold text-ink tabular-nums focus:outline-none border-x border-hairline"
                                                        />
                                                        <button
                                                            type="button"
                                                            disabled={isSaving}
                                                            onClick={() =>
                                                                void applyUpdate(product.id, {
                                                                    stock_quantity: (product.stock_quantity ?? 0) + 1,
                                                                })
                                                            }
                                                            aria-label={`Increase stock for ${product.name}`}
                                                            className="w-8 h-8 flex items-center justify-center text-ink-secondary hover:bg-subtle disabled:opacity-40"
                                                        >
                                                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={isSaving}
                                                    onClick={() =>
                                                        void applyUpdate(product.id, {
                                                            stock_quantity: isUnlimited ? 10 : null,
                                                        })
                                                    }
                                                    className="text-xs font-medium text-rose hover:underline disabled:opacity-50"
                                                >
                                                    {isUnlimited ? 'Track stock' : 'Set unlimited'}
                                                </button>
                                            </div>
                                        </td>
                                        <td className="py-4 px-4">
                                            <input
                                                type="number"
                                                min={0}
                                                max={365}
                                                aria-label={`Minimum notice days for ${product.name}`}
                                                defaultValue={product.min_notice_days}
                                                key={`${product.id}-notice-${product.min_notice_days}`}
                                                disabled={isSaving}
                                                onBlur={(e) => {
                                                    const parsed = Number.parseInt(e.target.value, 10);
                                                    if (
                                                        Number.isFinite(parsed) &&
                                                        parsed >= 0 &&
                                                        parsed <= 365 &&
                                                        parsed !== product.min_notice_days
                                                    ) {
                                                        void applyUpdate(product.id, { min_notice_days: parsed });
                                                    }
                                                }}
                                                className="w-20 h-9 px-2.5 text-sm font-semibold text-ink tabular-nums border border-border-strong rounded-[10px] bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose"
                                            />
                                        </td>
                                        <td className="py-4 px-4 text-center">
                                            <button
                                                type="button"
                                                role="switch"
                                                aria-checked={product.is_available}
                                                aria-label={`Toggle availability for ${product.name}`}
                                                disabled={isSaving}
                                                onClick={() =>
                                                    void applyUpdate(product.id, {
                                                        is_available: !product.is_available,
                                                    })
                                                }
                                                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors disabled:opacity-50 ${
                                                    product.is_available ? 'bg-[#15633B]' : 'bg-border-strong'
                                                }`}
                                            >
                                                <span
                                                    className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                                                        product.is_available ? 'translate-x-6' : 'translate-x-1'
                                                    }`}
                                                />
                                            </button>
                                        </td>
                                        <td className="py-4 px-6 text-right whitespace-nowrap">
                                            <StatusPill
                                                isSaving={isSaving}
                                                isAvailable={product.is_available}
                                                isOut={isOut}
                                                isLow={isLow}
                                            />
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredProducts.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-sm text-ink-muted">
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
            </div>
        </div>
    );
}
