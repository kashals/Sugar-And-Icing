'use client';

import { useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Check, Infinity as InfinityIcon, Loader2, Minus, Package, Plus, XCircle } from 'lucide-react';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import { formatCurrency } from '@/lib/utils';
import { ExcelExportButton } from '../../_components/ExcelExportButton';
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

type StockFilter = 'all' | 'low_stock' | 'out_of_stock' | 'unlimited' | 'unavailable';

const FILTER_OPTIONS: { label: string; value: StockFilter }[] = [
    { label: 'All Products', value: 'all' },
    { label: 'Low Stock (< 5)', value: 'low_stock' },
    { label: 'Out of Stock (0)', value: 'out_of_stock' },
    { label: 'Unlimited Stock', value: 'unlimited' },
    { label: 'Unavailable', value: 'unavailable' },
];

export function InventoryClient({ initialProducts }: { initialProducts: InventoryProductRow[] }) {
    const router = useRouter();
    const [products, setProducts] = useState<InventoryProductRow[]>(initialProducts);
    const [searchQuery, setSearchQuery] = useState('');
    const [stockFilter, setStockFilter] = useState<StockFilter>('all');
    const [savingId, setSavingId] = useState<string | null>(null);
    const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

    const kpis = useMemo(() => {
        const total = products.length;
        const lowStock = products.filter(
            (p) => p.stock_quantity !== null && p.stock_quantity > 0 && p.stock_quantity < 5
        ).length;
        const outOfStock = products.filter((p) => p.stock_quantity === 0).length;
        const unavailable = products.filter((p) => !p.is_available).length;
        return { total, lowStock, outOfStock, unavailable };
    }, [products]);

    const filteredProducts = useMemo(() => {
        const needle = searchQuery.trim().toLowerCase();
        return products.filter((product) => {
            const matchesSearch =
                !needle ||
                product.name.toLowerCase().includes(needle) ||
                product.category_name.toLowerCase().includes(needle) ||
                product.product_type.toLowerCase().includes(needle);

            if (!matchesSearch) return false;

            if (stockFilter === 'low_stock') {
                return product.stock_quantity !== null && product.stock_quantity < 5;
            }
            if (stockFilter === 'out_of_stock') {
                return product.stock_quantity === 0;
            }
            if (stockFilter === 'unlimited') {
                return product.stock_quantity === null;
            }
            if (stockFilter === 'unavailable') {
                return !product.is_available;
            }
            return true;
        });
    }, [products, searchQuery, stockFilter]);

    const applyUpdate = async (
        productId: string,
        patch: Partial<Pick<InventoryProductRow, 'stock_quantity' | 'min_notice_days' | 'is_available'>>
    ) => {
        const current = products.find((p) => p.id === productId);
        if (!current) return;

        const nextState: InventoryProductRow = {
            ...current,
            ...patch,
        };

        setSavingId(productId);
        setFeedback(null);

        const result = await updateInventoryItem({
            productId,
            stock_quantity: nextState.stock_quantity,
            min_notice_days: nextState.min_notice_days,
            is_available: nextState.is_available,
        });

        setSavingId(null);

        if (result.error) {
            setFeedback({ type: 'error', message: `${current.name}: ${result.error}` });
            return;
        }

        setProducts((prev) => prev.map((p) => (p.id === productId ? nextState : p)));
        setFeedback({ type: 'success', message: `Saved inventory settings for ${current.name}.` });
        router.refresh();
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

    const activeFilterLabel =
        FILTER_OPTIONS.find((opt) => opt.value === stockFilter)?.label ?? 'All Products';

    return (
        <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-neutral-500">Total Products</p>
                        <p className="text-3xl font-serif font-bold text-sai-charcoal mt-1">{kpis.total}</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-neutral-100 text-sai-charcoal flex items-center justify-center">
                        <Package className="w-5 h-5" aria-hidden="true" />
                    </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-neutral-500">Low Stock (&lt; 5)</p>
                        <p className="text-3xl font-serif font-bold text-amber-700 mt-1">{kpis.lowStock}</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                    </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-neutral-500">Out of Stock (0)</p>
                        <p className="text-3xl font-serif font-bold text-red-700 mt-1">{kpis.outOfStock}</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 flex items-center justify-center">
                        <XCircle className="w-5 h-5" aria-hidden="true" />
                    </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-5 flex items-center justify-between">
                    <div>
                        <p className="text-xs font-semibold text-neutral-500">Unavailable</p>
                        <p className="text-3xl font-serif font-bold text-neutral-700 mt-1">{kpis.unavailable}</p>
                    </div>
                    <div className="w-11 h-11 rounded-xl bg-neutral-100 text-neutral-600 flex items-center justify-center">
                        <Check className="w-5 h-5" aria-hidden="true" />
                    </div>
                </div>
            </div>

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
                        className="text-xs font-semibold underline underline-offset-2"
                    >
                        Dismiss
                    </button>
                </div>
            )}

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={setSearchQuery}
                    placeholder="Search products, categories, or types..."
                    className="w-full"
                />

                <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto">
                    <SharedFilterDropdown
                        options={FILTER_OPTIONS}
                        activeValue={stockFilter}
                        onFilterChange={(val) => setStockFilter(val as StockFilter)}
                        triggerLabel={activeFilterLabel}
                        triggerIcon={null}
                    />
                    <ExcelExportButton
                        data={exportData}
                        columns={[
                            { header: 'Product Name', key: 'Name', width: 32, type: 'text' },
                            { header: 'Category', key: 'Category', width: 20, type: 'text' },
                            { header: 'Type', key: 'Type', width: 18, type: 'text' },
                            { header: 'Base Price (RM)', key: 'Price', width: 16, type: 'currency' },
                            { header: 'Stock Quantity', key: 'Stock', width: 16, type: 'text' },
                            { header: 'Notice Days', key: 'LeadTimeDays', width: 14, type: 'number' },
                            { header: 'Available', key: 'Available', width: 12, type: 'text' },
                        ]}
                        filename="Inventory_Report"
                        sheetName="Inventory"
                    />
                </div>
            </div>

            <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[820px]">
                        <thead>
                            <tr className="border-b border-neutral-100 bg-neutral-50/60">
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest">
                                    Product
                                </th>
                                <th className="py-4 px-4 text-[11px] font-bold text-neutral-500 uppercase tracking-widest">
                                    Price
                                </th>
                                <th className="py-4 px-4 text-[11px] font-bold text-neutral-500 uppercase tracking-widest">
                                    Stock Level
                                </th>
                                <th className="py-4 px-4 text-[11px] font-bold text-neutral-500 uppercase tracking-widest">
                                    Min Notice (Days)
                                </th>
                                <th className="py-4 px-4 text-[11px] font-bold text-neutral-500 uppercase tracking-widest text-center">
                                    Available
                                </th>
                                <th className="py-4 px-6 text-[11px] font-bold text-neutral-500 uppercase tracking-widest text-right">
                                    Status
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100">
                            {filteredProducts.map((product) => {
                                const isSaving = savingId === product.id;
                                const isUnlimited = product.stock_quantity === null;
                                const isLow = !isUnlimited && (product.stock_quantity ?? 0) > 0 && (product.stock_quantity ?? 0) < 5;
                                const isOut = product.stock_quantity === 0;

                                return (
                                    <tr key={product.id} className="hover:bg-neutral-50/50 transition-colors">
                                        <td className="py-4 px-6">
                                            <Link
                                                href={`/admin/products/${product.id}/edit`}
                                                className="flex items-center gap-3 group"
                                            >
                                                <div className="w-11 h-11 rounded-lg bg-neutral-100 overflow-hidden shrink-0 relative flex items-center justify-center">
                                                    {product.image_url ? (
                                                        <Image
                                                            src={product.image_url}
                                                            alt={product.name}
                                                            fill
                                                            className="object-cover"
                                                        />
                                                    ) : (
                                                        <Package className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-bold text-sai-charcoal group-hover:text-sai-pink-dark truncate">
                                                        {product.name}
                                                    </p>
                                                    <p className="text-xs text-neutral-500 capitalize">
                                                        {product.category_name} / {product.product_type.replace(/_/g, ' ')}
                                                    </p>
                                                </div>
                                            </Link>
                                        </td>
                                        <td className="py-4 px-4 text-sm font-semibold text-sai-charcoal whitespace-nowrap">
                                            {formatCurrency(product.base_price)}
                                        </td>
                                        <td className="py-4 px-4">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                {isUnlimited ? (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-neutral-100 text-neutral-700 text-xs font-semibold">
                                                        <InfinityIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                                        Unlimited
                                                    </span>
                                                ) : (
                                                    <div className="inline-flex items-center border border-neutral-200 rounded-lg bg-white overflow-hidden">
                                                        <button
                                                            type="button"
                                                            disabled={isSaving || (product.stock_quantity ?? 0) <= 0}
                                                            onClick={() =>
                                                                void applyUpdate(product.id, {
                                                                    stock_quantity: Math.max(0, (product.stock_quantity ?? 0) - 1),
                                                                })
                                                            }
                                                            aria-label={`Decrease stock for ${product.name}`}
                                                            className="w-8 h-8 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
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
                                                            className="w-14 h-8 text-center text-sm font-bold text-sai-charcoal focus:outline-none border-x border-neutral-200"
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
                                                            className="w-8 h-8 flex items-center justify-center text-neutral-600 hover:bg-neutral-100 disabled:opacity-40"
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
                                                    className="text-xs font-semibold text-sai-pink-dark hover:underline disabled:opacity-50"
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
                                                className="w-20 h-9 px-2.5 text-sm font-semibold text-sai-charcoal border border-neutral-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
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
                                                    product.is_available ? 'bg-emerald-600' : 'bg-neutral-300'
                                                }`}
                                            >
                                                <span
                                                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                                        product.is_available ? 'translate-x-6' : 'translate-x-1'
                                                    }`}
                                                />
                                            </button>
                                        </td>
                                        <td className="py-4 px-6 text-right whitespace-nowrap">
                                            {isSaving ? (
                                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-500">
                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                                    Saving
                                                </span>
                                            ) : !product.is_available ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-neutral-100 text-neutral-700 border border-neutral-200">
                                                    Hidden
                                                </span>
                                            ) : isOut ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-red-50 text-red-800 border border-red-200">
                                                    Out of Stock
                                                </span>
                                            ) : isLow ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
                                                    Low Stock
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                                                    In Stock
                                                </span>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                            {filteredProducts.length === 0 && (
                                <tr>
                                    <td colSpan={6} className="py-12 text-center text-sm text-neutral-500">
                                        No products match the selected filter.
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
