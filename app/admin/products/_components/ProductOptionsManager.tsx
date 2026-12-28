'use client';

import { useState, useTransition, useEffect, useCallback, useRef } from 'react';
import {
    Plus,
    Pencil,
    Trash2,
    X,
    Check,
    Loader2,
    ChevronDown,
    AlertCircle,
    Scale,
    Cake,
    CupSoda,
    Cookie,
    Leaf,
} from 'lucide-react';
import {
    addProductOption,
    updateProductOption,
    deleteProductOption,
    getProductOptions,
} from '../_actions';
import { cn } from '@/lib/utils';
import { PRODUCT_LIMITS, sanitizeCurrencyInput } from '@/lib/input-guards';
import AlertModal from '@/app/components/AlertModal';

const CATEGORY_CONFIG = {
    size: { label: 'Sizes and weights', description: 'Weight and serving choices', icon: Scale },
    base: { label: 'Flavors', description: 'Main cake or treat flavor', icon: Cake },
    frosting: { label: 'Frostings', description: 'Frosting and icing choices', icon: CupSoda },
    topping: { label: 'Toppings', description: 'Optional extra toppings', icon: Cookie },
    dietary: { label: 'Dietary choices', description: 'Eggless, nut-free, or other needs', icon: Leaf },
} as const;

type OptionCategory = keyof typeof CATEGORY_CONFIG;

const FRIENDLY_TYPE_NAMES: Record<string, string> = {
    cake: 'Custom Cakes',
    cupcake: 'Standard Cupcakes',
    cupcake_basic: 'Basic Cupcakes',
    cupcake_premium: 'Premium Cupcakes',
    brownie: 'Brownies',
    fruitcake: 'Fruitcakes',
    bread: 'Breads & Loaves',
    other: 'Other Treats',
};

function formatFriendlyType(raw: string): string {
    const key = raw.trim().toLowerCase();
    if (!key) return 'this treat type';
    if (FRIENDLY_TYPE_NAMES[key]) return FRIENDLY_TYPE_NAMES[key];
    return key
        .split('_')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
}

interface ProductOptionRow {
    id: string;
    product_type: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
    description: string | null;
}

interface ProductOptionsManagerProps {
    productType: string;
    onCountChange?: (productType: string, count: number) => void;
}

const ROW_INPUT_CLASS =
    'h-9 px-3 text-sm rounded-lg border border-border-strong bg-surface focus:border-ink focus-visible:outline-none text-ink placeholder:text-ink-muted';

