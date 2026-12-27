'use client';

import { useState, useEffect, useMemo } from 'react';
import { ChevronRight } from 'lucide-react';
import Counter from '@/app/components/Counter';
import { createClient } from '@/lib/supabase/client';
import { CAKE_SIZES, CAKE_BASES, CAKE_FROSTINGS, CAKE_DIETARY_OPTIONS } from '../constants';

interface CakeOptionItem {
    id: string;
    label: string;
    type: 'basic' | 'premium' | 'free';
    price: number;
}

interface CakeSizeItem {
    id: string;
    label: string;
    weight: string;
    serves: string;
    basicPrice: number;
    premiumPrice: number;
}

export interface CakeOptionRow {
    id: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
    description: string | null;
}

interface CakeBuilderProps {
    initialOptions?: CakeOptionRow[];
    initialWhatsapp?: string;
}

function buildInitialCakeState(rows: CakeOptionRow[]) {
    const dbBases = rows
        .filter((r) => r.option_category === 'base')
        .map((r) => ({
            id: r.id,
            label: r.option_name,
            type: (r.is_premium ? 'premium' : 'basic') as 'basic' | 'premium',
            price: Number(r.price_modifier) || 0,
        }));
    const dbFrostings = rows
        .filter((r) => r.option_category === 'frosting')
        .map((r) => ({
            id: r.id,
            label: r.option_name,
            type: (r.is_premium ? 'premium' : 'basic') as 'basic' | 'premium',
            price: Number(r.price_modifier) || 0,
        }));
    const dbDietary = rows
        .filter((r) => r.option_category === 'dietary')
        .map((r) => ({
            id: r.id,
            label: r.option_name,
            type: (r.is_premium || (r.price_modifier ?? 0) > 0 ? 'premium' : 'free') as 'free' | 'premium',
            price: Number(r.price_modifier) || 0,
        }));
    const dbSizes = rows
        .filter((r) => r.option_category === 'size')
        .map((r) => ({
            id: r.id,
            label: r.option_name,
            weight: r.description ?? r.option_name,
            serves: '',
            basicPrice: Number(r.price_modifier) || 55,
            premiumPrice: (Number(r.price_modifier) || 55) + 15,
        }));

    return {
        sizes: dbSizes.length > 0 ? dbSizes : CAKE_SIZES,
        bases:
            dbBases.length > 0
                ? dbBases
                : CAKE_BASES.map((b) => ({ id: b.id, label: b.label, type: b.type as 'basic' | 'premium', price: 0 })),
        frostings:
            dbFrostings.length > 0
                ? dbFrostings
                : CAKE_FROSTINGS.map((f) => ({ id: f.id, label: f.label, type: f.type as 'basic' | 'premium', price: 0 })),
        dietary:
            dbDietary.length > 0
                ? dbDietary
                : CAKE_DIETARY_OPTIONS.map((d) => ({ id: d.id, label: d.label, type: d.type as 'free' | 'premium', price: d.price })),
    };
}

