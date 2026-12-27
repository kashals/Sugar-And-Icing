'use client';

import { useState, useTransition, useEffect, useCallback } from 'react';
import { Plus, Pencil, Trash2, X, Check, Loader2, ChevronDown, AlertCircle, Scale, Cake, CupSoda, Cookie, Leaf } from 'lucide-react';
import { addProductOption, updateProductOption, deleteProductOption, getProductOptions } from '../_actions';
import { cn } from '@/lib/utils';
import AlertModal from '@/app/components/AlertModal';

const CATEGORY_CONFIG = {
    size: { label: 'Sizes / Weights', description: 'Weight and serving options', icon: Scale },
    base: { label: 'Base Flavors', description: 'Main flavor of the product', icon: Cake },
    frosting: { label: 'Frostings', description: 'Frosting and icing options', icon: CupSoda },
    topping: { label: 'Toppings', description: 'Add-on toppings', icon: Cookie },
    dietary: { label: 'Dietary Options', description: 'Dietary modifications', icon: Leaf },
} as const;

type OptionCategory = keyof typeof CATEGORY_CONFIG;

interface ProductOptionRow {
    id: string;
    product_type: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
    description: string | null;
}

export default function ProductOptionsManager({ productType }: { productType: string }) {
    const [options, setOptions] = useState<ProductOptionRow[]>([]);
    const [loading, setLoading] = useState(true);
    const [isPending, startTransition] = useTransition();

    const [addingTo, setAddingTo] = useState<OptionCategory | null>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

    const [formName, setFormName] = useState('');
    const [formPrice, setFormPrice] = useState('0');
    const [formPremium, setFormPremium] = useState(false);
    const [formDescription, setFormDescription] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [collapsed, setCollapsed] = useState<Set<OptionCategory>>(new Set());

    const loadOptions = useCallback(async () => {
        if (!productType.trim()) {
            setOptions([]);
            setLoading(false);
            return;
        }
        const data = await getProductOptions(productType);
        setOptions(data);
        setLoading(false);
    }, [productType]);

    useEffect(() => {
        let active = true;
        async function fetchInitial() {
            if (!productType.trim()) {
                if (active) {
                    setOptions([]);
                    setLoading(false);
                }
                return;
            }
            const data = await getProductOptions(productType);
            if (active) {
                setOptions(data);
                setLoading(false);
            }
        }
        void fetchInitial();
        return () => {
            active = false;
        };
    }, [productType]);

    function resetForm() {
        setFormName('');
        setFormPrice('0');
        setFormPremium(false);
        setFormDescription('');
        setAddingTo(null);
        setEditingId(null);
    }

    function startEdit(opt: ProductOptionRow) {
        setEditingId(opt.id);
        setFormName(opt.option_name);
        setFormPrice(String(opt.price_modifier ?? 0));
        setFormPremium(Boolean(opt.is_premium));
        setFormDescription(opt.description ?? '');
        setAddingTo(null);
    }

    function startAdd(category: OptionCategory) {
        setAddingTo(category);
        setFormName('');
        setFormPrice('0');
        setFormPremium(false);
        setFormDescription('');
        setEditingId(null);
    }

    function handleSaveAdd() {
        if (!addingTo || !formName.trim()) return;
        setError(null);
        startTransition(async () => {
            const result = await addProductOption(
                productType,
                addingTo,
                formName.trim(),
                parseFloat(formPrice) || 0,
                formPremium,
                formDescription.trim() || undefined
            );
            if (result?.error) {
                setError(result.error);
            } else {
                await loadOptions();
                resetForm();
            }
        });
    }

    function handleSaveEdit() {
        if (!editingId || !formName.trim()) return;
        setError(null);
        startTransition(async () => {
            const result = await updateProductOption(
                editingId,
                formName.trim(),
                parseFloat(formPrice) || 0,
                formPremium,
                formDescription.trim() || undefined
            );
            if (result?.error) {
                setError(result.error);
            } else {
                await loadOptions();
                resetForm();
            }
        });
    }

    async function confirmDelete(): Promise<boolean> {
        if (!deleteTargetId) return true;
        setError(null);
        const result = await deleteProductOption(deleteTargetId);
        if (result?.error) {
            setError(result.error);
            return false;
        }
        await loadOptions();
        setDeleteTargetId(null);
        return true;
    }

    function toggleCollapse(cat: OptionCategory) {
        setCollapsed((prev) => {
            const next = new Set(prev);
            if (next.has(cat)) next.delete(cat);
            else next.add(cat);
            return next;
        });
    }

    const categorizedOptions = (Object.keys(CATEGORY_CONFIG) as OptionCategory[]).map((cat) => ({
        category: cat,
        config: CATEGORY_CONFIG[cat],
        items: options.filter((o) => o.option_category === cat),
    }));

    if (loading) {
        return (
            <div className="bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm">
                <h3 className="text-lg font-bold text-sai-charcoal mb-6 border-b border-neutral-100 pb-4">
                    Customization Options
                </h3>
                <div className="flex items-center justify-center py-10 text-neutral-500 text-sm">
                    <Loader2 className="w-5 h-5 animate-spin mr-2" aria-hidden="true" />
                    Loading options...
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm">
            <div className="mb-6 border-b border-neutral-100 pb-4">
                <h3 className="text-lg font-bold text-sai-charcoal">Customization Options</h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                    Shared across all <span className="font-semibold text-sai-charcoal">{productType}</span> products.
                </p>
            </div>

            {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2" role="alert">
                    <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-xs text-red-700 flex-1">{error}</p>
                    <button type="button" aria-label="Dismiss error" onClick={() => setError(null)} className="text-red-500 hover:text-red-700">
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                </div>
            )}

            <div className="space-y-3">
                {categorizedOptions.map(({ category, config, items }) => {
                    const isCollapsed = collapsed.has(category);
                    const Icon = config.icon;

                    return (
                        <div key={category} className="border border-neutral-200 rounded-xl overflow-hidden">
                            <button
                                type="button"
                                onClick={() => toggleCollapse(category)}
                                className="w-full min-h-[44px] flex items-center justify-between px-4 py-3 bg-neutral-50 hover:bg-neutral-100/70 transition-colors"
                            >
                                <div className="flex items-center gap-2.5">
                                    <Icon className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                                    <span className="text-sm font-bold text-sai-charcoal">{config.label}</span>
                                    <span className="text-[11px] font-semibold text-neutral-600 bg-neutral-200/70 px-2 py-0.5 rounded-full">
                                        {items.length}
                                    </span>
                                </div>
                                <ChevronDown
                                    className={cn('w-4 h-4 text-neutral-500 transition-transform', !isCollapsed && 'rotate-180')}
                                    aria-hidden="true"
                                />
                            </button>

                            {!isCollapsed && (
                                <div className="px-4 py-3 space-y-2 bg-white">
                                    {items.length === 0 && addingTo !== category && (
                                        <p className="text-xs text-neutral-500 py-2">No {config.label.toLowerCase()} configured yet.</p>
                                    )}

                                    {items.map((opt) => (
                                        <div key={opt.id}>
                                            {editingId === opt.id ? (
                                                <div className="flex flex-wrap items-center gap-2 p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg">
                                                    <input
                                                        type="text"
                                                        value={formName}
                                                        onChange={(e) => setFormName(e.target.value)}
                                                        maxLength={60}
                                                        aria-label="Option name"
                                                        className="flex-1 min-w-[140px] h-9 px-3 text-sm rounded-lg border border-neutral-300 bg-white focus:border-sai-pink-dark outline-none"
                                                        placeholder="Option name"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={formDescription}
                                                        onChange={(e) => setFormDescription(e.target.value)}
                                                        maxLength={200}
                                                        aria-label="Option description"
                                                        className="flex-1 min-w-[140px] h-9 px-3 text-sm rounded-lg border border-neutral-300 bg-white focus:border-sai-pink-dark outline-none"
                                                        placeholder="Description (optional)"
                                                    />
                                                    <div className="flex items-center gap-1 bg-white border border-neutral-300 rounded-lg px-2 h-9">
                                                        <span className="text-[11px] text-neutral-500">RM</span>
                                                        <input
                                                            type="number"
                                                            value={formPrice}
                                                            onChange={(e) => setFormPrice(e.target.value)}
                                                            step="0.50"
                                                            min="0"
                                                            aria-label="Price modifier"
                                                            className="w-16 text-sm font-medium text-center bg-transparent focus:outline-none"
                                                        />
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => setFormPremium((p) => !p)}
                                                        className={cn(
                                                            'h-9 px-2.5 rounded-lg text-[11px] font-bold border transition-colors',
                                                            formPremium
                                                                ? 'bg-sai-pink-light border-sai-pink-dark text-sai-pink-dark'
                                                                : 'bg-white border-neutral-300 text-neutral-600'
                                                        )}
                                                    >
                                                        Premium
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={handleSaveEdit}
                                                        aria-label="Save option"
                                                        disabled={isPending || !formName.trim()}
                                                        className="h-9 w-9 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center disabled:opacity-50"
                                                    >
                                                        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={resetForm}
                                                        aria-label="Cancel edit"
                                                        className="h-9 w-9 rounded-lg bg-neutral-200 text-neutral-700 hover:bg-neutral-300 flex items-center justify-center"
                                                    >
                                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            ) : (
                                                <div className="flex items-center justify-between p-2 rounded-lg hover:bg-neutral-50 transition-colors group">
                                                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                                                        <span className="text-sm font-medium text-sai-charcoal">{opt.option_name}</span>
                                                        {opt.description && (
                                                            <span className="text-xs text-neutral-500">({opt.description})</span>
                                                        )}
                                                        {opt.is_premium && (
                                                            <span className="text-[10px] font-bold text-sai-pink-dark bg-sai-pink-light px-1.5 py-0.5 rounded">
                                                                PREMIUM
                                                            </span>
                                                        )}
                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                            <span className="text-[11px] font-semibold text-emerald-700">
                                                                +RM {(opt.price_modifier ?? 0).toFixed(2)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity shrink-0">
                                                        <button
                                                            type="button"
                                                            aria-label={`Edit ${opt.option_name}`}
                                                            onClick={() => startEdit(opt)}
                                                            className="h-8 w-8 rounded-md text-neutral-500 hover:text-sai-charcoal hover:bg-neutral-100 flex items-center justify-center"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            aria-label={`Delete ${opt.option_name}`}
                                                            onClick={() => setDeleteTargetId(opt.id)}
                                                            className="h-8 w-8 rounded-md text-neutral-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    {addingTo === category ? (
                                        <div className="flex flex-wrap items-center gap-2 p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg">
                                            <input
                                                type="text"
                                                value={formName}
                                                onChange={(e) => setFormName(e.target.value)}
                                                maxLength={60}
                                                aria-label="New option name"
                                                className="flex-1 min-w-[140px] h-9 px-3 text-sm rounded-lg border border-neutral-300 bg-white focus:border-sai-pink-dark outline-none"
                                                placeholder="Option name"
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        handleSaveAdd();
                                                    }
                                                }}
                                            />
                                            <input
                                                type="text"
                                                value={formDescription}
                                                onChange={(e) => setFormDescription(e.target.value)}
                                                maxLength={200}
                                                aria-label="New option description"
                                                className="flex-1 min-w-[140px] h-9 px-3 text-sm rounded-lg border border-neutral-300 bg-white focus:border-sai-pink-dark outline-none"
                                                placeholder="Description (optional)"
                                            />
                                            <div className="flex items-center gap-1 bg-white border border-neutral-300 rounded-lg px-2 h-9">
                                                <span className="text-[11px] text-neutral-500">RM</span>
                                                <input
                                                    type="number"
                                                    value={formPrice}
                                                    onChange={(e) => setFormPrice(e.target.value)}
                                                    step="0.50"
                                                    min="0"
                                                    aria-label="Price modifier"
                                                    className="w-16 text-sm font-medium text-center bg-transparent focus:outline-none"
                                                />
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => setFormPremium((p) => !p)}
                                                className={cn(
                                                    'h-9 px-2.5 rounded-lg text-[11px] font-bold border transition-colors',
                                                    formPremium
                                                        ? 'bg-sai-pink-light border-sai-pink-dark text-sai-pink-dark'
                                                        : 'bg-white border-neutral-300 text-neutral-600'
                                                )}
                                            >
                                                Premium
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleSaveAdd}
                                                aria-label="Add option"
                                                disabled={isPending || !formName.trim()}
                                                className="h-9 w-9 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center justify-center disabled:opacity-50"
                                            >
                                                {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={resetForm}
                                                aria-label="Cancel add"
                                                className="h-9 w-9 rounded-lg bg-neutral-200 text-neutral-700 hover:bg-neutral-300 flex items-center justify-center"
                                            >
                                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => startAdd(category)}
                                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-sai-pink-dark transition-colors py-1.5 min-h-[36px]"
                                        >
                                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                            Add option
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>

            <AlertModal
                isOpen={Boolean(deleteTargetId)}
                onClose={() => setDeleteTargetId(null)}
                title="Delete Option?"
                message="Remove this customization option for all products of this type?"
                type="delete"
                confirmText="Delete"
                onConfirm={confirmDelete}
            />
        </div>
    );
}
