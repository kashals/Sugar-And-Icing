'use client';

import { useState } from 'react';
import { Eye, SlidersHorizontal } from 'lucide-react';
import { ProductForm, type ProductCategoryItem } from './ProductForm';
import ProductLivePreview from './ProductLivePreview';
import ProductOptionsManager from './ProductOptionsManager';
import type { ProductDraftRecord } from '../_actions';
import type { Product } from '@/types';
import { parseSafeCurrency } from '@/lib/input-guards';
import { cn } from '@/lib/utils';

interface ProductEditorClientProps {
    initialProduct?: Product;
    initialDraft?: ProductDraftRecord | null;
    initialCategories?: ProductCategoryItem[];
    initialOptionCounts?: Record<string, number>;
}

export function ProductEditorClient({
    initialProduct,
    initialDraft,
    initialCategories,
    initialOptionCounts,
}: ProductEditorClientProps) {
    const draft = !initialProduct ? initialDraft?.payload : undefined;
    const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
    const [activeProductType, setActiveProductType] = useState<string>(
        initialProduct?.product_type ??
            (draft?.topCategory === 'custom_cake' ? 'cake' : (draft?.productType || 'other'))
    );
    const [isCustomizable, setIsCustomizable] = useState<boolean>(
        initialProduct
            ? Boolean(initialProduct.customizable || initialProduct.product_type === 'cake')
            : Boolean(draft?.customizable || draft?.topCategory === 'custom_cake')
    );
    const [selectedCategoryName, setSelectedCategoryName] = useState<string>(() => {
        if (initialProduct?.product_type === 'cake' || draft?.topCategory === 'custom_cake') {
            return 'Custom Cakes';
        }
        const catId = initialProduct?.category_id ?? draft?.selectedCategoryId ?? '';
        const found = initialCategories?.find((c) => c.id === catId)?.name;
        return found ?? 'Other Treats';
    });
    const [optionCounts, setOptionCounts] = useState<Record<string, number>>(
        initialOptionCounts ?? {}
    );
    const [previewState, setPreviewState] = useState<Partial<Product>>(
        initialProduct ?? {
            name: draft?.name ?? '',
            description: draft?.description ?? '',
            base_price: draft ? parseSafeCurrency(draft.basePrice) : 0,
            premium_price: draft?.premiumPrice ? parseSafeCurrency(draft.premiumPrice) : null,
            size_variant: draft?.sizeVariant || null,
            image_url: draft?.mainImageUrls?.[0] ?? '',
            category_id: draft?.selectedCategoryId ?? '',
            product_type:
                draft?.topCategory === 'custom_cake' ? 'cake' : (draft?.productType || 'other'),
            is_available: draft?.isAvailable ?? true,
            customizable: draft?.topCategory === 'custom_cake' ? true : (draft?.customizable ?? false),
            tags: draft?.tags ?? [],
            gallery_images: draft?.galleryUrls ?? [],
        }
    );

    const handleFormChange = (newData: Partial<Product>) => {
        setPreviewState((prev) => ({ ...prev, ...newData }));
    };

    const handleOptionCountChange = (type: string, count: number) => {
        setOptionCounts((prev) => ({ ...prev, [type]: count }));
    };

    const showOptionsSection = Boolean(activeProductType && (activeProductType === 'cake' || isCustomizable));

    return (
        <div className="flex flex-col gap-6 w-full">
            <div className="inline-flex items-center gap-1 p-1 bg-surface border border-hairline rounded-xl w-full sm:w-fit">
                <button
                    type="button"
                    aria-pressed={activeTab === 'edit'}
                    onClick={() => setActiveTab('edit')}
                    className={cn(
                        'flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 h-9 rounded-lg text-sm font-medium transition-colors',
                        activeTab === 'edit'
                            ? 'bg-ink text-canvas'
                            : 'text-ink-secondary hover:text-ink hover:bg-canvas/70'
                    )}
                >
                    <SlidersHorizontal className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                    Edit details
                </button>
                <button
                    type="button"
                    aria-pressed={activeTab === 'preview'}
                    onClick={() => setActiveTab('preview')}
                    className={cn(
                        'flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 h-9 rounded-lg text-sm font-medium transition-colors',
                        activeTab === 'preview'
                            ? 'bg-ink text-canvas'
                            : 'text-ink-secondary hover:text-ink hover:bg-canvas/70'
                    )}
                >
                    <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                    Live preview
                </button>
            </div>

            <div className="w-full">
                <div className={cn('w-full', activeTab === 'edit' ? 'block' : 'hidden')}>
                    <ProductForm
                        product={initialProduct}
                        initialDraft={initialDraft}
                        initialCategories={initialCategories}
                        optionCounts={optionCounts}
                        onChange={handleFormChange}
                        onProductTypeChange={setActiveProductType}
                        onCustomizableChange={setIsCustomizable}
                        onCategoryNameChange={setSelectedCategoryName}
                        afterFieldsSlot={
                            showOptionsSection ? (
                                <ProductOptionsManager
                                    productType={activeProductType}
                                    onCountChange={handleOptionCountChange}
                                />
                            ) : null
                        }
                    />
                </div>

                {activeTab === 'preview' && (
                    <div className="w-full">
                        <ProductLivePreview
                            product={previewState}
                            categoryName={selectedCategoryName}
                        />
                    </div>
                )}
            </div>
        </div>
    );
}
