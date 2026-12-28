'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { X, Star, ShoppingCart, ChevronDown, Check, Info, MessageSquare } from 'lucide-react';
import { StartQuoteModal } from './chat/StartQuoteModal';
import { createClient } from '@/lib/supabase/client';
import { fetchUserProfile } from '@/lib/services/authService';
import AllergenBadge from './AllergenBadge';
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext } from '@/components/ui/carousel';
import { useCart } from '@/hooks/useCart';
import { trackAddToCart, trackViewItem } from '@/lib/analytics';
import type { Product } from '@/types';
import { Modal } from './ui/Modal';
import {
    calculateLineTotal,
    createStableMetadataKey,
    normalizeItemMetadata,
    type PricingOption,
} from '@/lib/pricing';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ProductOption {
    id: string;
    product_type: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
    description?: string | null;
}

interface ReviewItem {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    is_anonymous?: boolean | null;
    profiles?: {
        first_name: string | null;
        username?: string | null;
    } | null;
}

interface ProductDetailModalProps {
    productId: string;
    isOpen: boolean;
    onClose: () => void;
}

const REVIEWS_PAGE_SIZE = 5;

export default function ProductDetailModal({ productId, isOpen, onClose }: ProductDetailModalProps) {
    const supabase = createClient();
    const [product, setProduct] = useState<Product | null>(null);
    const [options, setOptions] = useState<ProductOption[]>([]);
    const [reviews, setReviews] = useState<ReviewItem[]>([]);
    const [reviewsPage, setReviewsPage] = useState(0);
    const [reviewsHasMore, setReviewsHasMore] = useState(false);
    const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
    const [loading, setLoading] = useState(true);
    const [selectedSize, setSelectedSize] = useState('');
    const [selectedBase, setSelectedBase] = useState('');
    const [selectedFrosting, setSelectedFrosting] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [designNotes, setDesignNotes] = useState('');
    const [selectedTopping, setSelectedTopping] = useState('None');
    const [selectedDietaryOptions, setSelectedDietaryOptions] = useState<string[]>([]);
    const [isAdded, setIsAdded] = useState(false);
    const [loadingMoreReviews, setLoadingMoreReviews] = useState(false);
    const [quoteModalOpen, setQuoteModalOpen] = useState(false);

    const applyUserPreferences = useCallback(async (loadedOptions: ProductOption[], productType: string) => {
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;
            const profile = await fetchUserProfile(user.id).catch(() => null);
            if (!profile) return;

            const baseOpts = loadedOptions.filter((opt) => opt.option_category === 'base');
            const frostingOpts = loadedOptions.filter((opt) => opt.option_category === 'frosting');
            const dietaryOpts = loadedOptions.filter((opt) => opt.option_category === 'dietary');

            const findMatch = (list: ProductOption[], favs: string[]) => {
                for (const fav of favs) {
                    const lower = fav.toLowerCase();
                    const exact = list.find((opt) => opt.option_name.toLowerCase() === lower);
                    if (exact) return exact;
                    const wordMatch = list.find((opt) => {
                        const optWords = opt.option_name.toLowerCase().split(/[\s\-_]/);
                        const favWords = lower.split(/[\s\-_]/);
                        return optWords.some((w) => favWords.includes(w));
                    });
                    if (wordMatch) return wordMatch;
                }
                return null;
            };

            if (profile.dietary_restrictions?.length && dietaryOpts.length > 0) {
                const matches = dietaryOpts
                    .filter((opt) => profile.dietary_restrictions?.includes(opt.option_name))
                    .map((opt) => opt.option_name);
                if (matches.length > 0) setSelectedDietaryOptions(matches);
            }

            if (profile.favorite_flavors?.length && baseOpts.length > 0) {
                const match = findMatch(baseOpts, profile.favorite_flavors);
                if (match && !(productType === 'cupcake_basic' && match.is_premium)) {
                    setSelectedBase(match.option_name);
                }
            }

            if (profile.favorite_frosting && frostingOpts.length > 0) {
                const match = findMatch(frostingOpts, [profile.favorite_frosting]);
                if (match && !(productType === 'cupcake_basic' && match.is_premium)) {
                    setSelectedFrosting(match.option_name);
                }
            }
        } catch (err) {
            console.error('Error loading user preferences:', err instanceof Error ? err.message : 'unknown');
        }
    }, [supabase]);

    useEffect(() => {
        if (!isOpen || !productId) return;
        let active = true;

        async function load() {
            setLoading(true);
            setSelectedSize('');
            setSelectedBase('');
            setSelectedFrosting('');
            setSelectedTopping('None');
            setSelectedDietaryOptions([]);
            setQuantity(1);
            setDesignNotes('');
            setIsAdded(false);

            try {
                const { data: productData, error: productError } = await supabase
                    .from('products')
                    .select('*')
                    .eq('id', productId)
                    .eq('is_available', true)
                    .single();

                if (!active) return;
                if (productError || !productData) {
                    setProduct(null);
                    setLoading(false);
                    return;
                }

                setProduct(productData as unknown as Product);
                trackViewItem({
                    item_id: productData.id,
                    item_name: productData.name,
                    item_category: productData.product_type,
                    price: Number(productData.base_price) || 0,
                });

                if (productData.customizable) {
                    const { data: optionsData } = await supabase
                        .from('product_options')
                        .select('id, product_type, option_category, option_name, is_premium, price_modifier, description')
                        .eq('product_type', productData.product_type);

                    if (!active) return;
                    const loaded = (optionsData ?? []) as ProductOption[];
                    setOptions(loaded);
                    await applyUserPreferences(loaded, productData.product_type);
                } else {
                    setOptions([]);
                }

                const { data: reviewsData } = await supabase
                    .from('reviews')
                    .select('id, rating, comment, created_at, is_anonymous, profiles:user_id(first_name, username)')
                    .eq('product_id', productId)
                    .order('created_at', { ascending: false })
                    .range(0, REVIEWS_PAGE_SIZE - 1);

                if (active && reviewsData) {
                    const normalized: ReviewItem[] = reviewsData.map((row) => ({
                        id: row.id,
                        rating: row.rating,
                        comment: row.comment,
                        created_at: row.created_at ?? '',
                        is_anonymous: row.is_anonymous,
                        profiles: Array.isArray(row.profiles) ? (row.profiles[0] ?? null) : (row.profiles ?? null),
                    }));
                    setReviews(normalized);
                    setReviewsPage(1);
                    setReviewsHasMore(reviewsData.length === REVIEWS_PAGE_SIZE);
                }

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    const { trackProductView } = await import('@/lib/services/recentlyViewedService');
                    await trackProductView(user.id, productData.id);
                }
            } catch (err) {
                console.error('Error fetching product details:', err instanceof Error ? err.message : 'unknown');
                if (active) setProduct(null);
            } finally {
                if (active) setLoading(false);
            }
        }

        void load();
        return () => { active = false; };
    }, [isOpen, productId, supabase, applyUserPreferences]);

    const loadMoreReviews = async () => {
        if (!product || !reviewsHasMore) return;
        setLoadingMoreReviews(true);
        try {
            const start = reviewsPage * REVIEWS_PAGE_SIZE;
            const end = start + REVIEWS_PAGE_SIZE - 1;
            const { data } = await supabase
                .from('reviews')
                .select('id, rating, comment, created_at, is_anonymous, profiles:user_id(first_name, username)')
                .eq('product_id', product.id)
                .order('created_at', { ascending: false })
                .range(start, end);

            if (data && data.length > 0) {
                const normalized: ReviewItem[] = data.map((row) => ({
                    id: row.id,
                    rating: row.rating,
                    comment: row.comment,
                    created_at: row.created_at ?? '',
                    is_anonymous: row.is_anonymous,
                    profiles: Array.isArray(row.profiles) ? (row.profiles[0] ?? null) : (row.profiles ?? null),
                }));
                setReviews((prev) => [...prev, ...normalized]);
                setReviewsPage((prev) => prev + 1);
                setReviewsHasMore(data.length === REVIEWS_PAGE_SIZE);
            } else {
                setReviewsHasMore(false);
            }
        } finally {
            setLoadingMoreReviews(false);
        }
    };

    const images = useMemo(
        () => [product?.image_url, ...(product?.gallery_images ?? [])].filter((u): u is string => Boolean(u)),
        [product]
    );

    const sizeOptions = useMemo(() => options.filter((opt) => opt.option_category === 'size'), [options]);
    const baseOptions = useMemo(() => options.filter((opt) => opt.option_category === 'base'), [options]);
    const frostingOptions = useMemo(() => options.filter((opt) => opt.option_category === 'frosting'), [options]);
    const toppingOptions = useMemo(() => options.filter((opt) => opt.option_category === 'topping'), [options]);
    const dietaryOptions = useMemo(() => options.filter((opt) => opt.option_category === 'dietary'), [options]);

    const pricingOptions: PricingOption[] = useMemo(
        () =>
            options.map((opt) => ({
                id: opt.id,
                product_type: opt.product_type,
                option_category: opt.option_category,
                option_name: opt.option_name,
                is_premium: opt.is_premium,
                price_modifier: opt.price_modifier,
            })),
        [options]
    );

    const currentMetadata = useMemo(
        () =>
            normalizeItemMetadata({
                size: selectedSize || undefined,
                base: selectedBase || undefined,
                frosting: selectedFrosting || undefined,
                topping: selectedTopping !== 'None' ? selectedTopping : undefined,
                dietary: selectedDietaryOptions,
                notes: designNotes.trim() || undefined,
            }),
        [selectedSize, selectedBase, selectedFrosting, selectedTopping, selectedDietaryOptions, designNotes]
    );

    const { unitPrice, lineTotal } = useMemo(() => {
        if (!product) return { unitPrice: 0, lineTotal: 0 };
        return calculateLineTotal(
            {
                id: product.id,
                name: product.name,
                product_type: product.product_type,
                base_price: product.base_price,
                premium_price: product.premium_price,
                customizable: product.customizable,
            },
            pricingOptions,
            currentMetadata as unknown as Record<string, unknown>,
            quantity
        );
    }, [product, pricingOptions, currentMetadata, quantity]);

    const missingRequired =
        Boolean(product?.customizable) &&
        ((sizeOptions.length > 0 && !selectedSize) ||
            (baseOptions.length > 0 && !selectedBase) ||
            (frostingOptions.length > 0 && !selectedFrosting));

    const isCupcakeSet =
        product?.product_type === 'cupcake' ||
        product?.product_type === 'cupcake_basic' ||
        product?.product_type === 'cupcake_premium';

    const handleAddToCart = async () => {
        if (!product || missingRequired) return;
        const metaKey = createStableMetadataKey(currentMetadata as unknown as Record<string, unknown>);
        await useCart.getState().addItem({
            id: `${product.id}::${metaKey}`,
            productId: product.id,
            name: product.name,
            price: unitPrice,
            image_url: images[0] ?? null,
            quantity,
            description: product.description,
            category: product.product_type,
            metadata: currentMetadata as unknown as Record<string, unknown>,
        });
        trackAddToCart({
            item_id: product.id,
            item_name: product.name,
            item_category: product.product_type,
            price: unitPrice,
            quantity,
        });
        setIsAdded(true);
        setTimeout(() => {
            setIsAdded(false);
            onClose();
        }, 900);
    };

    return (
        <>
        <Modal
            isOpen={Boolean(isOpen && productId)}
            onClose={onClose}
            size="2xl"
            zIndex="base"
            ariaLabel={product?.name || 'Product details'}
            panelClassName="h-[90vh] md:h-[85vh] flex flex-col"
        >
            <button
                type="button"
                aria-label="Close product details"
                onClick={onClose}
                className="absolute top-4 right-4 z-20 w-9 h-9 rounded-[9px] bg-surface/95 border border-hairline hover:bg-subtle flex items-center justify-center transition-colors text-ink"
            >
                <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </button>

                        {loading ? (
                            <div className="flex flex-col lg:flex-row h-full overflow-hidden animate-pulse">
                                <div className="lg:w-2/5 p-6 bg-subtle border-r border-hairline flex items-center justify-center">
                                    <div className="aspect-square w-full max-w-[340px] rounded-2xl bg-hairline" />
                                </div>
                                <div className="lg:w-3/5 p-6 space-y-6 bg-surface">
                                    <div className="h-8 w-3/4 bg-subtle rounded-lg" />
                                    <div className="h-4 w-full bg-subtle rounded" />
                                    <div className="h-4 w-5/6 bg-subtle rounded" />
                                    <div className="h-12 w-full bg-canvas rounded-xl" />
                                </div>
                            </div>
                        ) : !product ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-surface">
                                <h2 className="text-2xl font-serif font-medium text-ink mb-2">Product Unavailable</h2>
                                <p className="text-ink-secondary mb-6">This item is no longer available.</p>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="min-h-[44px] px-6 py-2 bg-ink text-canvas rounded-[10px] font-medium hover:bg-rose transition-colors"
                                >
                                    Close
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col lg:flex-row h-full overflow-hidden">
                                <div className="lg:w-2/5 flex flex-col h-full bg-subtle border-r border-hairline">
                                    <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center">
                                        <Carousel className="w-full">
                                            <CarouselContent>
                                                {images.length > 0 ? (
                                                    images.map((img, index) => (
                                                        <CarouselItem key={img}>
                                                            <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-surface border border-hairline">
                                                                <Image
                                                                    src={img}
                                                                    alt={`${product.name} ${index + 1}`}
                                                                    fill
                                                                    sizes="(max-width: 1024px) 90vw, 40vw"
                                                                    className="object-cover"
                                                                />
                                                            </div>
                                                        </CarouselItem>
                                                    ))
                                                ) : (
                                                    <CarouselItem>
                                                        <div className="relative aspect-square w-full rounded-2xl overflow-hidden bg-canvas flex items-center justify-center border border-hairline">
                                                            <span className="text-ink-muted text-sm">No image</span>
                                                        </div>
                                                    </CarouselItem>
                                                )}
                                            </CarouselContent>
                                            {images.length > 1 && (
                                                <>
                                                    <CarouselPrevious className="left-2" />
                                                    <CarouselNext className="right-2" />
                                                </>
                                            )}
                                        </Carousel>
                                    </div>

                                    <div className="p-6 border-t border-hairline bg-surface flex-shrink-0">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-[#FEF6E7] p-2 rounded-[10px]">
                                                    <Star className="w-4 h-4 fill-[#C88A1E] text-[#C88A1E]" aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <div className="flex items-baseline gap-1 tabular-nums">
                                                        <span className="font-semibold text-lg text-ink">
                                                            {(product.average_rating ?? 0).toFixed(1)}
                                                        </span>
                                                        <span className="text-ink-muted text-xs">/ 5.0</span>
                                                    </div>
                                                    <span className="text-xs text-ink-muted tabular-nums">{product.review_count ?? 0} reviews</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs text-ink-muted font-medium mb-0.5">Sold</div>
                                                <div className="font-semibold text-lg text-ink tabular-nums">{product.times_sold ?? 0}</div>
                                            </div>
                                        </div>

                                        <div className="mt-4 pt-4 border-t border-hairline">
                                            <p className="text-xs text-ink-secondary leading-relaxed flex gap-2">
                                                <Info className="w-4 h-4 text-rose flex-shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                <span>Product images are for reference. Customized items may vary slightly.</span>
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:w-3/5 flex flex-col h-full bg-surface relative">
                                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                        <div>
                                            <h2 className="text-3xl font-serif font-medium text-ink mb-2 pr-12">
                                                {product.name}
                                            </h2>

                                            {product.tags && product.tags.length > 0 && (
                                                <div className="flex flex-wrap gap-1 mb-4">
                                                    {product.tags.map((tag) => (
                                                        <AllergenBadge key={tag} tag={tag} />
                                                    ))}
                                                </div>
                                            )}

                                            <p className="text-ink-secondary leading-relaxed text-sm whitespace-pre-wrap">
                                                {product.description || 'No description provided.'}
                                            </p>
                                        </div>

                                        {product.customizable && (
                                            <div className="border-t border-hairline pt-6 space-y-5">
                                                <h3 className="font-semibold text-lg text-ink">Customize your order</h3>

                                                {sizeOptions.length > 0 && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-2 text-ink">Size *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-border-strong rounded-[10px] hover:border-rose transition-colors flex justify-between items-center text-left bg-canvas"
                                                                >
                                                                    <span className="text-sm text-ink font-medium">
                                                                        {selectedSize || 'Select size...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                                                </button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-60 overflow-y-auto">
                                                                {sizeOptions.map((opt) => (
                                                                    <DropdownMenuItem
                                                                        key={opt.id}
                                                                        onSelect={() => setSelectedSize(opt.option_name)}
                                                                        className="py-2.5 cursor-pointer"
                                                                    >
                                                                        {opt.option_name}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold tabular-nums">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                )}

                                                {baseOptions.length > 0 && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-2 text-ink">Base flavor *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-border-strong rounded-[10px] hover:border-rose transition-colors flex justify-between items-center text-left bg-canvas"
                                                                >
                                                                    <span className="text-sm text-ink font-medium">
                                                                        {selectedBase || 'Select flavor...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                                                </button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-60 overflow-y-auto">
                                                                {baseOptions.map((opt) => (
                                                                    <DropdownMenuItem
                                                                        key={opt.id}
                                                                        onSelect={() => setSelectedBase(opt.option_name)}
                                                                        className="py-2.5 cursor-pointer"
                                                                    >
                                                                        {opt.option_name}
                                                                        {opt.is_premium && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold bg-blush px-2 py-0.5 rounded-full">
                                                                                Premium
                                                                            </span>
                                                                        )}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold tabular-nums">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                )}

                                                {frostingOptions.length > 0 && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-2 text-ink">Frosting *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-border-strong rounded-[10px] hover:border-rose transition-colors flex justify-between items-center text-left bg-canvas"
                                                                >
                                                                    <span className="text-sm text-ink font-medium">
                                                                        {selectedFrosting || 'Select frosting...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                                                </button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)] max-h-60 overflow-y-auto">
                                                                {frostingOptions.map((opt) => (
                                                                    <DropdownMenuItem
                                                                        key={opt.id}
                                                                        onSelect={() => setSelectedFrosting(opt.option_name)}
                                                                        className="py-2.5 cursor-pointer"
                                                                    >
                                                                        {opt.option_name}
                                                                        {opt.is_premium && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold bg-blush px-2 py-0.5 rounded-full">
                                                                                Premium
                                                                            </span>
                                                                        )}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold tabular-nums">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                )}

                                                {toppingOptions.length > 0 && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-2 text-ink">
                                                            Topping <span className="text-ink-muted font-normal">(optional)</span>
                                                        </label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-border-strong rounded-[10px] hover:border-rose transition-colors flex justify-between items-center text-left bg-canvas"
                                                                >
                                                                    <span className="text-sm text-ink font-medium">
                                                                        {selectedTopping === 'None'
                                                                            ? `No topping (RM ${Number(product.base_price).toFixed(2)} each)`
                                                                            : selectedTopping}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                                                                </button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]">
                                                                <DropdownMenuItem onSelect={() => setSelectedTopping('None')} className="py-2.5 cursor-pointer">
                                                                    No topping (RM {Number(product.base_price).toFixed(2)} each)
                                                                </DropdownMenuItem>
                                                                {toppingOptions.map((opt) => (
                                                                    <DropdownMenuItem
                                                                        key={opt.id}
                                                                        onSelect={() => setSelectedTopping(opt.option_name)}
                                                                        className="py-2.5 cursor-pointer"
                                                                    >
                                                                        {opt.option_name}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-rose ml-1 text-xs font-semibold tabular-nums">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        )}
                                                                    </DropdownMenuItem>
                                                                ))}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                )}

                                                {dietaryOptions.length > 0 && (
                                                    <div>
                                                        <span className="block text-sm font-medium mb-2 text-ink">Dietary options</span>
                                                        <div className="space-y-2">
                                                            {dietaryOptions.map((opt) => (
                                                                <label key={opt.id} className="flex items-center gap-2 cursor-pointer min-h-[36px]">
                                                                    <input
                                                                        type="checkbox"
                                                                        checked={selectedDietaryOptions.includes(opt.option_name)}
                                                                        onChange={(e) => {
                                                                            if (e.target.checked) {
                                                                                setSelectedDietaryOptions((prev) => [...prev, opt.option_name]);
                                                                            } else {
                                                                                setSelectedDietaryOptions((prev) => prev.filter((name) => name !== opt.option_name));
                                                                            }
                                                                        }}
                                                                        className="w-4 h-4 accent-rose rounded cursor-pointer"
                                                                    />
                                                                    <span className="text-sm text-ink-secondary">
                                                                        {opt.option_name}{' '}
                                                                        {(opt.price_modifier ?? 0) > 0 ? (
                                                                            <span className="text-rose font-medium tabular-nums">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-[#15633B] font-medium">(Free)</span>
                                                                        )}
                                                                    </span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div>
                                                    <label htmlFor="modal-design-notes" className="block text-sm font-medium mb-2 text-ink">
                                                        Notes <span className="text-ink-muted font-normal">(optional)</span>
                                                    </label>
                                                    <textarea
                                                        id="modal-design-notes"
                                                        value={designNotes}
                                                        onChange={(e) => setDesignNotes(e.target.value)}
                                                        placeholder="Describe your desired design, colors, or special requests…"
                                                        className="w-full px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose min-h-[96px] resize-none text-sm outline-none placeholder:text-ink-muted"
                                                        maxLength={500}
                                                    />
                                                    <p className="text-xs text-ink-muted mt-1 text-right tabular-nums">{designNotes.length}/500 characters</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="border-t border-hairline pt-4">
                                            <span className="block text-sm font-medium mb-2 text-ink">
                                                {isCupcakeSet ? 'Quantity (sets of 6 pcs)' : 'Quantity'}
                                            </span>
                                            <div className="inline-flex items-center gap-1 border border-border-strong rounded-[10px] p-1 bg-canvas">
                                                <button
                                                    type="button"
                                                    aria-label="Decrease quantity"
                                                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                                    className="w-9 h-9 rounded-lg hover:bg-surface flex items-center justify-center text-ink font-medium transition-colors"
                                                >
                                                    -
                                                </button>
                                                <span className="w-10 text-center font-semibold text-sm text-ink tabular-nums">{quantity}</span>
                                                <button
                                                    type="button"
                                                    aria-label="Increase quantity"
                                                    onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                                                    className="w-9 h-9 rounded-lg hover:bg-surface flex items-center justify-center text-ink font-medium transition-colors"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>

                                        {reviews.length > 0 && (
                                            <div className="border-t border-hairline pt-6 pb-4">
                                                <h3 className="font-sans font-semibold text-base mb-4 text-ink">Customer reviews</h3>
                                                <div className="space-y-3">
                                                    {reviews.map((review) => {
                                                        const isExpanded = Boolean(expandedReviews[review.id]);
                                                        const comment = review.comment ?? '';
                                                        const shouldTruncate = comment.length > 80;
                                                        const previewText = shouldTruncate && !isExpanded ? comment.slice(0, 80).trim() : comment;
                                                        return (
                                                            <div key={review.id} className="bg-canvas border border-hairline rounded-xl p-4">
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <div className="flex" aria-label={`${review.rating} out of 5 stars`}>
                                                                        {[...Array(5)].map((_, i) => (
                                                                            <Star
                                                                                key={i}
                                                                                className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-[#C88A1E] text-[#C88A1E]' : 'text-hairline'}`}
                                                                                aria-hidden="true"
                                                                            />
                                                                        ))}
                                                                    </div>
                                                                    <span className="text-sm font-medium text-ink">
                                                                        {review.is_anonymous
                                                                            ? 'Anonymous'
                                                                            : review.profiles?.username || review.profiles?.first_name || 'Customer'}
                                                                    </span>
                                                                    <span className="text-xs text-ink-muted tabular-nums">
                                                                        {review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}
                                                                    </span>
                                                                </div>
                                                                <p className="text-sm text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
                                                                    {previewText}
                                                                    {shouldTruncate && !isExpanded && '… '}
                                                                    {shouldTruncate && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setExpandedReviews((prev) => ({ ...prev, [review.id]: !prev[review.id] }))}
                                                                            className="ml-1 text-rose text-sm font-medium hover:underline"
                                                                        >
                                                                            {isExpanded ? 'less' : 'more'}
                                                                        </button>
                                                                    )}
                                                                </p>
                                                            </div>
                                                        );
                                                    })}
                                                </div>

                                                {reviewsHasMore && (
                                                    <div className="flex justify-center mt-3">
                                                        <button
                                                            type="button"
                                                            onClick={() => void loadMoreReviews()}
                                                            disabled={loadingMoreReviews}
                                                            className="text-sm text-ink-secondary hover:text-ink inline-flex items-center gap-1"
                                                        >
                                                            {loadingMoreReviews ? 'Loading…' : 'Load more reviews'}
                                                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="px-6 py-5 border-t border-hairline bg-surface flex-shrink-0 z-10">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <div className="text-xs font-medium text-ink-muted mb-0.5">Total price</div>
                                                <span className="text-2xl font-semibold text-ink tabular-nums">
                                                    RM {lineTotal.toFixed(2)}
                                                </span>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => void handleAddToCart()}
                                            disabled={missingRequired || isAdded}
                                            className={`w-full min-h-[48px] py-3 text-sm rounded-[10px] font-medium transition-colors flex items-center justify-center gap-2 ${
                                                missingRequired
                                                    ? 'bg-subtle text-ink-muted cursor-not-allowed'
                                                    : isAdded
                                                      ? 'bg-[#15633B] text-surface'
                                                      : 'bg-ink text-surface hover:bg-rose'
                                            }`}
                                        >
                                            {isAdded ? (
                                                <>
                                                    <Check className="w-4 h-4" aria-hidden="true" />
                                                    Added to cart
                                                </>
                                            ) : (
                                                <>
                                                    <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                                                    {missingRequired ? 'Select required options' : 'Add to cart'}
                                                </>
                                            )}
                                        </button>

                                        <button
                                            type="button"
                                            onClick={() => setQuoteModalOpen(true)}
                                            className="w-full min-h-[38px] mt-1.5 text-xs font-medium text-ink-secondary hover:text-rose transition-colors inline-flex items-center justify-center gap-1.5"
                                        >
                                            <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                            Need a custom design or bulk quote? Chat with us
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
        </Modal>

        {product && (
            <StartQuoteModal
                isOpen={quoteModalOpen}
                onClose={() => setQuoteModalOpen(false)}
                topic="treat_quote"
                productId={product.id}
                defaultSubject={`Custom quote: ${product.name}`}
                referenceImageUrl={images[0] ?? null}
            />
        )}
        </>
    );
}