export default function CakeBuilder({ initialOptions, initialWhatsapp }: CakeBuilderProps = {}) {
    const hasInitial = initialOptions !== undefined;
    const initialState = useMemo(() => buildInitialCakeState(initialOptions ?? []), [initialOptions]);
    const [whatsappNumber, setWhatsappNumber] = useState(initialWhatsapp ?? '60108091351');
    const [sizes, setSizes] = useState<CakeSizeItem[]>(initialState.sizes);
    const [bases, setBases] = useState<CakeOptionItem[]>(initialState.bases);
    const [frostings, setFrostings] = useState<CakeOptionItem[]>(initialState.frostings);
    const [dietaryList, setDietaryList] = useState<CakeOptionItem[]>(initialState.dietary);

    const [selectedSizeId, setSelectedSizeId] = useState(initialState.sizes[1]?.id ?? initialState.sizes[0].id);
    const [selectedBaseId, setSelectedBaseId] = useState(initialState.bases[0].id);
    const [selectedFrostingId, setSelectedFrostingId] = useState(initialState.frostings[0].id);
    const [selectedDietary, setSelectedDietary] = useState<string[]>([]);
    const [designNotes, setDesignNotes] = useState('');

    useEffect(() => {
        if (hasInitial) return;
        const supabase = createClient();
        let active = true;
        async function loadCakeConfig() {
            const [optionsRes, settingsRes] = await Promise.all([
                supabase
                    .from('product_options')
                    .select('id, option_category, option_name, is_premium, price_modifier, description')
                    .eq('product_type', 'cake')
                    .order('option_name'),
                supabase
                    .from('store_settings')
                    .select('whatsapp_number')
                    .eq('id', 1)
                    .maybeSingle(),
            ]);

            if (!active) return;

            if (settingsRes.data?.whatsapp_number) {
                setWhatsappNumber(settingsRes.data.whatsapp_number);
            }

            const rows = optionsRes.data ?? [];
            if (rows.length > 0) {
                const parsed = buildInitialCakeState(rows);
                setSizes(parsed.sizes);
                setSelectedSizeId(parsed.sizes[0].id);
                setBases(parsed.bases);
                setSelectedBaseId(parsed.bases[0].id);
                setFrostings(parsed.frostings);
                setSelectedFrostingId(parsed.frostings[0].id);
                setDietaryList(parsed.dietary);
            }
        }
        void loadCakeConfig();
        return () => { active = false; };
    }, [hasInitial]);

    const selectedSize = useMemo(
        () => sizes.find((s) => s.id === selectedSizeId) ?? sizes[0],
        [sizes, selectedSizeId]
    );
    const selectedBase = useMemo(
        () => bases.find((b) => b.id === selectedBaseId) ?? bases[0],
        [bases, selectedBaseId]
    );
    const selectedFrosting = useMemo(
        () => frostings.find((f) => f.id === selectedFrostingId) ?? frostings[0],
        [frostings, selectedFrostingId]
    );

    const isPremiumSelection = selectedBase.type === 'premium' || selectedFrosting.type === 'premium';
    const dietaryTotal = selectedDietary.reduce((sum, label) => {
        const match = dietaryList.find((d) => d.label === label);
        return sum + (match?.price ?? 0);
    }, 0);
    const estimatedPrice =
        (isPremiumSelection ? selectedSize.premiumPrice : selectedSize.basicPrice) +
        selectedBase.price +
        selectedFrosting.price +
        dietaryTotal;

    const handleWhatsAppRedirect = () => {
        const message = [
            "Hi! I'd like a quote for a custom cake:",
            `- Size: ${selectedSize.label}${selectedSize.weight ? ` (${selectedSize.weight})` : ''}`,
            `- Base: ${selectedBase.label}`,
            `- Frosting: ${selectedFrosting.label}`,
            `- Dietary: ${selectedDietary.length > 0 ? selectedDietary.join(', ') : 'Standard'}`,
            `- Design Notes: ${designNotes.trim() || 'Will share reference photo'}`,
            `- Estimated Base Price: RM ${estimatedPrice.toFixed(2)} (before custom design work)`,
        ].join('\n');

        window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    };

    const handleTierCakeInquiry = () => {
        const message = "Hi! I'm interested in a custom multi-tier cake. Can we discuss pricing and designs?";
        window.open(`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    };

    return (
        <section className="py-12 px-6 bg-white" id="calculator">
            <div className="max-w-4xl mx-auto">
                <div className="text-center mb-10">
                    <h2 className="text-3xl font-serif font-bold text-sai-charcoal mb-4">Design From Scratch</h2>
                    <p className="text-neutral-600 max-w-lg mx-auto">
                        Choose your base options to estimate pricing, then message us on WhatsApp to finalize design and delivery.
                    </p>
                </div>

                <div className="grid md:grid-cols-2 gap-12">
                    <div className="space-y-8">
                        <div>
                            <h3 className="font-semibold text-sai-charcoal mb-4 flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-sm font-bold">1</span>
                                Choose Size
                            </h3>
                            <div className="grid grid-cols-3 gap-3">
                                {sizes.map((size) => (
                                    <button
                                        key={size.id}
                                        type="button"
                                        onClick={() => setSelectedSizeId(size.id)}
                                        className={`min-h-[44px] p-3 rounded-xl border text-center transition-colors ${
                                            selectedSize.id === size.id
                                                ? 'border-sai-pink-dark bg-sai-pink-light/40 ring-1 ring-sai-pink-dark'
                                                : 'border-neutral-200 hover:border-sai-pink'
                                        }`}
                                    >
                                        <div className="font-bold text-sai-charcoal text-sm">{size.label}</div>
                                        <div className="text-xs text-neutral-600 mt-1">{size.weight}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-sai-charcoal mb-4 flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-sm font-bold">2</span>
                                Pick Base Flavor
                            </h3>
                            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2">
                                {bases.map((base) => (
                                    <button
                                        key={base.id}
                                        type="button"
                                        onClick={() => setSelectedBaseId(base.id)}
                                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left text-sm transition-colors flex justify-between items-center ${
                                            selectedBase.id === base.id
                                                ? 'border-sai-pink-dark bg-sai-pink-light/40 text-sai-pink-dark font-semibold'
                                                : 'border-neutral-200 hover:bg-neutral-50 text-neutral-700'
                                        }`}
                                    >
                                        <span className="truncate">{base.label}</span>
                                        {base.type === 'premium' && (
                                            <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold ml-1">
                                                Prem
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-semibold text-sai-charcoal mb-4 flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-sm font-bold">3</span>
                                Pick Frosting
                            </h3>
                            <div className="grid grid-cols-2 gap-2">
                                {frostings.map((frosting) => (
                                    <button
                                        key={frosting.id}
                                        type="button"
                                        onClick={() => setSelectedFrostingId(frosting.id)}
                                        className={`min-h-[44px] px-3 py-2 rounded-lg border text-left text-sm transition-colors flex justify-between items-center ${
                                            selectedFrosting.id === frosting.id
                                                ? 'border-sai-pink-dark bg-sai-pink-light/40 text-sai-pink-dark font-semibold'
                                                : 'border-neutral-200 hover:bg-neutral-50 text-neutral-700'
                                        }`}
                                    >
                                        <span className="truncate">{frosting.label}</span>
                                        {frosting.type === 'premium' && (
                                            <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold ml-1">
                                                Prem
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {dietaryList.length > 0 && (
                            <div>
                                <h3 className="font-semibold text-sai-charcoal mb-3 flex items-center gap-2">
                                    <span className="w-6 h-6 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-sm font-bold">4</span>
                                    Dietary Preferences
                                </h3>
                                <div className="grid grid-cols-2 gap-2">
                                    {dietaryList.map((opt) => {
                                        const checked = selectedDietary.includes(opt.label);
                                        return (
                                            <label
                                                key={opt.id}
                                                className={`min-h-[44px] px-3 py-2 rounded-lg border text-sm flex items-center gap-2 cursor-pointer transition-colors ${
                                                    checked ? 'border-sai-pink-dark bg-sai-pink-light/30' : 'border-neutral-200 hover:bg-neutral-50'
                                                }`}
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={checked}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedDietary((prev) => [...prev, opt.label]);
                                                        } else {
                                                            setSelectedDietary((prev) => prev.filter((item) => item !== opt.label));
                                                        }
                                                    }}
                                                    className="w-4 h-4 accent-sai-pink-dark"
                                                />
                                                <span className="text-sai-charcoal">{opt.label}</span>
                                                <span className="ml-auto text-xs text-neutral-500">
                                                    {opt.price > 0 ? `+RM ${opt.price}` : 'Free'}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div>
                            <label htmlFor="cake-design-notes" className="font-semibold text-sai-charcoal mb-3 flex items-center gap-2">
                                <span className="w-6 h-6 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-sm font-bold">5</span>
                                Design Notes
                            </label>
                            <textarea
                                id="cake-design-notes"
                                value={designNotes}
                                onChange={(e) => setDesignNotes(e.target.value)}
                                maxLength={500}
                                placeholder="Describe your theme, colors, or inscription..."
                                className="w-full rounded-xl border border-neutral-200 focus:border-sai-pink-dark focus:ring-2 focus:ring-sai-pink/20 outline-none text-sm min-h-[100px] resize-none p-4"
                            />
                            <p className="text-xs text-neutral-500 mt-2">
                                Share reference photos in WhatsApp after requesting your quote.
                            </p>
                        </div>
                    </div>

                    <div className="bg-neutral-50 rounded-2xl p-6 h-fit sticky top-24 border border-neutral-200">
                        <h3 className="font-serif text-xl font-bold text-sai-charcoal mb-6">Your Estimate</h3>

                        <div className="space-y-4 mb-8">
                            <div className="flex justify-between items-center pb-3 border-b border-neutral-200 border-dashed">
                                <div>
                                    <div className="font-medium text-sai-charcoal">{selectedSize.label}</div>
                                    <div className="text-sm text-neutral-600">
                                        {selectedSize.weight}
                                        {selectedSize.serves ? ` | Serves ${selectedSize.serves}` : ''}
                                    </div>
                                </div>
                                <div className="font-mono text-neutral-700">
                                    RM {isPremiumSelection ? selectedSize.premiumPrice : selectedSize.basicPrice}
                                </div>
                            </div>

                            <div className="flex justify-between items-center">
                                <span className="text-sm text-neutral-600">Base Flavor</span>
                                <span className="text-sm font-medium text-sai-charcoal flex items-center gap-2">
                                    {selectedBase.label}
                                    {selectedBase.type === 'premium' && (
                                        <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded font-bold">PREM</span>
                                    )}
                                </span>
                            </div>

                            <div className="flex justify-between items-center">
                                <span className="text-sm text-neutral-600">Frosting</span>
                                <span className="text-sm font-medium text-sai-charcoal flex items-center gap-2">
                                    {selectedFrosting.label}
                                    {selectedFrosting.type === 'premium' && (
                                        <span className="bg-amber-100 text-amber-800 text-[10px] px-1.5 py-0.5 rounded font-bold">PREM</span>
                                    )}
                                </span>
                            </div>

                            {selectedDietary.length > 0 && (
                                <div className="flex justify-between items-center">
                                    <span className="text-sm text-neutral-600">Dietary</span>
                                    <span className="text-sm font-medium text-sai-charcoal text-right">
                                        {selectedDietary.join(', ')}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="flex justify-between items-end mb-2">
                            <span className="text-neutral-600 font-medium">Estimated Price</span>
                            <div className="flex items-center gap-2">
                                <span className="text-3xl font-bold text-sai-pink-dark">RM</span>
                                <Counter
                                    value={estimatedPrice}
                                    fontSize={30}
                                    padding={0}
                                    gap={2}
                                    textColor="var(--color-sai-pink-dark)"
                                    fontWeight="bold"
                                    gradientHeight={8}
                                    gradientFrom="rgb(250,250,250)"
                                    gradientTo="transparent"
                                />
                            </div>
                        </div>
                        <p className="text-xs text-neutral-500 mb-6 text-right">
                            Final quote depends on custom decoration complexity.
                        </p>

                        <button
                            type="button"
                            onClick={handleWhatsAppRedirect}
                            className="w-full min-h-[48px] py-4 bg-sai-charcoal text-white rounded-xl font-bold hover:bg-black transition-colors flex items-center justify-center gap-2 mb-4"
                        >
                            Request Quote on WhatsApp
                            <ChevronRight className="w-5 h-5" aria-hidden="true" />
                        </button>

                        <div className="bg-white rounded-xl p-4 border border-neutral-200 text-center">
                            <p className="text-sm text-sai-charcoal font-medium mb-2">Planning a tiered cake?</p>
                            <button
                                type="button"
                                onClick={handleTierCakeInquiry}
                                className="text-sm text-sai-pink-dark hover:underline font-medium"
                            >
                                Ask about multi-tier pricing
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
