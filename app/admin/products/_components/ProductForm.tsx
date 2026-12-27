'use client';

import { useState, useTransition, useEffect } from 'react';
import { createProduct, updateProduct, getCategories, createCategory } from '../_actions';
import type { Product } from '@/types';
import Link from 'next/link';
import { Loader2, Plus, X, Cake, Cookie, MessageCircle, AlertCircle, Check } from 'lucide-react';
import ImageUploadDropzone from './ImageUploadDropzone';
import { cn } from '@/lib/utils';

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 1000;

type TopCategory = 'custom_cake' | 'other_treats';

interface Category {
    id: string;
    name: string;
    description?: string | null;
    display_order?: number | null;
}

interface ProductFormProps {
    product?: Product;
    onChange?: (product: Partial<Product>) => void;
    onProductTypeChange?: (productType: string) => void;
}

export function ProductForm({ product, onChange, onProductTypeChange }: ProductFormProps) {
    const [isPending, startTransition] = useTransition();
    const isEditing = Boolean(product);

    const [topCategory, setTopCategory] = useState<TopCategory>(
        product?.product_type === 'cake' ? 'custom_cake' : 'other_treats'
    );
    const [selectedCategoryId, setSelectedCategoryId] = useState<string>(product?.category_id ?? '');
    const [productType, setProductType] = useState<string>(product?.product_type ?? 'other');
    const [nameLength, setNameLength] = useState(product?.name?.length ?? 0);
    const [descLength, setDescLength] = useState(product?.description?.length ?? 0);
    const [mainImageUrls, setMainImageUrls] = useState<string[]>(product?.image_url ? [product.image_url] : []);
    const [galleryUrls, setGalleryUrls] = useState<string[]>(product?.gallery_images ?? []);
    const [isUploadingMain, setIsUploadingMain] = useState(false);
    const [isUploadingGallery, setIsUploadingGallery] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const [categories, setCategories] = useState<Category[]>([]);
    const [loadingCategories, setLoadingCategories] = useState(true);
    const [showNewCategory, setShowNewCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');
    const [categoryError, setCategoryError] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        async function loadCategories() {
            const data = await getCategories();
            if (!active) return;
            setCategories(data);
            setLoadingCategories(false);
        }
        void loadCategories();
        return () => { active = false; };
    }, []);

    const handleTopCategoryChange = (next: TopCategory) => {
        setTopCategory(next);
        if (next === 'custom_cake') {
            setProductType('cake');
            onProductTypeChange?.('cake');
            onChange?.({ product_type: 'cake', base_price: 0, premium_price: null });
        } else {
            const nextType = productType === 'cake' ? 'other' : productType;
            setProductType(nextType);
            onProductTypeChange?.(nextType);
            onChange?.({ product_type: nextType });
        }
    };

    const handleCreateCategory = async () => {
        if (!newCategoryName.trim()) return;
        setCategoryError(null);
        const result = await createCategory(newCategoryName.trim());
        if (result && 'error' in result && result.error) {
            setCategoryError(result.error);
            return;
        }
        if (result && 'data' in result && result.data) {
            const created = result.data;
            setCategories((prev) => [...prev, created]);
            setSelectedCategoryId(created.id);
            const derivedType = created.name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'other';
            setProductType(derivedType);
            onProductTypeChange?.(derivedType);
            setNewCategoryName('');
            setShowNewCategory(false);
        }
    };

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (isUploadingMain || isUploadingGallery) return;

        setSubmitError(null);
        const formData = new FormData(e.currentTarget);
        formData.set('image_url', mainImageUrls[0] ?? '');
        formData.set('gallery_images', galleryUrls.join(','));

        if (topCategory === 'custom_cake') {
            formData.set('product_type', 'cake');
            formData.set('base_price', '0');
            formData.delete('premium_price');
            formData.set('category_id', '');
        } else {
            formData.set('category_id', selectedCategoryId);
            formData.set('product_type', productType);
        }

        startTransition(async () => {
            const result =
                isEditing && product?.id
                    ? await updateProduct(product.id, formData)
                    : await createProduct(formData);
            if (result && 'error' in result && result.error) {
                setSubmitError(result.error);
            }
        });
    };

    const handleFormChange = (e: React.FormEvent<HTMLFormElement>) => {
        if (!onChange) return;
        const formData = new FormData(e.currentTarget);
        const tagsRaw = String(formData.get('tags') ?? '');
        const premiumPriceRaw = String(formData.get('premium_price') ?? '').trim();

        onChange({
            name: String(formData.get('name') ?? ''),
            description: String(formData.get('description') ?? ''),
            base_price: topCategory === 'custom_cake' ? 0 : Number(formData.get('base_price') ?? 0) || 0,
            premium_price: premiumPriceRaw ? Number(premiumPriceRaw) : null,
            image_url: mainImageUrls[0] ?? '',
            category_id: selectedCategoryId,
            product_type: topCategory === 'custom_cake' ? 'cake' : productType,
            is_available: formData.get('is_available') === 'on',
            customizable: formData.get('customizable') === 'on',
            tags: tagsRaw ? tagsRaw.split(',').map((t) => t.trim()).filter(Boolean) : [],
            gallery_images: galleryUrls,
        });
    };

    const isCustomCake = topCategory === 'custom_cake';
    const isBusy = isPending || isUploadingMain || isUploadingGallery;

    return (
        <form onSubmit={handleSubmit} onChange={handleFormChange} className="w-full space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <h2 className="text-2xl font-bold tracking-tight text-sai-charcoal">
                    {isEditing ? 'Product Configuration' : 'New Product'}
                </h2>

                <div className="flex items-center gap-3">
                    <Link
                        href="/admin/products"
                        className="inline-flex items-center min-h-[44px] text-sm font-semibold text-neutral-600 hover:text-sai-charcoal px-4 py-2 rounded-xl hover:bg-neutral-100 transition-colors"
                    >
                        Cancel
                    </Link>
                    <button
                        type="submit"
                        disabled={isBusy}
                        className="min-h-[44px] bg-sai-charcoal text-white hover:bg-black px-7 py-2.5 rounded-xl text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                        {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                        {isUploadingMain || isUploadingGallery
                            ? 'Uploading images...'
                            : isEditing
                              ? 'Save Changes'
                              : 'Create Product'}
                    </button>
                </div>
            </div>

            {submitError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5" role="alert">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-sm font-medium text-red-800">{submitError}</p>
                </div>
            )}

            <div className="bg-white p-5 rounded-2xl border border-neutral-200 shadow-sm">
                <span className="text-xs font-bold text-neutral-500 uppercase tracking-wider mb-3 block">
                    Product Category *
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        type="button"
                        onClick={() => handleTopCategoryChange('custom_cake')}
                        className={cn(
                            'relative p-4 rounded-xl border-2 text-left transition-colors flex items-start gap-3',
                            isCustomCake
                                ? 'border-sai-pink-dark bg-sai-pink-light/30'
                                : 'border-neutral-200 bg-neutral-50/50 hover:border-neutral-300'
                        )}
                    >
                        <Cake className="w-5 h-5 text-sai-pink-dark shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                            <div className="text-sm font-bold text-sai-charcoal">Custom Cakes</div>
                            <div className="text-xs text-neutral-600 mt-0.5">Quote-based orders via WhatsApp</div>
                        </div>
                        {isCustomCake && (
                            <span className="ml-auto w-5 h-5 rounded-full bg-sai-pink-dark flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-white" aria-hidden="true" />
                            </span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => handleTopCategoryChange('other_treats')}
                        className={cn(
                            'relative p-4 rounded-xl border-2 text-left transition-colors flex items-start gap-3',
                            !isCustomCake
                                ? 'border-sai-pink-dark bg-sai-pink-light/30'
                                : 'border-neutral-200 bg-neutral-50/50 hover:border-neutral-300'
                        )}
                    >
                        <Cookie className="w-5 h-5 text-sai-pink-dark shrink-0 mt-0.5" aria-hidden="true" />
                        <div>
                            <div className="text-sm font-bold text-sai-charcoal">Other Treats</div>
                            <div className="text-xs text-neutral-600 mt-0.5">Priced products sold through cart</div>
                        </div>
                        {!isCustomCake && (
                            <span className="ml-auto w-5 h-5 rounded-full bg-sai-pink-dark flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3 text-white" aria-hidden="true" />
                            </span>
                        )}
                    </button>
                </div>
            </div>

            {isCustomCake && <input type="hidden" name="product_type" value="cake" />}

            <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
                <div className="lg:col-span-3 bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm space-y-6">
                    <h3 className="text-lg font-bold text-sai-charcoal border-b border-neutral-100 pb-4">Basic Information</h3>
                    <div>
                        <div className="flex items-center justify-between">
                            <label htmlFor="name" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                Product Name *
                            </label>
                            <span
                                className={cn(
                                    'text-[11px] font-semibold tabular-nums',
                                    nameLength >= MAX_NAME_LENGTH ? 'text-red-600' : 'text-neutral-500'
                                )}
                            >
                                {nameLength}/{MAX_NAME_LENGTH}
                            </span>
                        </div>
                        <input
                            id="name"
                            name="name"
                            required
                            maxLength={MAX_NAME_LENGTH}
                            defaultValue={product?.name ?? ''}
                            onInput={(e) => setNameLength((e.target as HTMLInputElement).value.length)}
                            className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark focus:ring-2 focus:ring-sai-pink/20 outline-none text-sm font-semibold text-sai-charcoal"
                            placeholder={isCustomCake ? 'Example: Rainbow Drip Cake' : 'Example: Chocolate Truffle Brownie'}
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between">
                            <label htmlFor="description" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                Description
                            </label>
                            <span
                                className={cn(
                                    'text-[11px] font-semibold tabular-nums',
                                    descLength >= MAX_DESCRIPTION_LENGTH ? 'text-red-600' : 'text-neutral-500'
                                )}
                            >
                                {descLength}/{MAX_DESCRIPTION_LENGTH}
                            </span>
                        </div>
                        <textarea
                            id="description"
                            name="description"
                            maxLength={MAX_DESCRIPTION_LENGTH}
                            defaultValue={product?.description ?? ''}
                            onInput={(e) => setDescLength((e.target as HTMLTextAreaElement).value.length)}
                            className="w-full min-h-[120px] px-4 py-3 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark focus:ring-2 focus:ring-sai-pink/20 outline-none text-sm text-sai-charcoal resize-y"
                        />
                    </div>

                    {!isCustomCake && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-neutral-100">
                            <div>
                                <label htmlFor="base_price" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                    Base Price (RM) *
                                </label>
                                <input
                                    id="base_price"
                                    name="base_price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    required
                                    defaultValue={product?.base_price ?? ''}
                                    className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark focus:ring-2 focus:ring-sai-pink/20 outline-none text-sm font-semibold text-sai-charcoal"
                                    placeholder="0.00"
                                />
                            </div>
                            <div>
                                <label htmlFor="premium_price" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                    Bulk / Premium Price (RM)
                                </label>
                                <input
                                    id="premium_price"
                                    name="premium_price"
                                    type="number"
                                    step="0.01"
                                    min="0"
                                    defaultValue={product?.premium_price ?? ''}
                                    className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark focus:ring-2 focus:ring-sai-pink/20 outline-none text-sm font-semibold text-sai-charcoal"
                                    placeholder="Optional"
                                />
                                <p className="text-[11px] text-neutral-500 mt-1">
                                    Cupcake 12pc box price or brownie with topping price.
                                </p>
                            </div>
                        </div>
                    )}
                </div>

                <div className="lg:col-span-2 bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm space-y-6">
                    <h3 className="text-lg font-bold text-sai-charcoal border-b border-neutral-100 pb-4">Media</h3>
                    <ImageUploadDropzone
                        label="Main Product Image"
                        initialUrls={mainImageUrls}
                        maxFiles={1}
                        onUrlsChange={(urls) => {
                            setMainImageUrls(urls);
                            onChange?.({ image_url: urls[0] ?? '' });
                        }}
                        onUploadingChange={setIsUploadingMain}
                    />
                    <ImageUploadDropzone
                        label="Gallery Images"
                        initialUrls={galleryUrls}
                        maxFiles={5}
                        onUrlsChange={(urls) => {
                            setGalleryUrls(urls);
                            onChange?.({ gallery_images: urls });
                        }}
                        onUploadingChange={setIsUploadingGallery}
                    />
                </div>
            </div>

            <div className="bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm">
                <h3 className="text-lg font-bold text-sai-charcoal mb-6 border-b border-neutral-100 pb-4">
                    Organization &amp; Inventory
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {!isCustomCake && (
                        <div>
                            <label htmlFor="category_id" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                Sub-Category *
                            </label>
                            {loadingCategories ? (
                                <div className="flex items-center gap-2 mt-2 text-neutral-500 text-sm">
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> Loading...
                                </div>
                            ) : (
                                <>
                                    <select
                                        id="category_id"
                                        name="category_id"
                                        required
                                        value={selectedCategoryId}
                                        onChange={(e) => {
                                            const nextId = e.target.value;
                                            setSelectedCategoryId(nextId);
                                            const selected = categories.find((c) => c.id === nextId);
                                            if (selected) {
                                                const derived =
                                                    selected.name
                                                        .toLowerCase()
                                                        .trim()
                                                        .replace(/[^a-z0-9]+/g, '_')
                                                        .replace(/^_+|_+$/g, '') || 'other';
                                                setProductType(derived);
                                                onProductTypeChange?.(derived);
                                            }
                                        }}
                                        className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm font-semibold text-sai-charcoal"
                                    >
                                        <option value="">Select category...</option>
                                        {categories
                                            .filter((cat) => !cat.name.toLowerCase().includes('custom cake'))
                                            .map((cat) => (
                                                <option key={cat.id} value={cat.id}>
                                                    {cat.name}
                                                </option>
                                            ))}
                                    </select>

                                    {showNewCategory ? (
                                        <div className="space-y-2 mt-2">
                                            <div className="flex items-center gap-2">
                                                <input
                                                    type="text"
                                                    value={newCategoryName}
                                                    onChange={(e) => setNewCategoryName(e.target.value)}
                                                    placeholder="New category name"
                                                    className="flex-1 h-9 px-3 text-sm rounded-lg border border-neutral-300 bg-white focus:border-sai-pink-dark outline-none"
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
                                                    className="h-9 px-3 rounded-lg bg-sai-charcoal text-white text-xs font-semibold"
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
                                                    className="h-9 w-9 rounded-lg bg-neutral-100 text-neutral-600 flex items-center justify-center"
                                                >
                                                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                                                </button>
                                            </div>
                                            {categoryError && <p className="text-xs text-red-600">{categoryError}</p>}
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            onClick={() => setShowNewCategory(true)}
                                            className="flex items-center gap-1 mt-2 text-xs font-semibold text-neutral-600 hover:text-sai-pink-dark"
                                        >
                                            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Create new category
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    )}

                    {!isCustomCake && (
                        <div>
                            <label htmlFor="product_type" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                                Product Type *
                            </label>
                            <input
                                id="product_type"
                                name="product_type"
                                required
                                value={productType}
                                onChange={(e) => {
                                    const next = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
                                    setProductType(next);
                                    onProductTypeChange?.(next);
                                }}
                                className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm font-semibold text-sai-charcoal"
                                placeholder="brownie, cupcake, bread"
                            />
                            <p className="text-[11px] text-neutral-500 mt-1">
                                Lowercase slug linking shared customization options.
                            </p>
                        </div>
                    )}

                    <div>
                        <label htmlFor="size_variant" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Size / Pack Variant
                        </label>
                        <input
                            id="size_variant"
                            name="size_variant"
                            maxLength={50}
                            defaultValue={product?.size_variant ?? ''}
                            className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm text-sai-charcoal"
                            placeholder="Example: Box of 6, 500g loaf"
                        />
                    </div>

                    <div>
                        <label htmlFor="stock_quantity" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Stock Quantity
                        </label>
                        <input
                            id="stock_quantity"
                            name="stock_quantity"
                            type="number"
                            min="0"
                            step="1"
                            defaultValue={product?.stock_quantity ?? ''}
                            className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm text-sai-charcoal"
                            placeholder="Leave blank for unlimited"
                        />
                    </div>

                    <div>
                        <label htmlFor="min_notice_days" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Min Notice (Days)
                        </label>
                        <input
                            id="min_notice_days"
                            name="min_notice_days"
                            type="number"
                            min="0"
                            max="365"
                            step="1"
                            defaultValue={product?.min_notice_days ?? 0}
                            className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm text-sai-charcoal"
                        />
                    </div>

                    <div>
                        <label htmlFor="tags" className="text-xs font-bold text-neutral-500 uppercase tracking-wider">
                            Tags / Allergens
                        </label>
                        <input
                            id="tags"
                            name="tags"
                            type="text"
                            defaultValue={product?.tags?.join(', ') ?? ''}
                            className="w-full h-12 px-4 mt-1.5 rounded-xl border border-neutral-200 bg-neutral-50/50 focus:bg-white focus:border-sai-pink-dark outline-none text-sm text-sai-charcoal"
                            placeholder="Comma separated, e.g. Contains Nuts, Eggless"
                        />
                    </div>
                </div>

                <div className="pt-6 mt-6 border-t border-neutral-100 flex flex-wrap gap-x-8 gap-y-4">
                    <label className="flex items-center gap-3 cursor-pointer min-h-[36px]">
                        <input
                            type="checkbox"
                            id="is_available"
                            name="is_available"
                            defaultChecked={product ? product.is_available : true}
                            className="w-5 h-5 accent-emerald-600 rounded"
                        />
                        <span className="text-sm font-semibold text-sai-charcoal">Available on Storefront</span>
                    </label>

                    {!isCustomCake && (
                        <label className="flex items-center gap-3 cursor-pointer min-h-[36px]">
                            <input
                                type="checkbox"
                                id="customizable"
                                name="customizable"
                                defaultChecked={product ? product.customizable : false}
                                className="w-5 h-5 accent-sai-pink-dark rounded"
                            />
                            <span className="text-sm font-semibold text-sai-charcoal">Allow Custom Options</span>
                        </label>
                    )}
                </div>
            </div>

            {isCustomCake && (
                <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-200 flex items-start gap-3">
                    <MessageCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                        <h4 className="text-sm font-bold text-emerald-900">Quote-Based Custom Cake</h4>
                        <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                            Custom cakes do not use a fixed checkout price. Customers configure options and request a quote on WhatsApp. Manage available cake options below.
                        </p>
                    </div>
                </div>
            )}
        </form>
    );
}
