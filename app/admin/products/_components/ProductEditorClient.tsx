'use client';

import { useState } from 'react';
import { ProductForm } from './ProductForm';
import ProductLivePreview from './ProductLivePreview';
import ProductOptionsManager from './ProductOptionsManager';
import type { Product } from '@/types';
import { cn } from '@/lib/utils';

export function ProductEditorClient({ initialProduct }: { initialProduct?: Product }) {
    const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
    const [activeProductType, setActiveProductType] = useState<string>(
        initialProduct?.product_type ?? 'other'
    );
    const [previewState, setPreviewState] = useState<Partial<Product>>(
        initialProduct ?? {
            name: '',
            description: '',
            base_price: 0,
            image_url: '',
            category_id: '',
            product_type: 'other',
            is_available: true,
            customizable: false,
        }
    );

    const handleFormChange = (newData: Partial<Product>) => {
        setPreviewState((prev) => ({ ...prev, ...newData }));
    };

    return (
        <div className="flex flex-col gap-6 w-full">
            <div className="flex items-center gap-2 p-1.5 bg-neutral-100 rounded-xl w-fit">
                <button
                    type="button"
                    onClick={() => setActiveTab('edit')}
                    className={cn(
                        'px-6 py-2 min-h-[40px] rounded-lg text-sm font-semibold transition-colors',
                        activeTab === 'edit' ? 'bg-white text-sai-charcoal shadow-sm' : 'text-neutral-600 hover:text-sai-charcoal'
                    )}
                >
                    Edit Details
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab('preview')}
                    className={cn(
                        'px-6 py-2 min-h-[40px] rounded-lg text-sm font-semibold transition-colors',
                        activeTab === 'preview' ? 'bg-white text-sai-charcoal shadow-sm' : 'text-neutral-600 hover:text-sai-charcoal'
                    )}
                >
                    Live Preview
                </button>
            </div>

            <div className="w-full relative">
                <div className={cn('w-full', activeTab === 'edit' ? 'block' : 'hidden')}>
                    <ProductForm
                        product={initialProduct}
                        onChange={handleFormChange}
                        onProductTypeChange={setActiveProductType}
                    />

                    {activeProductType && (
                        <div className="mt-8">
                            <ProductOptionsManager productType={activeProductType} />
                        </div>
                    )}
                </div>

                {activeTab === 'preview' && (
                    <div className="w-full">
                        <ProductLivePreview product={previewState} />
                    </div>
                )}
            </div>
        </div>
    );
}
