'use client';

import { useState, useTransition, useEffect, useMemo, useRef, useCallback, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import {
    AlertCircle,
    Cake,
    Check,
    Cookie,
    Loader2,
    MessageCircle,
    Plus,
    Tag,
    Trash2,
    X,
} from 'lucide-react';
import {
    createProduct,
    updateProduct,
    getCategories,
    createCategory,
    saveProductDraft,
    deleteProductDraft,
    type ProductDraftRecord,
} from '../_actions';
import type { Product } from '@/types';
import type { ProductDraftPayload } from '@/lib/validations';
import {
    PRODUCT_LIMITS,
    parseSafeCurrency,
    sanitizeCurrencyInput,
    sanitizeIntegerInput,
    sanitizeTagInput,
} from '@/lib/input-guards';
import ImageUploadDropzone from './ImageUploadDropzone';
import { buttonClass } from '@/app/components/ui/Button';
import { CustomSelect } from '@/app/components/ui/CustomSelect';
import AlertModal from '@/app/components/AlertModal';
import { useToast } from '@/app/components/ui/ToastProvider';
import { cn } from '@/lib/utils';

type TopCategory = 'custom_cake' | 'other_treats';

export interface ProductCategoryItem {
    id: string;
    name: string;
    description?: string | null;
    display_order?: number | null;
}

const KNOWN_PRODUCT_TYPES = [
    { value: 'cupcake_basic', label: 'Basic cupcakes' },
    { value: 'cupcake_premium', label: 'Premium cupcakes' },
    { value: 'cupcake', label: 'Standard cupcakes' },
    { value: 'brownie', label: 'Brownies' },
    { value: 'fruitcake', label: 'Fruitcakes' },
    { value: 'bread', label: 'Breads and loaves' },
    { value: 'other', label: 'Other treats' },
] as const;

const SUGGESTED_TAGS = [
    'Best-seller',
    'Contains Nuts',
    'Contains Dairy',
    'Eggless',
    'Gluten-free',
    'Seasonal',
] as const;

function deriveProductTypeFromCategory(categoryName: string): string {
    const normalized = categoryName.trim().toLowerCase();
    if (normalized.includes('custom cake') || normalized === 'cake' || normalized === 'cakes') {
        return 'cake';
    }
    if (normalized.includes('cupcake')) return 'cupcake_basic';
    if (normalized.includes('brownie')) return 'brownie';
    if (normalized.includes('fruitcake')) return 'fruitcake';
    if (normalized.includes('bread') || normalized.includes('loaf')) return 'bread';
    if (normalized === 'other' || normalized === 'others') return 'other';

    const slug = normalized
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 50);
    return slug || 'other';
}

function getPremiumPriceMeta(productType: string): { label: string; helper: string } {
    if (
        productType === 'cupcake' ||
        productType === 'cupcake_basic' ||
        productType === 'cupcake_premium'
    ) {
        return {
            label: '12-piece bundle price (RM)',
            helper: 'Used automatically when a customer orders 2 or more boxes of 6.',
        };
    }
    if (productType === 'brownie') {
        return {
            label: 'Price with topping (RM)',
            helper: 'Used when a customer picks any brownie topping.',
        };
    }
    return {
        label: 'Premium option price (RM)',
        helper: 'Used when a customer picks a premium flavor or frosting.',
    };
}

interface ProductFormProps {
    product?: Product;
    initialDraft?: ProductDraftRecord | null;
    initialCategories?: ProductCategoryItem[];
    optionCounts?: Record<string, number>;
    onChange?: (product: Partial<Product>) => void;
    onProductTypeChange?: (productType: string) => void;
    onCustomizableChange?: (customizable: boolean) => void;
    onCategoryNameChange?: (categoryName: string) => void;
    afterFieldsSlot?: ReactNode;
}

const INPUT_CLASS =
    'w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus:ring-2 focus:ring-ink/10 focus-visible:outline-none text-sm text-ink placeholder:text-ink-muted transition-colors';

