'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Star, ShoppingCart, ChevronDown, Monitor, Smartphone, ArrowLeft, MessageCircle } from 'lucide-react';
import type { Product } from '@/types';
import { cn } from '@/lib/utils';
import AllergenBadge from '@/app/components/AllergenBadge';

export default function ProductLivePreview({ product }: { product: Partial<Product> }) {
    const [viewMode, setViewMode] = useState<'desktop' | 'mobile'>('desktop');

    const price = Number(product.base_price) || 0;
    const name = product.name || 'Product Name';
    const description = product.description || 'Description will appear here.';
    const imageUrl = product.image_url || '';
    const isCustomCake = product.product_type === 'cake';
    const isCustomizable = Boolean(product.customizable);
    const hasStats = Boolean(product.id);

    return (
        <div className="bg-white p-6 md:p-8 rounded-2xl border border-neutral-200 shadow-sm h-full flex flex-col">
            <div className="flex items-center justify-between mb-6 gap-4">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-sai-charcoal">Live Preview</h2>
                    <p className="text-xs font-medium text-neutral-500 mt-1">
                        Preview unsaved changes before publishing.
                    </p>
                </div>

                <div className="flex items-center gap-1 bg-neutral-100 p-1 rounded-xl">
                    <button
                        type="button"
                        onClick={() => setViewMode('desktop')}
                        className={cn(
                            'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                            viewMode === 'desktop' ? 'bg-white text-sai-charcoal shadow-sm' : 'text-neutral-600 hover:text-sai-charcoal'
                        )}
                    >
                        <Monitor className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Desktop</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => setViewMode('mobile')}
                        className={cn(
                            'flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors',
                            viewMode === 'mobile' ? 'bg-white text-sai-charcoal shadow-sm' : 'text-neutral-600 hover:text-sai-charcoal'
                        )}
                    >
                        <Smartphone className="w-4 h-4" aria-hidden="true" />
                        <span className="hidden sm:inline">Mobile</span>
                    </button>
                </div>
            </div>

            <div className="flex-1 bg-neutral-50 rounded-xl border-2 border-dashed border-neutral-200 overflow-hidden flex items-center justify-center p-4 xl:p-8 min-h-[560px]">
                {viewMode === 'desktop' ? (
                    <div className="bg-white rounded-3xl w-full max-w-[880px] h-[540px] shadow-xl overflow-hidden flex flex-row border border-neutral-200">
                        <div className="w-2/5 flex flex-col h-full bg-neutral-50 border-r border-neutral-100">
                            <div className="flex-1 p-6 flex items-center justify-center">
                                <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-white border border-neutral-200">
                                    {imageUrl ? (
                                        <Image src={imageUrl} alt={name} fill className="object-cover" unoptimized />
                                    ) : (
                                        <div className="w-full h-full bg-neutral-100 flex items-center justify-center text-sm text-neutral-500">
                                            No image uploaded
                                        </div>
                                    )}
                                </div>
                            </div>
                            {hasStats && (
                                <div className="p-5 border-t border-neutral-200 bg-white flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="bg-amber-50 p-2 rounded-lg">
                                            <Star className="w-4 h-4 fill-amber-400 text-amber-400" aria-hidden="true" />
                                        </div>
                                        <div>
                                            <span className="font-bold text-lg text-sai-charcoal">
                                                {(product.average_rating ?? 0).toFixed(1)}
                                            </span>
                                            <span className="text-neutral-500 text-xs ml-1">/ 5.0</span>
                                            <span className="block text-xs text-neutral-500">{product.review_count ?? 0} reviews</span>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[11px] text-neutral-500 uppercase font-semibold block">Sold</span>
                                        <span className="font-bold text-lg text-sai-charcoal">{product.times_sold ?? 0}</span>
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="w-3/5 flex flex-col h-full bg-white">
                            <div className="flex-1 overflow-y-auto p-6 space-y-5">
                                <div>
                                    <h3 className="text-2xl font-serif font-bold text-sai-charcoal mb-2">{name}</h3>
                                    {product.tags && product.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mb-3 text-xs">
                                            {product.tags.map((t) => (
                                                <AllergenBadge key={t} tag={t} />
                                            ))}
                                        </div>
                                    )}
                                    <p className="text-neutral-600 leading-relaxed text-sm whitespace-pre-wrap">{description}</p>
                                </div>
                                {!isCustomCake && isCustomizable && (
                                    <div className="border-t border-neutral-100 pt-5">
                                        <h4 className="font-semibold text-base mb-3 text-sai-charcoal">Customize Your Order</h4>
                                        <div className="w-full px-4 py-3 border border-neutral-200 rounded-xl bg-neutral-50 flex justify-between items-center text-sm text-neutral-500">
                                            Select options <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="px-6 py-5 border-t border-neutral-100 bg-white">
                                {isCustomCake ? (
                                    <div className="w-full h-12 bg-sai-charcoal text-white rounded-xl font-semibold flex items-center justify-center gap-2 text-sm">
                                        <MessageCircle className="w-4 h-4" aria-hidden="true" />
                                        Request Quote on WhatsApp
                                    </div>
                                ) : (
                                    <>
                                        <div className="text-xs text-neutral-500 mb-1">Base Price</div>
                                        <div className="text-2xl font-bold font-serif text-sai-charcoal mb-3">
                                            RM {price.toFixed(2)}
                                        </div>
                                        <div className="w-full h-12 bg-sai-charcoal text-white rounded-xl font-semibold flex items-center justify-center gap-2 text-sm">
                                            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                                            Add to Cart
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="w-[340px] h-[600px] bg-white rounded-[36px] border-8 border-neutral-900 shadow-xl overflow-hidden flex flex-col">
                        <div className="bg-white border-b border-neutral-200 px-4 py-3 flex items-center gap-2 text-sai-charcoal">
                            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                            <span className="font-medium text-sm">Back</span>
                        </div>

                        <div className="flex-1 overflow-y-auto bg-white">
                            <div className="w-full aspect-square relative bg-neutral-100 border-b border-neutral-200">
                                {imageUrl ? (
                                    <Image src={imageUrl} alt={name} fill className="object-cover" unoptimized />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-sm text-neutral-500">
                                        No image uploaded
                                    </div>
                                )}
                            </div>

                            <div className="p-4 space-y-3">
                                <h3 className="text-2xl font-serif font-bold text-sai-charcoal">{name}</h3>
                                {product.tags && product.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1.5 text-xs">
                                        {product.tags.map((t) => (
                                            <AllergenBadge key={t} tag={t} />
                                        ))}
                                    </div>
                                )}
                                <p className="text-neutral-600 text-sm leading-relaxed whitespace-pre-wrap">{description}</p>
                            </div>
                        </div>

                        <div className="border-t border-neutral-200 p-4 bg-white">
                            {isCustomCake ? (
                                <div className="w-full h-11 bg-sai-charcoal text-white rounded-xl font-semibold flex items-center justify-center gap-2 text-sm">
                                    <MessageCircle className="w-4 h-4" aria-hidden="true" />
                                    Request Quote
                                </div>
                            ) : (
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <span className="text-[11px] text-neutral-500 block">Price</span>
                                        <span className="font-serif text-lg font-bold text-sai-charcoal">
                                            RM {price.toFixed(2)}
                                        </span>
                                    </div>
                                    <div className="flex-1 h-11 bg-sai-charcoal text-white rounded-xl font-semibold flex items-center justify-center gap-2 text-sm">
                                        <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                                        Add to Cart
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
