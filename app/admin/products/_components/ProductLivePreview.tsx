'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
    Star,
    ShoppingCart,
    ChevronDown,
    MessageCircle,
    Info,
    LayoutGrid,
    FileText,
    EyeOff,
} from 'lucide-react';
import type { Product } from '@/types';
import { cn, formatCurrency } from '@/lib/utils';
import { parseSafeCurrency } from '@/lib/input-guards';
import AllergenBadge from '@/app/components/AllergenBadge';
import ProductCard from '@/app/components/ProductCard';
import ProductListItem from '@/app/components/ProductListItem';
import GalleryCard from '@/app/components/GalleryCard';
import GalleryListItem from '@/app/components/GalleryListItem';

interface ProductLivePreviewProps {
    product: Partial<Product>;
    categoryName?: string;
}

export default function ProductLivePreview({
    product,
    categoryName,
}: ProductLivePreviewProps) {
    const [previewTab, setPreviewTab] = useState<'card' | 'detail'>('card');

    const safePrice = parseSafeCurrency(product.base_price);
    const name = product.name?.trim() || 'Untitled product';
    const description = product.description?.trim() || 'Baked fresh to order in Brickfields.';
    const imageUrl = product.image_url?.trim() || '';
    const galleryImages = [imageUrl, ...(product.gallery_images ?? [])].filter(Boolean);
    const isCustomCake = product.product_type === 'cake';
    const isCustomizable = Boolean(product.customizable);
    const isAvailable = product.is_available !== false;
    const displayCategory = categoryName?.trim() || (isCustomCake ? 'Custom Cakes' : 'Other Treats');
    const tags = product.tags ?? [];

    return (
        <section className="bg-surface p-4 sm:p-6 rounded-2xl border border-hairline flex flex-col gap-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-base font-semibold text-ink">Customer preview</h2>
                    <p className="text-xs text-ink-muted mt-0.5">
                        Shows how this item appears on your storefront before you save.
                    </p>
                </div>

                <div
                    role="group"
                    aria-label="Preview format"
                    className="inline-flex items-center gap-1 bg-canvas border border-hairline p-1 rounded-xl w-fit"
                >
                    <button
                        type="button"
                        aria-pressed={previewTab === 'card'}
                        onClick={() => setPreviewTab('card')}
                        className={cn(
                            'inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors',
                            previewTab === 'card'
                                ? 'bg-ink text-canvas'
                                : 'text-ink-secondary hover:text-ink'
                        )}
                    >
                        <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                        Menu card
                    </button>
                    <button
                        type="button"
                        aria-pressed={previewTab === 'detail'}
                        onClick={() => setPreviewTab('detail')}
                        className={cn(
                            'inline-flex items-center gap-1.5 px-3 h-8 rounded-lg text-xs font-medium transition-colors',
                            previewTab === 'detail'
                                ? 'bg-ink text-canvas'
                                : 'text-ink-secondary hover:text-ink'
                        )}
                    >
                        <FileText className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                        Product page
                    </button>
                </div>
            </div>

            {!isAvailable && (
                <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-subtle border border-hairline text-xs text-ink-secondary">
                    <EyeOff className="w-3.5 h-3.5 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    <span>Currently hidden from customers. Turn on availability in Edit details to publish it.</span>
                </div>
            )}

            <div className="bg-canvas rounded-xl border border-hairline p-4 sm:p-6">
                {previewTab === 'card' ? (
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
                        <div className="flex flex-col items-center min-w-0">
                            <div className="w-full max-w-[380px] mx-auto space-y-2.5">
                                <p className="text-xs font-medium text-ink-muted">
                                    Mobile menu view
                                </p>
                                <div className="pointer-events-none select-none">
                                    {isCustomCake ? (
                                        <GalleryListItem
                                            name={name}
                                            description={description}
                                            image_url={imageUrl || undefined}
                                            onRequestQuote={() => {}}
                                        />
                                    ) : (
                                        <ProductListItem
                                            productId="preview"
                                            name={name}
                                            price={safePrice}
                                            description={description}
                                            category={displayCategory}
                                            image_url={imageUrl || undefined}
                                            tags={tags}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col items-center min-w-0">
                            <div className="w-full max-w-[360px] mx-auto space-y-2.5">
                                <p className="text-xs font-medium text-ink-muted">
                                    Desktop menu card
                                </p>
                                <div className="pointer-events-none select-none">
                                    {isCustomCake ? (
                                        <GalleryCard
                                            name={name}
                                            description={description}
                                            image_url={imageUrl || undefined}
                                            onRequestQuote={() => {}}
                                        />
                                    ) : (
                                        <ProductCard
                                            productId="preview"
                                            name={name}
                                            price={safePrice}
                                            description={description}
                                            category={displayCategory}
                                            image_url={imageUrl || undefined}
                                            tags={tags}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                ) : isCustomCake ? (
                    <div className="bg-surface rounded-2xl border border-hairline overflow-hidden shadow-[var(--shadow-card)] max-w-4xl mx-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-2">
                            <div className="bg-subtle relative aspect-[4/3] lg:aspect-auto lg:min-h-[420px] border-b lg:border-b-0 lg:border-r border-hairline">
                                {imageUrl ? (
                                    <Image
                                        src={imageUrl}
                                        alt={name}
                                        fill
                                        sizes="(max-width: 1024px) 100vw, 440px"
                                        className="object-cover"
                                        unoptimized={imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')}
                                    />
                                ) : (
                                    <div className="w-full h-full flex items-center justify-center text-sm text-ink-muted">
                                        No photo added yet
                                    </div>
                                )}
                            </div>

                            <div className="p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
                                <div className="space-y-4 min-w-0">
                                    <div className="min-w-0">
                                        <h3 className="text-2xl sm:text-3xl font-serif font-medium text-ink break-words [overflow-wrap:anywhere]">
                                            {name}
                                        </h3>
                                        {product.size_variant && (
                                            <span className="inline-block mt-2 px-2.5 py-0.5 rounded-md bg-subtle border border-hairline text-xs text-ink-secondary">
                                                {product.size_variant}
                                            </span>
                                        )}
                                    </div>

                                    <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                        {description}
                                    </p>

                                    <div className="bg-blush rounded-[10px] p-3 border border-blush-border flex gap-2 items-start">
                                        <Info className="w-4 h-4 text-rose shrink-0 mt-0.5" strokeWidth={1.6} aria-hidden="true" />
                                        <p className="text-xs text-ink-secondary leading-relaxed">
                                            Reference design. Customers choose size, flavor, and frosting when requesting a quote.
                                        </p>
                                    </div>
                                </div>

                                <div className="pt-4 border-t border-hairline space-y-2.5">
                                    {safePrice > 0 && (
                                        <p className="text-xs text-ink-secondary">
                                            Guide price from{' '}
                                            <span className="font-semibold text-ink tabular-nums">
                                                {formatCurrency(safePrice)}
                                            </span>
                                        </p>
                                    )}
                                    <div className="w-full min-h-[44px] px-4 rounded-[10px] bg-rose text-surface text-sm font-medium flex items-center justify-center gap-2">
                                        <MessageCircle className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                                        Request quote on WhatsApp
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="bg-surface rounded-2xl border border-hairline overflow-hidden shadow-[var(--shadow-card)] max-w-4xl mx-auto">
                        <div className="grid grid-cols-1 lg:grid-cols-12">
                            <div className="lg:col-span-5 bg-subtle border-b lg:border-b-0 lg:border-r border-hairline flex flex-col justify-between">
                                <div className="p-4 sm:p-5 space-y-3">
                                    <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-surface border border-hairline">
                                        {imageUrl ? (
                                            <Image
                                                src={imageUrl}
                                                alt={name}
                                                fill
                                                sizes="(max-width: 1024px) 100vw, 360px"
                                                className="object-cover"
                                                unoptimized={imageUrl.startsWith('blob:') || imageUrl.startsWith('data:')}
                                            />
                                        ) : (
                                            <div className="w-full h-full bg-canvas flex items-center justify-center text-sm text-ink-muted">
                                                No photo added yet
                                            </div>
                                        )}
                                    </div>

                                    {galleryImages.length > 1 && (
                                        <div className="flex items-center gap-2 overflow-x-auto scrollbar-hide">
                                            {galleryImages.slice(0, 5).map((img, i) => (
                                                <div
                                                    key={`${img}-${i}`}
                                                    className="relative w-12 h-12 rounded-lg overflow-hidden border border-hairline bg-surface shrink-0"
                                                >
                                                    <Image
                                                        src={img}
                                                        alt={`${name} thumbnail ${i + 1}`}
                                                        fill
                                                        sizes="48px"
                                                        className="object-cover"
                                                        unoptimized={img.startsWith('blob:') || img.startsWith('data:')}
                                                    />
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <div className="px-5 py-4 border-t border-hairline bg-surface flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="bg-[#FEF6E7] p-2 rounded-[10px]">
                                            <Star className="w-4 h-4 fill-[#C88A1E] text-[#C88A1E]" aria-hidden="true" />
                                        </div>
                                        <div className="tabular-nums">
                                            <span className="font-semibold text-base text-ink">
                                                {(product.average_rating ?? 0).toFixed(1)}
                                            </span>
                                            <span className="text-ink-muted text-xs ml-1">/ 5.0</span>
                                            <span className="block text-xs text-ink-muted">
                                                {product.review_count ?? 0} reviews
                                            </span>
                                        </div>
                                    </div>
                                    <div className="text-right tabular-nums">
                                        <span className="text-xs text-ink-muted block">Sold</span>
                                        <span className="font-semibold text-base text-ink">
                                            {product.times_sold ?? 0}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            <div className="lg:col-span-7 p-5 sm:p-6 flex flex-col justify-between gap-5 min-w-0">
                                <div className="space-y-4 min-w-0">
                                    <div className="min-w-0">
                                        <p className="text-xs font-medium text-ink-muted mb-1 truncate">
                                            {displayCategory}
                                        </p>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-2xl sm:text-3xl font-serif font-medium text-ink break-words [overflow-wrap:anywhere]">
                                                {name}
                                            </h3>
                                            {product.size_variant && (
                                                <span className="px-2 py-0.5 rounded-md bg-subtle border border-hairline text-xs text-ink-secondary shrink-0">
                                                    {product.size_variant}
                                                </span>
                                            )}
                                        </div>
                                    </div>

                                    {tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                            {tags.map((t) => (
                                                <AllergenBadge key={t} tag={t} />
                                            ))}
                                        </div>
                                    )}

                                    <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
                                        {description}
                                    </p>

                                    {isCustomizable && (
                                        <div className="border-t border-hairline pt-4 space-y-2">
                                            <p className="text-sm font-medium text-ink">
                                                Customize your order
                                            </p>
                                            <div className="w-full h-11 px-3.5 border border-border-strong rounded-[10px] bg-canvas flex justify-between items-center text-sm text-ink-muted">
                                                <span>Select flavor, frosting, or toppings</span>
                                                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                    <div>
                                        <span className="text-xs text-ink-muted block">Price</span>
                                        <span className="text-2xl font-serif font-medium text-ink tabular-nums">
                                            {formatCurrency(safePrice)}
                                        </span>
                                    </div>
                                    <div className="sm:min-w-[180px] h-11 px-5 bg-ink text-canvas rounded-[10px] font-medium flex items-center justify-center gap-2 text-sm">
                                        <ShoppingCart className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                                        Add to cart
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </section>
    );
}