export function ProductForm({
    product,
    initialDraft,
    initialCategories,
    optionCounts = {},
    onChange,
    onProductTypeChange,
    onCustomizableChange,
    onCategoryNameChange,
    afterFieldsSlot,
}: ProductFormProps) {
    const router = useRouter();
    const toast = useToast();
    const [isPending, startTransition] = useTransition();
    const isEditing = Boolean(product);
    const draftPayload = !isEditing ? initialDraft?.payload : undefined;

    const initialIsCake = product
        ? product.product_type === 'cake'
        : draftPayload?.topCategory === 'custom_cake';

    const [topCategory, setTopCategory] = useState<TopCategory>(
        initialIsCake ? 'custom_cake' : 'other_treats'
    );

    const [categories, setCategories] = useState<ProductCategoryItem[]>(initialCategories ?? []);
    const [loadingCategories, setLoadingCategories] = useState(!initialCategories);

    const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
        product?.category_id ?? draftPayload?.selectedCategoryId ?? ''
    );
    const [productType, setProductType] = useState<string>(
        product?.product_type ?? draftPayload?.productType ?? 'other'
    );
    const [customTypeLabel, setCustomTypeLabel] = useState<string>(
        draftPayload?.customTypeLabel ??
            (product?.product_type &&
            product.product_type !== 'cake' &&
            !KNOWN_PRODUCT_TYPES.some((item) => item.value === product.product_type)
                ? product.product_type.replace(/_/g, ' ')
                : '')
    );
    const [useCustomType, setUseCustomType] = useState<boolean>(() => {
        if (draftPayload) return draftPayload.useCustomType;
        if (!product?.product_type || product.product_type === 'cake') return false;
        return !KNOWN_PRODUCT_TYPES.some((item) => item.value === product.product_type);
    });

    const [nameValue, setNameValue] = useState(product?.name ?? draftPayload?.name ?? '');
    const [descriptionValue, setDescriptionValue] = useState(
        product?.description ?? draftPayload?.description ?? ''
    );
    const [basePriceValue, setBasePriceValue] = useState<string>(() => {
        if (product?.base_price !== undefined && product?.base_price !== null) {
            return String(product.base_price);
        }
        if (draftPayload?.basePrice !== undefined) return draftPayload.basePrice;
        return initialIsCake ? '110' : '';
    });
    const [premiumPriceValue, setPremiumPriceValue] = useState<string>(() => {
        if (product?.premium_price !== undefined && product?.premium_price !== null) {
            return String(product.premium_price);
        }
        return draftPayload?.premiumPrice ?? '';
    });
    const [sizeVariantValue, setSizeVariantValue] = useState(
        product?.size_variant ?? draftPayload?.sizeVariant ?? ''
    );
    const [minNoticeValue, setMinNoticeValue] = useState<string>(
        product
            ? String(product.min_notice_days ?? 0)
            : draftPayload?.minNoticeDays ?? (initialIsCake ? '3' : '0')
    );

    const [trackStock, setTrackStock] = useState<boolean>(() => {
        if (product) return product.stock_quantity !== null && product.stock_quantity !== undefined;
        return draftPayload?.trackStock ?? false;
    });
    const [stockValue, setStockValue] = useState<string>(() => {
        if (product?.stock_quantity !== null && product?.stock_quantity !== undefined) {
            return String(product.stock_quantity);
        }
        return draftPayload?.stockQuantity ?? '10';
    });

    const [isAvailable, setIsAvailable] = useState<boolean>(
        product ? product.is_available : (draftPayload?.isAvailable ?? true)
    );
    const [customizable, setCustomizable] = useState<boolean>(
        product ? product.customizable : (draftPayload?.customizable ?? false)
    );

    const [tags, setTags] = useState<string[]>(product?.tags ?? draftPayload?.tags ?? []);
    const [tagInput, setTagInput] = useState('');

    const [mainImageUrls, setMainImageUrls] = useState<string[]>(
        product?.image_url ? [product.image_url] : (draftPayload?.mainImageUrls ?? [])
    );
    const [galleryUrls, setGalleryUrls] = useState<string[]>(
        product?.gallery_images ?? draftPayload?.galleryUrls ?? []
    );
    const [isUploadingMain, setIsUploadingMain] = useState(false);
    const [isUploadingGallery, setIsUploadingGallery] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const [showNewCategory, setShowNewCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [categoryError, setCategoryError] = useState<string | null>(null);

    const [draftId, setDraftId] = useState<string | null>(!isEditing ? (initialDraft?.id ?? null) : null);
    const [draftStatus, setDraftStatus] = useState<'idle' | 'saving' | 'saved'>(
        !isEditing && initialDraft ? 'saved' : 'idle'
    );
    const [discardModalOpen, setDiscardModalOpen] = useState(false);
    const [exiting, setExiting] = useState(false);

    const isSubmittingRef = useRef(false);
    const draftIdRef = useRef<string | null>(draftId);
    const lastSavedJsonRef = useRef<string>(
        !isEditing && initialDraft ? JSON.stringify(initialDraft.payload) : ''
    );
    const latestDraftPayloadRef = useRef<ProductDraftPayload | null>(null);
    const hasContentRef = useRef(false);

    useEffect(() => {
        draftIdRef.current = draftId;
    }, [draftId]);

    useEffect(() => {
        if (initialCategories) return;
        let active = true;
        async function loadCategories() {
            const data = await getCategories();
            if (!active) return;
            setCategories(data);
            setLoadingCategories(false);
        }
        void loadCategories();
        return () => {
            active = false;
        };
    }, [initialCategories]);

    const customCakeCategoryId = useMemo(() => {
        return categories.find((c) => c.name.toLowerCase().includes('custom cake'))?.id ?? '';
    }, [categories]);

    const treatCategories = useMemo(
        () => categories.filter((c) => !c.name.toLowerCase().includes('custom cake')),
        [categories]
    );

    const currentCategoryName = useMemo(() => {
        if (topCategory === 'custom_cake') return 'Custom Cakes';
        return categories.find((c) => c.id === selectedCategoryId)?.name ?? 'Other Treats';
    }, [topCategory, categories, selectedCategoryId]);

    useEffect(() => {
        onCategoryNameChange?.(currentCategoryName);
    }, [currentCategoryName, onCategoryNameChange]);

    useEffect(() => {
        onCustomizableChange?.(topCategory === 'custom_cake' ? true : customizable);
    }, [topCategory, customizable, onCustomizableChange]);

    const buildDraftPayload = useCallback((): ProductDraftPayload => {
        return {
            topCategory,
            name: nameValue,
            description: descriptionValue,
            basePrice: basePriceValue,
            premiumPrice: premiumPriceValue,
            sizeVariant: sizeVariantValue,
            selectedCategoryId,
            productType,
            customTypeLabel,
            useCustomType,
            minNoticeDays: minNoticeValue,
            trackStock,
            stockQuantity: stockValue,
            isAvailable,
            customizable,
            tags,
            mainImageUrls,
            galleryUrls,
        };
    }, [
        topCategory,
        nameValue,
        descriptionValue,
        basePriceValue,
        premiumPriceValue,
        sizeVariantValue,
        selectedCategoryId,
        productType,
        customTypeLabel,
        useCustomType,
        minNoticeValue,
        trackStock,
        stockValue,
        isAvailable,
        customizable,
        tags,
        mainImageUrls,
        galleryUrls,
    ]);

    const hasDraftContent = useMemo(() => {
        if (isEditing) return false;
        return Boolean(
            nameValue.trim() ||
                descriptionValue.trim() ||
                (basePriceValue.trim() && !(topCategory === 'custom_cake' && basePriceValue === '110')) ||
                premiumPriceValue.trim() ||
                sizeVariantValue.trim() ||
                selectedCategoryId ||
                tags.length > 0 ||
                mainImageUrls.length > 0 ||
                galleryUrls.length > 0
        );
    }, [
        isEditing,
        nameValue,
        descriptionValue,
        basePriceValue,
        premiumPriceValue,
        sizeVariantValue,
        selectedCategoryId,
        tags.length,
        mainImageUrls.length,
        galleryUrls.length,
        topCategory,
    ]);

    const flushDraftWithKeepalive = useCallback(() => {
        if (isEditing || isSubmittingRef.current || !hasContentRef.current || !latestDraftPayloadRef.current) {
            return;
        }
        const serialized = JSON.stringify(latestDraftPayloadRef.current);
        if (serialized === lastSavedJsonRef.current) return;
        lastSavedJsonRef.current = serialized;

        void fetch('/api/admin/products/drafts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                draftId: draftIdRef.current,
                payload: latestDraftPayloadRef.current,
            }),
            keepalive: true,
        });
    }, [isEditing]);

    useEffect(() => {
        if (isEditing) return;
        const payload = buildDraftPayload();
        latestDraftPayloadRef.current = payload;
        hasContentRef.current = hasDraftContent;

        if (!hasDraftContent || isSubmittingRef.current) return;

        const serialized = JSON.stringify(payload);
        if (serialized === lastSavedJsonRef.current) return;

        const timer = window.setTimeout(async () => {
            if (isSubmittingRef.current || !hasContentRef.current) return;
            setDraftStatus('saving');
            const res = await saveProductDraft(draftIdRef.current, payload);
                if (res.id) {
                    draftIdRef.current = res.id;
                    setDraftId(res.id);
                    lastSavedJsonRef.current = serialized;
                    setDraftStatus('saved');
                    const nextUrl = `/admin/products/new?draft=${encodeURIComponent(res.id)}`;
                    if (window.location.pathname + window.location.search !== nextUrl) {
                        window.history.replaceState(null, '', nextUrl);
                    }
                } else {
                    setDraftStatus('idle');
                }
        }, 800);

        return () => window.clearTimeout(timer);
    }, [isEditing, buildDraftPayload, hasDraftContent]);

    useEffect(() => {
        if (isEditing) return;
        window.addEventListener('pagehide', flushDraftWithKeepalive);
        return () => {
            window.removeEventListener('pagehide', flushDraftWithKeepalive);
            flushDraftWithKeepalive();
        };
    }, [isEditing, flushDraftWithKeepalive]);

    const syncPreview = (overrides: Partial<Product> = {}) => {
        if (!onChange) return;
        onChange({
            name: nameValue,
            description: descriptionValue,
            base_price: parseSafeCurrency(basePriceValue),
            premium_price: premiumPriceValue.trim() ? parseSafeCurrency(premiumPriceValue) : null,
            size_variant: sizeVariantValue.trim() || null,
            image_url: mainImageUrls[0] ?? '',
            gallery_images: galleryUrls,
            category_id: topCategory === 'custom_cake' ? customCakeCategoryId : selectedCategoryId,
            product_type: topCategory === 'custom_cake' ? 'cake' : productType,
            is_available: isAvailable,
            customizable: topCategory === 'custom_cake' ? true : customizable,
            tags,
            ...overrides,
        });
    };

    const handleTopCategoryChange = (next: TopCategory) => {
        setTopCategory(next);
        if (next === 'custom_cake') {
            setProductType('cake');
            setUseCustomType(false);
            if (!basePriceValue.trim()) {
                setBasePriceValue('110');
            }
            if (!isEditing && minNoticeValue === '0') {
                setMinNoticeValue('3');
            }
            onProductTypeChange?.('cake');
            syncPreview({
                product_type: 'cake',
                customizable: true,
                category_id: customCakeCategoryId,
                premium_price: null,
            });
        } else {
            const fallbackType =
                productType === 'cake'
                    ? selectedCategoryId
                        ? deriveProductTypeFromCategory(
                              categories.find((c) => c.id === selectedCategoryId)?.name ?? 'other'
                          )
                        : 'other'
                    : productType;
            setProductType(fallbackType);
            setUseCustomType(!KNOWN_PRODUCT_TYPES.some((item) => item.value === fallbackType));
            onProductTypeChange?.(fallbackType);
            syncPreview({
                product_type: fallbackType,
                customizable,
                category_id: selectedCategoryId,
            });
        }
    };

    const handleCategorySelect = (nextId: string) => {
        setSelectedCategoryId(nextId);
        const selected = categories.find((c) => c.id === nextId);
        if (selected) {
            const derived = deriveProductTypeFromCategory(selected.name);
            setProductType(derived);
            const isCustom = !KNOWN_PRODUCT_TYPES.some((item) => item.value === derived);
            setUseCustomType(isCustom);
            if (isCustom) setCustomTypeLabel(selected.name);
            onProductTypeChange?.(derived);
            syncPreview({ category_id: nextId, product_type: derived });
        } else {
            syncPreview({ category_id: '' });
        }
    };

    const handleCreateCategory = async () => {
        const trimmed = newCategoryName.trim().slice(0, PRODUCT_LIMITS.CATEGORY_NAME_MAX);
        if (!trimmed) return;
        setCategoryError(null);
        const result = await createCategory(trimmed);
        if (result && 'error' in result && result.error) {
            setCategoryError(result.error);
            return;
        }
        if (result && 'data' in result && result.data) {
            const created = result.data;
            setCategories((prev) => [...prev, created]);
            setSelectedCategoryId(created.id);
            const derived = deriveProductTypeFromCategory(created.name);
            setProductType(derived);
            const isCustom = !KNOWN_PRODUCT_TYPES.some((item) => item.value === derived);
            setUseCustomType(isCustom);
            if (isCustom) setCustomTypeLabel(created.name);
            onProductTypeChange?.(derived);
            syncPreview({ category_id: created.id, product_type: derived });
            setNewCategoryName('');
            setShowNewCategory(false);
        }
    };

    const addTag = (raw: string) => {
        const clean = sanitizeTagInput(raw);
        if (!clean) return;
        if (tags.length >= PRODUCT_LIMITS.TAGS_MAX) return;
        if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
            setTagInput('');
            return;
        }
        const next = [...tags, clean];
        setTags(next);
        setTagInput('');
        syncPreview({ tags: next });
    };

    const removeTag = (target: string) => {
        const next = tags.filter((t) => t !== target);
        setTags(next);
        syncPreview({ tags: next });
    };

    const handleExitWithDraft = async () => {
        if (isEditing || !hasDraftContent) {
            router.push('/admin/products');
            return;
        }
        setExiting(true);
        const payload = buildDraftPayload();
        const res = await saveProductDraft(draftIdRef.current, payload);
        if (res.id) {
            draftIdRef.current = res.id;
            lastSavedJsonRef.current = JSON.stringify(payload);
            toast.info('Saved to drafts. You can continue anytime.');
        }
        setExiting(false);
        router.push('/admin/products');
    };

    const handleDiscardDraft = async (): Promise<boolean> => {
        isSubmittingRef.current = true;
        if (draftIdRef.current) {
            const res = await deleteProductDraft(draftIdRef.current);
            if (res.error) {
                isSubmittingRef.current = false;
                toast.error(res.error);
                return true;
            }
        }
        toast.success('Draft deleted.');
        setDiscardModalOpen(false);
        router.push('/admin/products');
        return true;
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isUploadingMain || isUploadingGallery) return;

        setSubmitError(null);
        const formData = new FormData(e.currentTarget);

        formData.set('name', nameValue.trim());
        formData.set('description', descriptionValue.trim());
        formData.set('image_url', mainImageUrls[0] ?? '');
        formData.set('gallery_images', galleryUrls.join(','));
        formData.set('tags', tags.join(','));
        formData.set('size_variant', sizeVariantValue.trim());
        formData.set('min_notice_days', minNoticeValue.trim() || '0');
        formData.set('stock_quantity', trackStock ? stockValue.trim() || '0' : '');
        formData.set('draft_id', draftIdRef.current ?? '');

        if (isAvailable) {
            formData.set('is_available', 'on');
        } else {
            formData.delete('is_available');
        }

        if (topCategory === 'custom_cake') {
            formData.set('product_type', 'cake');
            formData.set('category_id', customCakeCategoryId);
            formData.set('base_price', basePriceValue.trim() || '0');
            formData.delete('premium_price');
            formData.set('customizable', 'on');
        } else {
            const cleanType = productType.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
            if (!cleanType) {
                setSubmitError('Choose a treat type before saving.');
                return;
            }
            formData.set('category_id', selectedCategoryId);
            formData.set('product_type', cleanType);
            formData.set('base_price', basePriceValue.trim() || '0');
            if (premiumPriceValue.trim()) {
                formData.set('premium_price', premiumPriceValue.trim());
            } else {
                formData.delete('premium_price');
            }
            if (customizable) {
                formData.set('customizable', 'on');
            } else {
                formData.delete('customizable');
            }
        }

        isSubmittingRef.current = true;
        startTransition(async () => {
            const result =
                isEditing && product?.id
                    ? await updateProduct(product.id, formData)
                    : await createProduct(formData);
            if (result && 'error' in result && result.error) {
                isSubmittingRef.current = false;
                setSubmitError(result.error);
            }
        });
    };

    const isCustomCake = topCategory === 'custom_cake';
    const isBusy = isPending || isUploadingMain || isUploadingGallery || exiting;
    const activeTypeCount = optionCounts[isCustomCake ? 'cake' : productType] ?? 0;
    const premiumMeta = getPremiumPriceMeta(productType);

    return (
        <>
            <form onSubmit={handleSubmit} className="w-full space-y-6">
                {submitError && (
                    <div
                        className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5"
                        role="alert"
                    >
                        <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="text-sm font-medium text-red-800">{submitError}</p>
                    </div>
                )}

                <section className="bg-surface p-5 sm:p-6 rounded-2xl border border-hairline">
                    <div className="mb-4">
                        <h2 className="text-sm font-semibold text-ink">Where should this appear?</h2>
                        <p className="text-xs text-ink-muted mt-0.5">
                            Pick whether this is a regular treat customers can order directly, or a custom cake for WhatsApp quotes.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => handleTopCategoryChange('other_treats')}
                            aria-pressed={!isCustomCake}
                            className={cn(
                                'relative p-4 rounded-xl border text-left transition-colors flex items-start gap-3',
                                !isCustomCake
                                    ? 'border-ink bg-canvas/80'
                                    : 'border-hairline bg-surface hover:border-border-strong'
                            )}
                        >
                            <div
                                className={cn(
                                    'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                                    !isCustomCake ? 'bg-blush text-rose' : 'bg-canvas text-ink-muted'
                                )}
                            >
                                <Cookie className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-ink">Other Treats</div>
                                <div className="text-xs text-ink-secondary mt-0.5">
                                    Cupcakes, brownies, fruitcakes, and priced menu items.
                                </div>
                            </div>
                            <span
                                className={cn(
                                    'w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors',
                                    !isCustomCake
                                        ? 'bg-ink border-ink text-canvas'
                                        : 'border-border-strong bg-surface'
                                )}
                            >
                                {!isCustomCake && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                        </button>

                        <button
                            type="button"
                            onClick={() => handleTopCategoryChange('custom_cake')}
                            aria-pressed={isCustomCake}
                            className={cn(
                                'relative p-4 rounded-xl border text-left transition-colors flex items-start gap-3',
                                isCustomCake
                                    ? 'border-ink bg-canvas/80'
                                    : 'border-hairline bg-surface hover:border-border-strong'
                            )}
                        >
                            <div
                                className={cn(
                                    'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                                    isCustomCake ? 'bg-blush text-rose' : 'bg-canvas text-ink-muted'
                                )}
                            >
                                <Cake className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-ink">Custom Cakes</div>
                                <div className="text-xs text-ink-secondary mt-0.5">
                                    Cake gallery where customers request a quote on WhatsApp.
                                </div>
                            </div>
                            <span
                                className={cn(
                                    'w-5 h-5 rounded-full flex items-center justify-center shrink-0 border transition-colors',
                                    isCustomCake
                                        ? 'bg-ink border-ink text-canvas'
                                        : 'border-border-strong bg-surface'
                                )}
                            >
                                {isCustomCake && <Check className="w-3 h-3" aria-hidden="true" />}
                            </span>
                        </button>
                    </div>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <section className="lg:col-span-7 bg-surface p-5 sm:p-6 rounded-2xl border border-hairline space-y-5">
                        <div className="pb-3 border-b border-hairline">
                            <h2 className="text-base font-semibold text-ink">Details and pricing</h2>
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="product-name" className="text-xs font-medium text-ink-secondary">
                                    Product name *
                                </label>
                                <span
                                    className={cn(
                                        'text-[11px] font-medium tabular-nums',
                                        nameValue.length >= PRODUCT_LIMITS.NAME_MAX ? 'text-red-700' : 'text-ink-muted'
                                    )}
                                >
                                    {nameValue.length}/{PRODUCT_LIMITS.NAME_MAX}
                                </span>
                            </div>
                            <input
                                id="product-name"
                                name="name"
                                required
                                maxLength={PRODUCT_LIMITS.NAME_MAX}
                                value={nameValue}
                                onChange={(e) => {
                                    const next = e.target.value.slice(0, PRODUCT_LIMITS.NAME_MAX);
                                    setNameValue(next);
                                    syncPreview({ name: next });
                                }}
                                className={cn(INPUT_CLASS, 'font-medium')}
                                placeholder={
                                    isCustomCake
                                        ? 'Example: Vintage Lambeth Cake'
                                        : 'Example: Belgian Fudge Brownies (6pcs)'
                                }
                            />
                        </div>

                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label htmlFor="product-description" className="text-xs font-medium text-ink-secondary">
                                    Description
                                </label>
                                <span
                                    className={cn(
                                        'text-[11px] font-medium tabular-nums',
                                        descriptionValue.length >= PRODUCT_LIMITS.DESCRIPTION_MAX
                                            ? 'text-red-700'
                                            : 'text-ink-muted'
                                    )}
                                >
                                    {descriptionValue.length}/{PRODUCT_LIMITS.DESCRIPTION_MAX}
                                </span>
                            </div>
                            <textarea
                                id="product-description"
                                name="description"
                                maxLength={PRODUCT_LIMITS.DESCRIPTION_MAX}
                                rows={4}
                                value={descriptionValue}
                                onChange={(e) => {
                                    const next = e.target.value.slice(0, PRODUCT_LIMITS.DESCRIPTION_MAX);
                                    setDescriptionValue(next);
                                    syncPreview({ description: next });
                                }}
                                className="w-full px-3.5 py-2.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus:ring-2 focus:ring-ink/10 focus-visible:outline-none text-sm text-ink placeholder:text-ink-muted resize-y transition-colors"
                                placeholder="Share ingredients, texture, serving size, or storage tips."
                            />
                        </div>

                        <div className="pt-4 border-t border-hairline">
                            {isCustomCake ? (
                                <div className="space-y-4">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div>
                                            <label
                                                htmlFor="base-price"
                                                className="block text-xs font-medium text-ink-secondary mb-1.5"
                                            >
                                                Starting price (RM)
                                            </label>
                                            <input
                                                id="base-price"
                                                name="base_price"
                                                type="text"
                                                inputMode="decimal"
                                                value={basePriceValue}
                                                onChange={(e) => {
                                                    const clean = sanitizeCurrencyInput(
                                                        e.target.value,
                                                        PRODUCT_LIMITS.PRICE_MAX
                                                    );
                                                    setBasePriceValue(clean);
                                                    syncPreview({ base_price: parseSafeCurrency(clean) });
                                                }}
                                                className={cn(INPUT_CLASS, 'tabular-nums font-medium')}
                                                placeholder="110.00"
                                            />
                                            <p className="text-[11px] text-ink-muted mt-1">
                                                Guide price up to RM {PRODUCT_LIMITS.PRICE_MAX.toLocaleString()}. Enter 0 for quote only.
                                            </p>
                                        </div>
                                        <div>
                                            <label
                                                htmlFor="size-variant-cake"
                                                className="block text-xs font-medium text-ink-secondary mb-1.5"
                                            >
                                                Default size label
                                            </label>
                                            <input
                                                id="size-variant-cake"
                                                name="size_variant"
                                                maxLength={PRODUCT_LIMITS.SIZE_VARIANT_MAX}
                                                value={sizeVariantValue}
                                                onChange={(e) => {
                                                    const next = e.target.value.slice(0, PRODUCT_LIMITS.SIZE_VARIANT_MAX);
                                                    setSizeVariantValue(next);
                                                    syncPreview({ size_variant: next.trim() || null });
                                                }}
                                                className={INPUT_CLASS}
                                                placeholder="Example: 6 inch, 2-tier"
                                            />
                                        </div>
                                    </div>

                                    <div className="p-3.5 rounded-xl bg-canvas/80 border border-hairline flex items-start gap-2.5">
                                        <MessageCircle className="w-4 h-4 text-rose shrink-0 mt-0.5" aria-hidden="true" />
                                        <p className="text-xs text-ink-secondary leading-relaxed">
                                            Custom cakes appear in your cake gallery and send customer quote requests directly to WhatsApp.
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label
                                            htmlFor="base-price"
                                            className="block text-xs font-medium text-ink-secondary mb-1.5"
                                        >
                                            Base price (RM) *
                                        </label>
                                        <input
                                            id="base-price"
                                            name="base_price"
                                            type="text"
                                            inputMode="decimal"
                                            required
                                            value={basePriceValue}
                                            onChange={(e) => {
                                                const clean = sanitizeCurrencyInput(
                                                    e.target.value,
                                                    PRODUCT_LIMITS.PRICE_MAX
                                                );
                                                setBasePriceValue(clean);
                                                syncPreview({ base_price: parseSafeCurrency(clean) });
                                            }}
                                            className={cn(INPUT_CLASS, 'tabular-nums font-medium')}
                                            placeholder="0.00"
                                        />
                                        <p className="text-[11px] text-ink-muted mt-1">
                                            Up to RM {PRODUCT_LIMITS.PRICE_MAX.toLocaleString()} (max 2 decimals).
                                        </p>
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="premium-price"
                                            className="block text-xs font-medium text-ink-secondary mb-1.5"
                                        >
                                            {premiumMeta.label}
                                        </label>
                                        <input
                                            id="premium-price"
                                            name="premium_price"
                                            type="text"
                                            inputMode="decimal"
                                            value={premiumPriceValue}
                                            onChange={(e) => {
                                                const clean = sanitizeCurrencyInput(
                                                    e.target.value,
                                                    PRODUCT_LIMITS.PRICE_MAX
                                                );
                                                setPremiumPriceValue(clean);
                                                syncPreview({
                                                    premium_price: clean ? parseSafeCurrency(clean) : null,
                                                });
                                            }}
                                            className={cn(INPUT_CLASS, 'tabular-nums font-medium')}
                                            placeholder="Optional"
                                        />
                                        <p className="text-[11px] text-ink-muted mt-1">{premiumMeta.helper}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </section>

                    <section className="lg:col-span-5 bg-surface p-5 sm:p-6 rounded-2xl border border-hairline space-y-5">
                        <div className="pb-3 border-b border-hairline">
                            <h2 className="text-base font-semibold text-ink">Photos</h2>
                            <p className="text-xs text-ink-muted mt-0.5">
                                Add clear photos of your bake. Square photos look best on the menu.
                            </p>
                        </div>

                        <ImageUploadDropzone
                            label="Main photo"
                            initialUrls={mainImageUrls}
                            maxFiles={1}
                            onUrlsChange={(urls) => {
                                setMainImageUrls(urls);
                                syncPreview({ image_url: urls[0] ?? '' });
                            }}
                            onUploadingChange={setIsUploadingMain}
                        />

                        <ImageUploadDropzone
                            label="Extra photos"
                            initialUrls={galleryUrls}
                            maxFiles={PRODUCT_LIMITS.GALLERY_MAX}
                            onUrlsChange={(urls) => {
                                setGalleryUrls(urls);
                                syncPreview({ gallery_images: urls });
                            }}
                            onUploadingChange={setIsUploadingGallery}
                        />
                    </section>
                </div>

                <section className="bg-surface p-5 sm:p-6 rounded-2xl border border-hairline space-y-6">
                    <div className="pb-3 border-b border-hairline">
                        <h2 className="text-base font-semibold text-ink">Category, stock, and labels</h2>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                        {!isCustomCake && (
                            <div>
                                <label
                                    htmlFor="category-select"
                                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                                >
                                    Menu category *
                                </label>
                                {loadingCategories ? (
                                    <div className="flex items-center gap-2 h-10 text-ink-muted text-sm">
                                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                        Loading categories...
                                    </div>
                                ) : (
                                    <>
                                        <input type="hidden" name="category_id" value={selectedCategoryId} />
                                        <CustomSelect
                                            id="category-select"
                                            value={selectedCategoryId}
                                            onChange={handleCategorySelect}
                                            options={[
                                                { value: '', label: 'Select category' },
                                                ...treatCategories.map((cat) => ({
                                                    value: cat.id,
                                                    label: cat.name,
                                                })),
                                            ]}
                                            placeholder="Select category"
                                            ariaLabel="Menu category"
                                            searchable={treatCategories.length > 6}
                                            buttonClassName="h-10 rounded-xl bg-canvas/40 hover:bg-surface font-medium"
                                        />

                                        {showNewCategory ? (
                                            <div className="space-y-1.5 mt-2">
                                                <div className="flex items-center gap-1.5">
                                                    <input
                                                        type="text"
                                                        maxLength={PRODUCT_LIMITS.CATEGORY_NAME_MAX}
                                                        value={newCategoryName}
                                                        onChange={(e) =>
                                                            setNewCategoryName(
                                                                e.target.value.slice(0, PRODUCT_LIMITS.CATEGORY_NAME_MAX)
                                                            )
                                                        }
                                                        placeholder="New category name"
                                                        className="flex-1 h-9 px-3 text-xs rounded-lg border border-border-strong bg-surface focus:border-ink focus-visible:outline-none text-ink"
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                void handleCreateCategory();
                                                            }
                                                        }}
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() => void handleCreateCategory()}
                                                        className="h-9 px-3 rounded-lg bg-ink text-canvas text-xs font-medium hover:bg-ink/90 transition-colors"
                                                    >
                                                        Add
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-label="Cancel new category"
                                                        onClick={() => {
                                                            setShowNewCategory(false);
                                                            setNewCategoryName('');
                                                            setCategoryError(null);
                                                        }}
                                                        className="h-9 w-9 rounded-lg border border-hairline text-ink-muted hover:text-ink flex items-center justify-center"
                                                    >
                                                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                    </button>
                                                </div>
                                                {categoryError && (
                                                    <p className="text-xs text-red-700">{categoryError}</p>
                                                )}
                                            </div>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => setShowNewCategory(true)}
                                                className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-ink-secondary hover:text-ink transition-colors"
                                            >
                                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                                Create new category
                                            </button>
                                        )}
                                    </>
                                )}
                            </div>
                        )}

                        {!isCustomCake && (
                            <div>
                                <div className="flex items-center justify-between mb-1.5">
                                    <label
                                        htmlFor="product-type-select"
                                        className="text-xs font-medium text-ink-secondary"
                                    >
                                        Treat type *
                                    </label>
                                    <span className="text-[11px] font-medium text-ink-muted tabular-nums">
                                        {activeTypeCount} {activeTypeCount === 1 ? 'choice' : 'choices'}
                                    </span>
                                </div>
                                <CustomSelect
                                    id="product-type-select"
                                    value={useCustomType ? '__custom__' : productType}
                                    onChange={(val) => {
                                        if (val === '__custom__') {
                                            setUseCustomType(true);
                                        } else {
                                            setUseCustomType(false);
                                            setCustomTypeLabel('');
                                            setProductType(val);
                                            onProductTypeChange?.(val);
                                            syncPreview({ product_type: val });
                                        }
                                    }}
                                    options={[
                                        ...KNOWN_PRODUCT_TYPES.map((item) => ({
                                            value: item.value,
                                            label: item.label,
                                        })),
                                        { value: '__custom__', label: 'Other treat type...' },
                                    ]}
                                    ariaLabel="Treat type"
                                    searchable={false}
                                    buttonClassName="h-10 rounded-xl bg-canvas/40 hover:bg-surface font-medium"
                                />

                                {useCustomType && (
                                    <input
                                        type="text"
                                        aria-label="Custom treat type name"
                                        required
                                        maxLength={40}
                                        value={customTypeLabel}
                                        onChange={(e) => {
                                            const label = e.target.value.slice(0, 40);
                                            setCustomTypeLabel(label);
                                            const slug =
                                                label
                                                    .trim()
                                                    .toLowerCase()
                                                    .replace(/[^a-z0-9]+/g, '_')
                                                    .replace(/^_+|_+$/g, '')
                                                    .slice(0, 50) || 'other';
                                            setProductType(slug);
                                            onProductTypeChange?.(slug);
                                            syncPreview({ product_type: slug });
                                        }}
                                        className={cn(INPUT_CLASS, 'mt-2')}
                                        placeholder="Example: Cookies, Tarts"
                                    />
                                )}
                                <p className="text-[11px] text-ink-muted mt-1">
                                    Groups similar items so they share the same flavor and topping choices.
                                </p>
                            </div>
                        )}

                        {!isCustomCake && (
                            <div>
                                <label
                                    htmlFor="size-variant"
                                    className="block text-xs font-medium text-ink-secondary mb-1.5"
                                >
                                    Pack or size label
                                </label>
                                <input
                                    id="size-variant"
                                    name="size_variant"
                                    maxLength={PRODUCT_LIMITS.SIZE_VARIANT_MAX}
                                    value={sizeVariantValue}
                                    onChange={(e) => {
                                        const next = e.target.value.slice(0, PRODUCT_LIMITS.SIZE_VARIANT_MAX);
                                        setSizeVariantValue(next);
                                        syncPreview({ size_variant: next.trim() || null });
                                    }}
                                    className={INPUT_CLASS}
                                    placeholder="Example: Box of 6, 500g loaf"
                                />
                            </div>
                        )}

                        <div>
                            <span className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Stock tracking
                            </span>
                            <div className="flex items-center gap-2">
                                <div className="inline-flex p-0.5 rounded-xl bg-canvas border border-hairline shrink-0">
                                    <button
                                        type="button"
                                        onClick={() => setTrackStock(false)}
                                        className={cn(
                                            'h-9 px-3 rounded-lg text-xs font-medium transition-colors',
                                            !trackStock
                                                ? 'bg-ink text-canvas'
                                                : 'text-ink-secondary hover:text-ink'
                                        )}
                                    >
                                        Unlimited
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setTrackStock(true)}
                                        className={cn(
                                            'h-9 px-3 rounded-lg text-xs font-medium transition-colors',
                                            trackStock
                                                ? 'bg-ink text-canvas'
                                                : 'text-ink-secondary hover:text-ink'
                                        )}
                                    >
                                        Tracked
                                    </button>
                                </div>
                                {trackStock && (
                                    <input
                                        id="stock-quantity"
                                        name="stock_quantity"
                                        type="text"
                                        inputMode="numeric"
                                        aria-label="Stock quantity"
                                        value={stockValue}
                                        onChange={(e) =>
                                            setStockValue(
                                                sanitizeIntegerInput(e.target.value, PRODUCT_LIMITS.STOCK_MAX)
                                            )
                                        }
                                        className={cn(INPUT_CLASS, 'tabular-nums font-medium')}
                                        placeholder="0"
                                    />
                                )}
                            </div>
                        </div>

                        <div>
                            <label
                                htmlFor="min-notice-days"
                                className="block text-xs font-medium text-ink-secondary mb-1.5"
                            >
                                Advance notice (days)
                            </label>
                            <input
                                id="min-notice-days"
                                name="min_notice_days"
                                type="text"
                                inputMode="numeric"
                                value={minNoticeValue}
                                onChange={(e) =>
                                    setMinNoticeValue(
                                        sanitizeIntegerInput(e.target.value, PRODUCT_LIMITS.MIN_NOTICE_MAX)
                                    )
                                }
                                className={cn(INPUT_CLASS, 'tabular-nums font-medium')}
                                placeholder="0"
                            />
                            <p className="text-[11px] text-ink-muted mt-1">
                                How many days in advance customers must order (0 to {PRODUCT_LIMITS.MIN_NOTICE_MAX}).
                            </p>
                        </div>
                    </div>

                    <div className="pt-4 border-t border-hairline space-y-3">
                        <div className="flex items-center justify-between">
                            <label htmlFor="tag-input" className="text-xs font-medium text-ink-secondary">
                                Labels and allergens
                            </label>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                                {tags.length}/{PRODUCT_LIMITS.TAGS_MAX}
                            </span>
                        </div>

                        {tags.length > 0 && (
                            <div className="flex flex-wrap items-center gap-2">
                                {tags.map((tag) => (
                                    <span
                                        key={tag}
                                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-canvas border border-hairline text-xs font-medium text-ink"
                                    >
                                        <Tag className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                                        {tag}
                                        <button
                                            type="button"
                                            aria-label={`Remove label ${tag}`}
                                            onClick={() => removeTag(tag)}
                                            className="w-4 h-4 rounded-full hover:bg-hairline flex items-center justify-center text-ink-muted hover:text-ink"
                                        >
                                            <X className="w-3 h-3" aria-hidden="true" />
                                        </button>
                                    </span>
                                ))}
                            </div>
                        )}

                        <div className="flex flex-col sm:flex-row gap-2">
                            <input
                                id="tag-input"
                                type="text"
                                maxLength={PRODUCT_LIMITS.TAG_MAX_LENGTH}
                                value={tagInput}
                                onChange={(e) =>
                                    setTagInput(e.target.value.slice(0, PRODUCT_LIMITS.TAG_MAX_LENGTH))
                                }
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ',') {
                                        e.preventDefault();
                                        addTag(tagInput);
                                    }
                                }}
                                disabled={tags.length >= PRODUCT_LIMITS.TAGS_MAX}
                                className={cn(INPUT_CLASS, 'sm:max-w-sm')}
                                placeholder="Type a label and press Enter"
                            />
                            <button
                                type="button"
                                onClick={() => addTag(tagInput)}
                                disabled={!tagInput.trim() || tags.length >= PRODUCT_LIMITS.TAGS_MAX}
                                className={buttonClass({ variant: 'secondary', size: 'md' })}
                            >
                                <Plus className="w-4 h-4" aria-hidden="true" />
                                Add label
                            </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-ink-muted mr-1">Quick add:</span>
                            {SUGGESTED_TAGS.filter(
                                (preset) => !tags.some((t) => t.toLowerCase() === preset.toLowerCase())
                            ).map((preset) => (
                                <button
                                    key={preset}
                                    type="button"
                                    disabled={tags.length >= PRODUCT_LIMITS.TAGS_MAX}
                                    onClick={() => addTag(preset)}
                                    className="px-2.5 py-1 rounded-full border border-hairline bg-surface hover:border-border-strong text-[11px] font-medium text-ink-secondary hover:text-ink transition-colors disabled:opacity-40"
                                >
                                    + {preset}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="pt-5 border-t border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                            type="button"
                            role="switch"
                            aria-checked={isAvailable}
                            onClick={() => {
                                const next = !isAvailable;
                                setIsAvailable(next);
                                syncPreview({ is_available: next });
                            }}
                            className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-hairline bg-canvas/50 hover:border-border-strong text-left transition-colors"
                        >
                            <div className="min-w-0">
                                <div className="text-sm font-medium text-ink">Show on menu</div>
                                <div className="text-xs text-ink-muted mt-0.5">
                                    Customers can see and order this item right away.
                                </div>
                            </div>
                            <span
                                className={cn(
                                    'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                                    isAvailable ? 'bg-emerald-600' : 'bg-border-strong'
                                )}
                            >
                                <span
                                    className={cn(
                                        'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
                                        isAvailable ? 'translate-x-6' : 'translate-x-1'
                                    )}
                                />
                            </span>
                        </button>

                        {!isCustomCake && (
                            <button
                                type="button"
                                role="switch"
                                aria-checked={customizable}
                                onClick={() => {
                                    const next = !customizable;
                                    setCustomizable(next);
                                    syncPreview({ customizable: next });
                                }}
                                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-hairline bg-canvas/50 hover:border-border-strong text-left transition-colors"
                            >
                                <div className="min-w-0">
                                    <div className="text-sm font-medium text-ink">Let customers pick choices</div>
                                    <div className="text-xs text-ink-muted mt-0.5">
                                        Show flavor, frosting, topping, or dietary choices.
                                    </div>
                                </div>
                                <span
                                    className={cn(
                                        'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
                                        customizable ? 'bg-rose' : 'bg-border-strong'
                                    )}
                                >
                                    <span
                                        className={cn(
                                            'inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
                                            customizable ? 'translate-x-6' : 'translate-x-1'
                                        )}
                                    />
                                </span>
                            </button>
                        )}
                    </div>
                </section>

                {afterFieldsSlot}

                <div className="rounded-2xl bg-surface border border-hairline overflow-hidden">
                    <div className="px-4 sm:px-5 py-3 bg-admin-bg/70 border-b border-hairline flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs text-ink-muted min-w-0">
                            {isUploadingMain || isUploadingGallery ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                                    <span className="truncate">Waiting for photos to finish uploading.</span>
                                </>
                            ) : isEditing ? (
                                <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-border-strong shrink-0" aria-hidden="true" />
                                    <span className="truncate">Changes go live immediately after saving.</span>
                                </>
                            ) : draftStatus === 'saving' ? (
                                <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                                    <span className="truncate">Saving draft...</span>
                                </>
                            ) : draftStatus === 'saved' ? (
                                <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-[#15633B] shrink-0" aria-hidden="true" />
                                    <span className="truncate">Draft saved automatically</span>
                                </>
                            ) : (
                                <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-border-strong shrink-0" aria-hidden="true" />
                                    <span className="truncate">Auto-saves to drafts if you leave</span>
                                </>
                            )}
                        </div>

                        {!isEditing && (draftId || hasDraftContent) && (
                            <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setDiscardModalOpen(true)}
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9A2C20] hover:underline shrink-0 disabled:opacity-45"
                            >
                                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                                Delete draft
                            </button>
                        )}
                    </div>

                    <div className="px-4 sm:px-5 py-3.5 grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2.5">
                        <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleExitWithDraft()}
                            className={cn(
                                buttonClass({ variant: 'secondary', size: 'md' }),
                                'w-full sm:w-auto h-10'
                            )}
                        >
                            {exiting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {!isEditing && hasDraftContent ? 'Save draft' : 'Cancel'}
                        </button>
                        <button
                            type="submit"
                            disabled={isBusy}
                            className={cn(
                                buttonClass({ variant: 'dark', size: 'md' }),
                                'w-full sm:w-auto h-10'
                            )}
                        >
                            {isPending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {isUploadingMain || isUploadingGallery
                                ? 'Uploading...'
                                : isEditing
                                  ? 'Save changes'
                                  : 'Create product'}
                        </button>
                    </div>
                </div>
            </form>

            <AlertModal
                isOpen={discardModalOpen}
                onClose={() => setDiscardModalOpen(false)}
                title="Delete this draft?"
                message="Remove this unfinished product draft? Any unsaved details will be discarded."
                type="delete"
                confirmText="Delete draft"
                onConfirm={handleDiscardDraft}
            />
        </>
    );
}
