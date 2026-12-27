'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import { X, Star, ShoppingCart, ChevronDown, Check, Info } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { fetchUserProfile } from '@/lib/services/authService';
import AllergenBadge from './AllergenBadge';
import { motion, AnimatePresence } from 'framer-motion';
import Counter from './Counter';
import { Carousel, CarouselContent, CarouselItem, CarouselPrevious, CarouselNext } from '@/components/ui/carousel';
import { useCart } from '@/hooks/useCart';
import type { Product } from '@/types';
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

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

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
                    .select('id, rating, comment, created_at, profiles:user_id(first_name, username)')
                    .eq('product_id', productId)
                    .order('created_at', { ascending: false })
                    .range(0, REVIEWS_PAGE_SIZE - 1);

                if (active && reviewsData) {
                    const normalized: ReviewItem[] = reviewsData.map((row) => ({
                        id: row.id,
                        rating: row.rating,
                        comment: row.comment,
                        created_at: row.created_at ?? '',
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
                .select('id, rating, comment, created_at, profiles:user_id(first_name, username)')
                .eq('product_id', product.id)
                .order('created_at', { ascending: false })
                .range(start, end);

            if (data && data.length > 0) {
                const normalized: ReviewItem[] = data.map((row) => ({
                    id: row.id,
                    rating: row.rating,
                    comment: row.comment,
                    created_at: row.created_at ?? '',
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
        setIsAdded(true);
        setTimeout(() => {
            setIsAdded(false);
            onClose();
        }, 900);
    };

    return (
        <AnimatePresence>
            {isOpen && productId && (
                <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 10 }}
                        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
                        className="relative bg-white rounded-3xl max-w-5xl w-full h-[90vh] md:h-[85vh] shadow-2xl overflow-hidden flex flex-col"
                    >
                        <button
                            type="button"
                            aria-label="Close product details"
                            onClick={onClose}
                            className="absolute top-4 right-4 z-20 w-11 h-11 rounded-full bg-white/95 hover:bg-white shadow-md flex items-center justify-center transition-colors"
                        >
                            <X className="w-5 h-5 text-sai-charcoal" aria-hidden="true" />
                        </button>

                        {loading ? (
                            <div className="flex flex-col lg:flex-row h-full overflow-hidden animate-pulse">
                                <div className="lg:w-2/5 p-6 bg-neutral-50 border-r border-neutral-100 flex items-center justify-center">
                                    <div className="aspect-square w-full max-w-[340px] rounded-2xl bg-neutral-200" />
                                </div>
                                <div className="lg:w-3/5 p-6 space-y-6">
                                    <div className="h-8 w-3/4 bg-neutral-200 rounded-lg" />
                                    <div className="h-4 w-full bg-neutral-200 rounded" />
                                    <div className="h-4 w-5/6 bg-neutral-200 rounded" />
                                    <div className="h-12 w-full bg-neutral-100 rounded-xl" />
                                </div>
                            </div>
                        ) : !product ? (
                            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                                <h2 className="text-2xl font-serif font-bold text-sai-charcoal mb-2">Product Unavailable</h2>
                                <p className="text-neutral-600 mb-6">This item is no longer available.</p>
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="min-h-[44px] px-6 py-2 bg-sai-charcoal text-white rounded-xl font-medium"
                                >
                                    Close
                                </button>
                            </div>
                        ) : (
                            <div className="flex flex-col lg:flex-row h-full overflow-hidden">
                                <div className="lg:w-2/5 flex flex-col h-full bg-neutral-50 border-r border-neutral-100">
                                    <div className="flex-1 overflow-y-auto p-6 flex flex-col justify-center">
                                        <Carousel className="w-full">
                                            <CarouselContent>
                                                {images.length > 0 ? (
                                                    images.map((img, index) => (
                                                        <CarouselItem key={img}>
                                                            <div className="relative aspect-square rounded-2xl overflow-hidden bg-white shadow-sm border border-neutral-100">
                                                                <Image
                                                                    src={img}
                                                                    alt={`${product.name} ${index + 1}`}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            </div>
                                                        </CarouselItem>
                                                    ))
                                                ) : (
                                                    <CarouselItem>
                                                        <div className="relative aspect-square rounded-2xl overflow-hidden bg-neutral-100 flex items-center justify-center">
                                                            <span className="text-neutral-500 text-sm">No image</span>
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

                                    <div className="p-6 border-t border-neutral-200 bg-white flex-shrink-0">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-3">
                                                <div className="bg-amber-50 p-2 rounded-lg">
                                                    <Star className="w-5 h-5 fill-amber-400 text-amber-400" aria-hidden="true" />
                                                </div>
                                                <div>
                                                    <div className="flex items-baseline gap-1">
                                                        <span className="font-bold text-xl text-sai-charcoal">
                                                            {(product.average_rating ?? 0).toFixed(1)}
                                                        </span>
                                                        <span className="text-neutral-500 text-sm">/ 5.0</span>
                                                    </div>
                                                    <span className="text-xs text-neutral-600">{product.review_count ?? 0} Reviews</span>
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-xs text-neutral-500 uppercase tracking-wider font-semibold mb-0.5">Sold</div>
                                                <div className="font-bold text-xl text-sai-charcoal">{product.times_sold ?? 0}</div>
                                            </div>
                                        </div>

                                        <div className="mt-4 pt-4 border-t border-neutral-100">
                                            <p className="text-xs text-neutral-600 leading-relaxed flex gap-2">
                                                <Info className="w-4 h-4 text-sai-pink-dark flex-shrink-0" aria-hidden="true" />
                                                <span>Product images are for reference. Customized items may vary slightly.</span>
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className="lg:w-3/5 flex flex-col h-full bg-white relative">
                                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                        <div>
                                            <h2 className="text-3xl font-serif font-bold text-sai-charcoal mb-2 pr-12">
                                                {product.name}
                                            </h2>

                                            {product.tags && product.tags.length > 0 && (
                                                <div className="flex flex-wrap gap-1 mb-4">
                                                    {product.tags.map((tag) => (
                                                        <AllergenBadge key={tag} tag={tag} />
                                                    ))}
                                                </div>
                                            )}

                                            <p className="text-neutral-600 leading-relaxed text-sm whitespace-pre-wrap">
                                                {product.description || 'No description provided.'}
                                            </p>
                                        </div>

                                        {product.customizable && (
                                            <div className="border-t border-neutral-100 pt-6 space-y-5">
                                                <h3 className="font-semibold text-lg text-sai-charcoal">Customize Your Order</h3>

                                                {sizeOptions.length > 0 && (
                                                    <div>
                                                        <label className="block text-sm font-medium mb-2 text-neutral-700">Size *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl hover:border-sai-pink-dark transition-colors flex justify-between items-center text-left bg-neutral-50/50"
                                                                >
                                                                    <span className="text-sm text-sai-charcoal font-medium">
                                                                        {selectedSize || 'Select size...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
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
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold">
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
                                                        <label className="block text-sm font-medium mb-2 text-neutral-700">Base Flavor *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl hover:border-sai-pink-dark transition-colors flex justify-between items-center text-left bg-neutral-50/50"
                                                                >
                                                                    <span className="text-sm text-sai-charcoal font-medium">
                                                                        {selectedBase || 'Select flavor...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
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
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold bg-sai-pink-light px-2 py-0.5 rounded-full">
                                                                                Premium
                                                                            </span>
                                                                        )}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold">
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
                                                        <label className="block text-sm font-medium mb-2 text-neutral-700">Frosting *</label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl hover:border-sai-pink-dark transition-colors flex justify-between items-center text-left bg-neutral-50/50"
                                                                >
                                                                    <span className="text-sm text-sai-charcoal font-medium">
                                                                        {selectedFrosting || 'Select frosting...'}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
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
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold bg-sai-pink-light px-2 py-0.5 rounded-full">
                                                                                Premium
                                                                            </span>
                                                                        )}
                                                                        {(opt.price_modifier ?? 0) > 0 && (
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold">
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
                                                        <label className="block text-sm font-medium mb-2 text-neutral-700">
                                                            Topping <span className="text-neutral-500 font-normal">(Optional)</span>
                                                        </label>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <button
                                                                    type="button"
                                                                    className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl hover:border-sai-pink-dark transition-colors flex justify-between items-center text-left bg-neutral-50/50"
                                                                >
                                                                    <span className="text-sm text-sai-charcoal font-medium">
                                                                        {selectedTopping === 'None'
                                                                            ? `No topping (RM ${Number(product.base_price).toFixed(2)} each)`
                                                                            : selectedTopping}
                                                                    </span>
                                                                    <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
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
                                                                            <span className="text-sai-pink-dark ml-1 text-xs font-semibold">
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
                                                        <span className="block text-sm font-medium mb-2 text-neutral-700">Dietary Options</span>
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
                                                                        className="w-4 h-4 accent-sai-pink-dark rounded cursor-pointer"
                                                                    />
                                                                    <span className="text-sm text-neutral-700">
                                                                        {opt.option_name}{' '}
                                                                        {(opt.price_modifier ?? 0) > 0 ? (
                                                                            <span className="text-sai-pink-dark font-medium">
                                                                                (+RM {Number(opt.price_modifier).toFixed(2)})
                                                                            </span>
                                                                        ) : (
                                                                            <span className="text-emerald-700 font-medium">(Free)</span>
                                                                        )}
                                                                    </span>
                                                                </label>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}

                                                <div>
                                                    <label htmlFor="modal-design-notes" className="block text-sm font-medium mb-2 text-neutral-700">
                                                        Notes <span className="text-neutral-500 font-normal">(Optional)</span>
                                                    </label>
                                                    <textarea
                                                        id="modal-design-notes"
                                                        value={designNotes}
                                                        onChange={(e) => setDesignNotes(e.target.value)}
                                                        placeholder="Describe your desired design, colors, or special requests..."
                                                        className="w-full px-4 py-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark min-h-[96px] resize-none text-sm outline-none"
                                                        maxLength={500}
                                                    />
                                                    <p className="text-xs text-neutral-500 mt-1 text-right">{designNotes.length}/500 characters</p>
                                                </div>
                                            </div>
                                        )}

                                        <div className="border-t border-neutral-100 pt-4">
                                            <span className="block text-sm font-medium mb-2 text-neutral-700">
                                                {isCupcakeSet ? 'Quantity (sets of 6 pcs)' : 'Quantity'}
                                            </span>
                                            <div className="flex items-center gap-3">
                                                <button
                                                    type="button"
                                                    aria-label="Decrease quantity"
                                                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                                                    className="w-11 h-11 rounded-xl border border-neutral-200 hover:bg-neutral-50 flex items-center justify-center text-neutral-700 font-semibold"
                                                >
                                                    -
                                                </button>
                                                <span className="w-12 text-center font-bold text-lg text-sai-charcoal">{quantity}</span>
                                                <button
                                                    type="button"
                                                    aria-label="Increase quantity"
                                                    onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                                                    className="w-11 h-11 rounded-xl border border-neutral-200 hover:bg-neutral-50 flex items-center justify-center text-neutral-700 font-semibold"
                                                >
                                                    +
                                                </button>
                                            </div>
                                        </div>

                                        {reviews.length > 0 && (
                                            <div className="border-t border-neutral-100 pt-6 pb-4">
                                                <h3 className="font-semibold text-lg mb-4 text-sai-charcoal">Customer Reviews</h3>
                                                <div className="space-y-4">
                                                    {reviews.map((review) => {
                                                        const isExpanded = Boolean(expandedReviews[review.id]);
                                                        const comment = review.comment ?? '';
                                                        const shouldTruncate = comment.length > 80;
                                                        const previewText = shouldTruncate && !isExpanded ? comment.slice(0, 80).trim() : comment;
                                                        return (
                                                            <div key={review.id} className="bg-neutral-50 rounded-xl p-4">
                                                                <div className="flex items-center gap-2 mb-2">
                                                                    <div className="flex" aria-label={`${review.rating} out of 5 stars`}>
                                                                        {[...Array(5)].map((_, i) => (
                                                                            <Star
                                                                                key={i}
                                                                                className={`w-3.5 h-3.5 ${i < review.rating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`}
                                                                                aria-hidden="true"
                                                                            />
                                                                        ))}
                                                                    </div>
                                                                    <span className="text-sm font-semibold text-sai-charcoal">
                                                                        {review.profiles?.username || review.profiles?.first_name || 'Customer'}
                                                                    </span>
                                                                    <span className="text-xs text-neutral-500">
                                                                        {review.created_at ? new Date(review.created_at).toLocaleDateString() : ''}
                                                                    </span>
                                                                </div>
                                                                <p className="text-sm text-neutral-700 leading-relaxed whitespace-pre-wrap break-words">
                                                                    {previewText}
                                                                    {shouldTruncate && !isExpanded && '... '}
                                                                    {shouldTruncate && (
                                                                        <button
                                                                            type="button"
                                                                            onClick={() => setExpandedReviews((prev) => ({ ...prev, [review.id]: !prev[review.id] }))}
                                                                            className="ml-1 text-sai-pink-dark text-sm font-medium hover:underline"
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
                                                            className="text-sm text-neutral-600 hover:text-sai-charcoal inline-flex items-center gap-1"
                                                        >
                                                            {loadingMoreReviews ? 'Loading...' : 'Load more reviews'}
                                                            <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>

                                    <div className="px-6 py-5 border-t border-neutral-100 bg-white flex-shrink-0 z-10 shadow-[0_-4px_20px_-10px_rgba(0,0,0,0.08)]">
                                        <div className="flex items-center justify-between mb-3">
                                            <div>
                                                <div className="text-xs font-medium text-neutral-500 mb-0.5">Total Price</div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-2xl font-bold font-serif text-sai-charcoal">RM</span>
                                                    <Counter
                                                        value={lineTotal}
                                                        fontSize={28}
                                                        padding={0}
                                                        gap={2}
                                                        textColor="var(--color-sai-charcoal)"
                                                        fontWeight="bold"
                                                        gradientHeight={8}
                                                        gradientFrom="white"
                                                        gradientTo="transparent"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => void handleAddToCart()}
                                            disabled={missingRequired || isAdded}
                                            className={`w-full min-h-[48px] py-3 text-base rounded-xl font-bold transition-colors flex items-center justify-center gap-2 ${
                                                missingRequired
                                                    ? 'bg-neutral-200 text-neutral-500 cursor-not-allowed'
                                                    : isAdded
                                                      ? 'bg-emerald-600 text-white'
                                                      : 'bg-sai-charcoal text-white hover:bg-black'
                                            }`}
                                        >
                                            {isAdded ? (
                                                <>
                                                    <Check className="w-5 h-5" aria-hidden="true" />
                                                    Added to Cart
                                                </>
                                            ) : (
                                                <>
                                                    <ShoppingCart className="w-5 h-5" aria-hidden="true" />
                                                    {missingRequired ? 'Select Required Options' : 'Add to Cart'}
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
