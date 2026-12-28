'use client';

import { useState, useEffect, useMemo } from 'react';
import { useCart } from '@/hooks/useCart';
import { trackAddToCart } from '@/lib/analytics';
import { createClient } from '@/lib/supabase/client';
import { fetchUserProfile } from '@/lib/services/authService';
import type { ProductOption } from '@/hooks/useProductDetails';
import type { Product } from '@/types';
import { ChevronDown, Check, MessageSquare, ShoppingCart } from 'lucide-react';
import { StartQuoteModal } from '@/app/components/chat/StartQuoteModal';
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

interface AddToCartFormProps {
    product: Product;
    options: ProductOption[];
}

export default function AddToCartForm({ product, options }: AddToCartFormProps) {
    const supabase = createClient();
    const { addItem } = useCart();

    const [selectedSize, setSelectedSize] = useState<string>('');
    const [selectedBase, setSelectedBase] = useState<string>('');
    const [selectedFrosting, setSelectedFrosting] = useState<string>('');
    const [quantity, setQuantity] = useState(1);
    const [designNotes, setDesignNotes] = useState('');
    const [selectedTopping, setSelectedTopping] = useState<string>('None');
    const [selectedDietaryOptions, setSelectedDietaryOptions] = useState<string[]>([]);
    const [isAdded, setIsAdded] = useState(false);
    const [quoteModalOpen, setQuoteModalOpen] = useState(false);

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

    useEffect(() => {
        let active = true;
        async function applyPreferences() {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user || !active) return;

            const profile = await fetchUserProfile(user.id).catch(() => null);
            if (!profile || !active) return;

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

            if (profile.favorite_flavors?.length && baseOptions.length > 0) {
                const match = findMatch(baseOptions, profile.favorite_flavors);
                if (match && !(product.product_type === 'cupcake_basic' && match.is_premium)) {
                    setSelectedBase((prev) => prev || match.option_name);
                }
            }

            if (profile.favorite_frosting && frostingOptions.length > 0) {
                const match = findMatch(frostingOptions, [profile.favorite_frosting]);
                if (match && !(product.product_type === 'cupcake_basic' && match.is_premium)) {
                    setSelectedFrosting((prev) => prev || match.option_name);
                }
            }

            if (profile.dietary_restrictions?.length && dietaryOptions.length > 0) {
                const matches = dietaryOptions
                    .filter((opt) => profile.dietary_restrictions?.includes(opt.option_name))
                    .map((opt) => opt.option_name);
                if (matches.length > 0) {
                    setSelectedDietaryOptions((prev) => Array.from(new Set([...prev, ...matches])));
                }
            }
        }
        void applyPreferences();
        return () => { active = false; };
    }, [supabase, product.product_type, baseOptions, frostingOptions, dietaryOptions]);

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

    const { unitPrice, lineTotal } = useMemo(
        () =>
            calculateLineTotal(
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
            ),
        [product, pricingOptions, currentMetadata, quantity]
    );

    const missingRequired =
        product.customizable &&
        ((sizeOptions.length > 0 && !selectedSize) ||
            (baseOptions.length > 0 && !selectedBase) ||
            (frostingOptions.length > 0 && !selectedFrosting));

    const handleAddToCart = async () => {
        if (missingRequired) return;
        const metaKey = createStableMetadataKey(currentMetadata as unknown as Record<string, unknown>);
        const customId = `${product.id}::${metaKey}`;

        await addItem({
            id: customId,
            productId: product.id,
            name: product.name,
            price: unitPrice,
            image_url: product.image_url,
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
        setTimeout(() => setIsAdded(false), 1800);
    };

    const isCupcakeSet =
        product.product_type === 'cupcake' ||
        product.product_type === 'cupcake_basic' ||
        product.product_type === 'cupcake_premium';

    return (
        <div className="border-t border-hairline pt-5 space-y-5">
            {product.customizable && (
                <>
                    <h3 className="font-sans font-semibold text-base text-ink">Customize your order</h3>

                    {sizeOptions.length > 0 && (
                        <div>
                            <label className="block text-sm font-medium mb-2 text-neutral-700">Size *</label>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg hover:border-neutral-400 transition-colors flex justify-between items-center text-left"
                                    >
                                        <span className="text-sm">{selectedSize || 'Select size...'}</span>
                                        <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]">
                                    {sizeOptions.map((opt) => (
                                        <DropdownMenuItem
                                            key={opt.id}
                                            onSelect={() => setSelectedSize(opt.option_name)}
                                            className="cursor-pointer"
                                        >
                                            <span>{opt.option_name}</span>
                                            {(opt.price_modifier ?? 0) > 0 && (
                                                <span className="text-sai-pink-dark ml-1">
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
                                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg hover:border-neutral-400 transition-colors flex justify-between items-center text-left"
                                    >
                                        <span className="text-sm">{selectedBase || 'Select flavor...'}</span>
                                        <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]">
                                    {baseOptions.map((opt) => (
                                        <DropdownMenuItem
                                            key={opt.id}
                                            onSelect={() => setSelectedBase(opt.option_name)}
                                            className="cursor-pointer"
                                        >
                                            {opt.option_name}
                                            {opt.is_premium && <span className="text-sai-pink-dark ml-1">(Premium)</span>}
                                            {(opt.price_modifier ?? 0) > 0 && (
                                                <span className="text-sai-pink-dark ml-1">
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
                                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg hover:border-neutral-400 transition-colors flex justify-between items-center text-left"
                                    >
                                        <span className="text-sm">{selectedFrosting || 'Select frosting...'}</span>
                                        <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]">
                                    {frostingOptions.map((opt) => (
                                        <DropdownMenuItem
                                            key={opt.id}
                                            onSelect={() => setSelectedFrosting(opt.option_name)}
                                            className="cursor-pointer"
                                        >
                                            {opt.option_name}
                                            {opt.is_premium && <span className="text-sai-pink-dark ml-1">(Premium)</span>}
                                            {(opt.price_modifier ?? 0) > 0 && (
                                                <span className="text-sai-pink-dark ml-1">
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
                                        className="w-full min-h-[44px] px-3 py-2 border border-neutral-300 rounded-lg hover:border-neutral-400 transition-colors flex justify-between items-center text-left"
                                    >
                                        <span className="text-sm">
                                            {selectedTopping === 'None'
                                                ? `No topping (RM ${Number(product.base_price).toFixed(2)} each)`
                                                : selectedTopping}
                                        </span>
                                        <ChevronDown className="w-4 h-4 text-neutral-500" aria-hidden="true" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent className="w-[var(--radix-dropdown-menu-trigger-width)]">
                                    <DropdownMenuItem onSelect={() => setSelectedTopping('None')} className="cursor-pointer">
                                        No topping (RM {Number(product.base_price).toFixed(2)} each)
                                    </DropdownMenuItem>
                                    {toppingOptions.map((opt) => (
                                        <DropdownMenuItem
                                            key={opt.id}
                                            onSelect={() => setSelectedTopping(opt.option_name)}
                                            className="cursor-pointer"
                                        >
                                            {opt.option_name}
                                            {(opt.price_modifier ?? 0) > 0 && (
                                                <span className="text-sai-pink-dark ml-1">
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
                                            className="w-4 h-4 accent-sai-pink-dark border-neutral-300 rounded"
                                        />
                                        <span className="text-sm text-neutral-800">
                                            {opt.option_name}{' '}
                                            {(opt.price_modifier ?? 0) > 0 ? (
                                                <span className="text-sai-pink-dark">(+RM {Number(opt.price_modifier).toFixed(2)})</span>
                                            ) : (
                                                <span className="text-emerald-700">(Free)</span>
                                            )}
                                        </span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor="product-design-notes" className="block text-sm font-medium mb-2 text-neutral-700">
                            Notes <span className="text-neutral-500 font-normal">(Optional)</span>
                        </label>
                        <textarea
                            id="product-design-notes"
                            value={designNotes}
                            onChange={(e) => setDesignNotes(e.target.value)}
                            placeholder="Design preferences, colors, or special requests..."
                            className="w-full px-3 py-2 border border-neutral-300 rounded-lg focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark min-h-[96px] resize-none outline-none"
                            maxLength={500}
                        />
                        <p className="text-xs text-neutral-500 mt-1">{designNotes.length}/500 characters</p>
                    </div>
                </>
            )}

            <div>
                <span className="block text-sm font-medium mb-2 text-neutral-700">
                    {isCupcakeSet ? 'Quantity (sets of 6 pcs)' : 'Quantity'}
                </span>
                <div className="flex items-center gap-3">
                    <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        className="w-11 h-11 rounded-[10px] border border-border-strong hover:bg-subtle font-medium text-ink transition-colors"
                    >
                        -
                    </button>
                    <span className="w-10 text-center font-semibold text-lg text-ink tabular-nums">{quantity}</span>
                    <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => setQuantity((q) => Math.min(100, q + 1))}
                        className="w-11 h-11 rounded-[10px] border border-border-strong hover:bg-subtle font-medium text-ink transition-colors"
                    >
                        +
                    </button>
                </div>
            </div>

            <div className="border-t border-hairline pt-4 space-y-4">
                <div>
                    <div className="text-sm text-ink-secondary mb-1">Total price</div>
                    <span className="text-2xl font-semibold text-ink tabular-nums">
                        RM {lineTotal.toFixed(2)}
                    </span>
                </div>

                <button
                    type="button"
                    disabled={Boolean(missingRequired || isAdded)}
                    onClick={() => void handleAddToCart()}
                    className={`w-full min-h-[48px] py-3 rounded-[10px] text-sm font-medium transition-colors flex items-center justify-center gap-2 ${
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
                            <span>Added to cart</span>
                        </>
                    ) : (
                        <>
                            <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                            <span>{missingRequired ? 'Select required options' : 'Add to cart'}</span>
                        </>
                    )}
                </button>

                <button
                    type="button"
                    onClick={() => setQuoteModalOpen(true)}
                    className="w-full min-h-[40px] text-xs font-medium text-ink-secondary hover:text-rose transition-colors inline-flex items-center justify-center gap-1.5"
                >
                    <MessageSquare className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                    Need a custom design or bulk quote? Chat with us
                </button>
            </div>

            <StartQuoteModal
                isOpen={quoteModalOpen}
                onClose={() => setQuoteModalOpen(false)}
                topic="treat_quote"
                productId={product.id}
                defaultSubject={`Custom quote: ${product.name}`}
                referenceImageUrl={product.image_url}
            />
        </div>
    );
}