export default function ProductOptionsManager({
    productType,
    onCountChange,
}: ProductOptionsManagerProps) {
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
    const [expanded, setExpanded] = useState<Set<OptionCategory>>(new Set());

    const onCountChangeRef = useRef(onCountChange);
    useEffect(() => {
        onCountChangeRef.current = onCountChange;
    }, [onCountChange]);

    const applyInitialExpanded = (rows: ProductOptionRow[]) => {
        const withItems = new Set<OptionCategory>();
        for (const row of rows) {
            if (row.option_category in CATEGORY_CONFIG) {
                withItems.add(row.option_category as OptionCategory);
            }
        }
        setExpanded(withItems);
    };

    const loadOptions = useCallback(async () => {
        if (!productType.trim()) {
            setOptions([]);
            setLoading(false);
            return;
        }
        const data = await getProductOptions(productType);
        setOptions(data);
        setLoading(false);
        onCountChangeRef.current?.(productType, data.length);
    }, [productType]);

    useEffect(() => {
        let active = true;
        async function fetchInitial() {
            setLoading(true);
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
                applyInitialExpanded(data);
                setLoading(false);
                onCountChangeRef.current?.(productType, data.length);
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
        setExpanded((prev) => new Set(prev).add(category));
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
                Number(formPrice) || 0,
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
                Number(formPrice) || 0,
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

    function toggleExpand(cat: OptionCategory) {
        setExpanded((prev) => {
            const next = new Set(prev);
            if (next.has(cat)) next.delete(cat);
            else next.add(cat);
            return next;
        });
    }

    const friendlyType = formatFriendlyType(productType);
    const categorizedOptions = (Object.keys(CATEGORY_CONFIG) as OptionCategory[]).map((cat) => ({
        category: cat,
        config: CATEGORY_CONFIG[cat],
        items: options.filter((o) => o.option_category === cat),
    }));

    const renderInlineForm = (mode: 'add' | 'edit') => (
        <div className="p-3 bg-canvas/80 border border-hairline rounded-xl space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value.slice(0, PRODUCT_LIMITS.OPTION_NAME_MAX))}
                    maxLength={PRODUCT_LIMITS.OPTION_NAME_MAX}
                    aria-label={mode === 'add' ? 'New choice name' : 'Choice name'}
                    className={ROW_INPUT_CLASS}
                    placeholder="Choice name (e.g. Belgian Chocolate)"
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (mode === 'add') handleSaveAdd();
                            else handleSaveEdit();
                        }
                    }}
                />
                <input
                    type="text"
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value.slice(0, PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX))}
                    maxLength={PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX}
                    aria-label={mode === 'add' ? 'New choice note' : 'Choice note'}
                    className={ROW_INPUT_CLASS}
                    placeholder="Short note (optional)"
                />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                    <div className="flex items-center gap-1.5 bg-surface border border-border-strong rounded-lg px-2.5 h-9">
                        <span className="text-xs text-ink-muted">+RM</span>
                        <input
                            type="text"
                            inputMode="decimal"
                            value={formPrice}
                            onChange={(e) =>
                                setFormPrice(
                                    sanitizeCurrencyInput(e.target.value, PRODUCT_LIMITS.OPTION_PRICE_MAX)
                                )
                            }
                            aria-label="Extra charge in RM"
                            placeholder="0.00"
                            className="w-20 text-sm font-medium text-ink tabular-nums bg-transparent focus:outline-none"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={() => setFormPremium((p) => !p)}
                        aria-pressed={formPremium}
                        className={cn(
                            'h-9 px-3 rounded-lg text-xs font-medium border transition-colors',
                            formPremium
                                ? 'bg-blush border-rose/30 text-rose'
                                : 'bg-surface border-border-strong text-ink-secondary hover:text-ink'
                        )}
                    >
                        Premium
                    </button>
                </div>

                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={resetForm}
                        className="h-9 px-3 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={mode === 'add' ? handleSaveAdd : handleSaveEdit}
                        disabled={isPending || !formName.trim()}
                        className="h-9 px-3.5 rounded-lg bg-ink text-canvas text-xs font-medium hover:bg-ink/90 inline-flex items-center gap-1.5 disabled:opacity-50 transition-colors"
                    >
                        {isPending ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        Save
                    </button>
                </div>
            </div>
        </div>
    );

    if (loading) {
        return (
            <section className="bg-surface p-5 sm:p-6 rounded-2xl border border-hairline">
                <div className="pb-3 border-b border-hairline mb-4">
                    <h2 className="text-base font-semibold text-ink">Customer choices and add-ons</h2>
                </div>
                <div className="flex items-center justify-center py-6 text-ink-muted text-sm">
                    <Loader2 className="w-4 h-4 animate-spin mr-2" aria-hidden="true" />
                    Loading choices for {friendlyType}...
                </div>
            </section>
        );
    }

    return (
        <section className="bg-surface p-5 sm:p-6 rounded-2xl border border-hairline">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-hairline mb-4">
                <div>
                    <h2 className="text-base font-semibold text-ink">Customer choices and add-ons</h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                        Flavors, frostings, and toppings shown to customers for all{' '}
                        <span className="font-medium text-ink-secondary">{friendlyType}</span> items.
                    </p>
                </div>
                <span className="text-xs font-medium text-ink-secondary bg-canvas border border-hairline px-2.5 py-1 rounded-full w-fit tabular-nums">
                    {options.length} {options.length === 1 ? 'choice' : 'choices'}
                </span>
            </div>

            {productType === 'cake' && options.length === 0 && (
                <div className="mb-4 p-3.5 rounded-xl bg-canvas/80 border border-hairline text-xs text-ink-secondary leading-relaxed">
                    Standard cake flavors and sizes are active automatically. Add any extra choices below if needed.
                </div>
            )}

            {error && (
                <div
                    className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2"
                    role="alert"
                >
                    <AlertCircle className="w-4 h-4 text-red-700 mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-xs text-red-800 flex-1">{error}</p>
                    <button
                        type="button"
                        aria-label="Dismiss error"
                        onClick={() => setError(null)}
                        className="text-red-600 hover:text-red-800"
                    >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                </div>
            )}

            <div className="space-y-2.5">
                {categorizedOptions.map(({ category, config, items }) => {
                    const isOpen = expanded.has(category);
                    const Icon = config.icon;

                    return (
                        <div
                            key={category}
                            className="border border-hairline rounded-xl overflow-hidden"
                        >
                            <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => toggleExpand(category)}
                                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 bg-canvas/60 hover:bg-canvas transition-colors"
                            >
                                <div className="flex items-center gap-2.5 min-w-0">
                                    <Icon className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                    <span className="text-sm font-medium text-ink truncate">
                                        {config.label}
                                    </span>
                                    <span className="text-[11px] font-medium text-ink-secondary bg-surface border border-hairline px-2 py-0.5 rounded-full tabular-nums">
                                        {items.length}
                                    </span>
                                </div>
                                <ChevronDown
                                    className={cn(
                                        'w-4 h-4 text-ink-muted transition-transform shrink-0',
                                        isOpen && 'rotate-180'
                                    )}
                                    aria-hidden="true"
                                />
                            </button>

                            {isOpen && (
                                <div className="px-4 py-3 space-y-2 bg-surface">
                                    {items.length === 0 && addingTo !== category && (
                                        <p className="text-xs text-ink-muted py-1">
                                            No {config.label.toLowerCase()} added yet.
                                        </p>
                                    )}

                                    {items.map((opt) => (
                                        <div key={opt.id}>
                                            {editingId === opt.id ? (
                                                renderInlineForm('edit')
                                            ) : (
                                                <div className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg hover:bg-canvas/60 transition-colors group">
                                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                                                        <span className="text-sm font-medium text-ink break-words">
                                                            {opt.option_name}
                                                        </span>
                                                        {opt.description && (
                                                            <span className="text-xs text-ink-muted break-words">
                                                                ({opt.description})
                                                            </span>
                                                        )}
                                                        {opt.is_premium && (
                                                            <span className="text-[11px] font-medium text-rose bg-blush border border-rose/20 px-1.5 py-0.5 rounded-md">
                                                                Premium
                                                            </span>
                                                        )}
                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                            <span className="text-xs font-medium text-ink-secondary tabular-nums">
                                                                +RM {(opt.price_modifier ?? 0).toFixed(2)}
                                                            </span>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                                                        <button
                                                            type="button"
                                                            aria-label={`Edit ${opt.option_name}`}
                                                            onClick={() => startEdit(opt)}
                                                            className="h-8 w-8 rounded-lg text-ink-muted hover:text-ink hover:bg-canvas flex items-center justify-center transition-colors"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            aria-label={`Delete ${opt.option_name}`}
                                                            onClick={() => setDeleteTargetId(opt.id)}
                                                            className="h-8 w-8 rounded-lg text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] flex items-center justify-center transition-colors"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}

                                    {addingTo === category ? (
                                        renderInlineForm('add')
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => startAdd(category)}
                                            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-ink transition-colors py-1.5 min-h-[36px]"
                                        >
                                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                            Add choice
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
                title="Remove choice?"
                message={`This will remove the choice from all ${friendlyType} items on your menu.`}
                type="delete"
                confirmText="Remove"
                onConfirm={confirmDelete}
            />
        </section>
    );
}
