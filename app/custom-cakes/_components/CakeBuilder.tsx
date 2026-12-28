'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronRight, Loader2, MessageSquare } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useToast } from '@/app/components/ui/ToastProvider';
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

    const router = useRouter();
    const toast = useToast();
    const [selectedSizeId, setSelectedSizeId] = useState(initialState.sizes[1]?.id ?? initialState.sizes[0].id);
    const [selectedBaseId, setSelectedBaseId] = useState(initialState.bases[0].id);
    const [selectedFrostingId, setSelectedFrostingId] = useState(initialState.frostings[0].id);
    const [selectedDietary, setSelectedDietary] = useState<string[]>([]);
    const [designNotes, setDesignNotes] = useState('');
    const [startingChat, setStartingChat] = useState(false);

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

    const handleChatQuote = async () => {
        setStartingChat(true);
        try {
            const res = await fetch('/api/chat/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic: 'custom_cake',
                    subject: `Custom ${selectedSize.label} cake`,
                    specs: {
                        size: selectedSize.weight ? `${selectedSize.label} (${selectedSize.weight})` : selectedSize.label,
                        base: selectedBase.label,
                        frosting: selectedFrosting.label,
                        dietary: selectedDietary,
                        designNotes: designNotes.trim() || undefined,
                        estimatedPrice,
                    },
                    message: designNotes.trim()
                        ? `Hi, I would like a custom cake quote.\n${designNotes.trim()}`
                        : `Hi, I would like a custom ${selectedSize.label} cake quote.`,
                }),
            });

            if (res.status === 401) {
                router.push('/login?redirect=%2Fcustom-cakes');
                return;
            }

            const payload = (await res.json()) as { conversationId?: string; error?: string };
            if (!res.ok || !payload.conversationId) {
                toast.error(payload.error ?? 'Unable to start chat right now.');
                return;
            }
            router.push(`/messages?chat=${encodeURIComponent(payload.conversationId)}`);
        } catch {
            toast.error('Network error while starting chat.');
        } finally {
            setStartingChat(false);
        }
    };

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
        <section className="py-16 lg:py-20 px-5 sm:px-6 lg:px-8 bg-surface border-t border-hairline scroll-mt-20" id="calculator">
            <div className="max-w-7xl mx-auto">
                <div className="max-w-xl mb-12">
                    <h2 className="text-3xl sm:text-4xl font-serif font-medium tracking-[-0.02em] text-ink mb-3">
                        Custom cake estimator
                    </h2>
                    <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                        Choose your base specifications to estimate starting price, then message us on WhatsApp to finalize design and delivery.
                    </p>
                </div>

                <div className="grid lg:grid-cols-12 gap-10 lg:gap-12">
                    <div className="lg:col-span-7 space-y-8">
                        <div>
                            <h3 className="font-sans text-sm font-semibold text-ink mb-3">
                                1. Choose size
                            </h3>
                            <div className="grid grid-cols-3 gap-3">
                                {sizes.map((size) => (
                                    <button
                                        key={size.id}
                                        type="button"
                                        onClick={() => setSelectedSizeId(size.id)}
                                        className={`min-h-[56px] p-3 rounded-[10px] border text-left transition-colors ${
                                            selectedSize.id === size.id
                                                ? 'border-rose bg-blush ring-1 ring-rose'
                                                : 'border-hairline bg-canvas hover:border-border-strong'
                                        }`}
                                    >
                                        <div className="font-semibold text-ink text-sm">{size.label}</div>
                                        <div className="text-xs text-ink-muted mt-0.5 tabular-nums">{size.weight}</div>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-sans text-sm font-semibold text-ink mb-3">
                                2. Pick base flavor
                            </h3>
                            <div className="grid grid-cols-2 gap-2.5 max-h-56 overflow-y-auto pr-1">
                                {bases.map((base) => (
                                    <button
                                        key={base.id}
                                        type="button"
                                        onClick={() => setSelectedBaseId(base.id)}
                                        className={`min-h-[44px] px-3.5 py-2 rounded-[10px] border text-left text-sm transition-colors flex justify-between items-center gap-2 ${
                                            selectedBase.id === base.id
                                                ? 'border-rose bg-blush text-rose font-medium ring-1 ring-rose'
                                                : 'border-hairline bg-canvas hover:border-border-strong text-ink-secondary'
                                        }`}
                                    >
                                        <span className="truncate">{base.label}</span>
                                        {base.type === 'premium' && (
                                            <span className="text-[11px] bg-subtle text-ink-secondary px-1.5 py-0.5 rounded font-medium shrink-0">
                                                Prem
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div>
                            <h3 className="font-sans text-sm font-semibold text-ink mb-3">
                                3. Pick frosting
                            </h3>
                            <div className="grid grid-cols-2 gap-2.5">
                                {frostings.map((frosting) => (
                                    <button
                                        key={frosting.id}
                                        type="button"
                                        onClick={() => setSelectedFrostingId(frosting.id)}
                                        className={`min-h-[44px] px-3.5 py-2 rounded-[10px] border text-left text-sm transition-colors flex justify-between items-center gap-2 ${
                                            selectedFrosting.id === frosting.id
                                                ? 'border-rose bg-blush text-rose font-medium ring-1 ring-rose'
                                                : 'border-hairline bg-canvas hover:border-border-strong text-ink-secondary'
                                        }`}
                                    >
                                        <span className="truncate">{frosting.label}</span>
                                        {frosting.type === 'premium' && (
                                            <span className="text-[11px] bg-subtle text-ink-secondary px-1.5 py-0.5 rounded font-medium shrink-0">
                                                Prem
                                            </span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {dietaryList.length > 0 && (
                            <div>
                                <h3 className="font-sans text-sm font-semibold text-ink mb-3">
                                    4. Dietary preferences
                                </h3>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {dietaryList.map((opt) => {
                                        const checked = selectedDietary.includes(opt.label);
                                        return (
                                            <label
                                                key={opt.id}
                                                className={`min-h-[44px] px-3.5 py-2 rounded-[10px] border text-sm flex items-center gap-2.5 cursor-pointer transition-colors ${
                                                    checked ? 'border-rose bg-blush' : 'border-hairline bg-canvas hover:border-border-strong'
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
                                                    className="w-4 h-4 accent-rose"
                                                />
                                                <span className="text-ink">{opt.label}</span>
                                                <span className="ml-auto text-xs text-ink-muted tabular-nums">
                                                    {opt.price > 0 ? `+RM ${opt.price}` : 'Free'}
                                                </span>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        <div>
                            <label htmlFor="cake-design-notes" className="font-sans text-sm font-semibold text-ink mb-3 block">
                                5. Design notes
                            </label>
                            <textarea
                                id="cake-design-notes"
                                value={designNotes}
                                onChange={(e) => setDesignNotes(e.target.value)}
                                maxLength={500}
                                placeholder="Describe your theme, colors, or inscription…"
                                className="w-full rounded-[10px] border border-border-strong bg-surface focus:border-rose focus-visible:ring-2 focus-visible:ring-rose/25 outline-none text-sm text-ink placeholder:text-ink-muted min-h-[104px] resize-none p-3.5 transition-colors"
                            />
                            <p className="text-xs text-ink-muted mt-2">
                                You can attach reference photos in chat after sending your quote request.
                            </p>
                        </div>
                    </div>

                    <div className="lg:col-span-5">
                        <div className="bg-canvas rounded-2xl p-6 sm:p-7 h-fit sticky top-24 border border-hairline">
                            <h3 className="font-serif text-2xl font-medium text-ink mb-6">Estimate summary</h3>

                            <div className="space-y-4 mb-7">
                                <div className="flex justify-between items-start pb-4 border-b border-hairline">
                                    <div>
                                        <div className="font-medium text-ink text-sm">{selectedSize.label}</div>
                                        <div className="text-xs text-ink-muted mt-0.5 tabular-nums">
                                            {selectedSize.weight}
                                            {selectedSize.serves ? ` | Serves ${selectedSize.serves}` : ''}
                                        </div>
                                    </div>
                                    <div className="text-sm font-semibold text-ink tabular-nums">
                                        RM {isPremiumSelection ? selectedSize.premiumPrice : selectedSize.basicPrice}
                                    </div>
                                </div>

                                <div className="flex justify-between items-center gap-3 text-sm">
                                    <span className="text-ink-muted">Base flavor</span>
                                    <span className="font-medium text-ink text-right">
                                        {selectedBase.label}
                                        {selectedBase.type === 'premium' && (
                                            <span className="ml-2 bg-subtle text-ink-secondary text-[11px] px-1.5 py-0.5 rounded font-medium">
                                                Prem
                                            </span>
                                        )}
                                    </span>
                                </div>

                                <div className="flex justify-between items-center gap-3 text-sm">
                                    <span className="text-ink-muted">Frosting</span>
                                    <span className="font-medium text-ink text-right">
                                        {selectedFrosting.label}
                                        {selectedFrosting.type === 'premium' && (
                                            <span className="ml-2 bg-subtle text-ink-secondary text-[11px] px-1.5 py-0.5 rounded font-medium">
                                                Prem
                                            </span>
                                        )}
                                    </span>
                                </div>

                                {selectedDietary.length > 0 && (
                                    <div className="flex justify-between items-start gap-3 text-sm">
                                        <span className="text-ink-muted">Dietary</span>
                                        <span className="font-medium text-ink text-right">
                                            {selectedDietary.join(', ')}
                                        </span>
                                    </div>
                                )}
                            </div>

                            <div className="flex justify-between items-end pt-4 border-t border-hairline mb-2">
                                <span className="text-sm font-medium text-ink-secondary">Estimated total</span>
                                <span className="text-2xl font-semibold text-rose tabular-nums">
                                    RM {estimatedPrice.toFixed(2)}
                                </span>
                            </div>
                            <p className="text-xs text-ink-muted mb-6 text-right">
                                Final quote depends on custom decoration complexity.
                            </p>

                            <div className="space-y-2.5 mb-4">
                                <button
                                    type="button"
                                    disabled={startingChat}
                                    onClick={() => void handleChatQuote()}
                                    className="w-full min-h-[48px] py-3.5 px-5 bg-ink text-surface rounded-[10px] text-sm font-medium hover:bg-rose transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                                >
                                    {startingChat ? (
                                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                    ) : (
                                        <MessageSquare className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                                    )}
                                    Chat for quote in app
                                </button>
                                <button
                                    type="button"
                                    onClick={handleWhatsAppRedirect}
                                    className="w-full min-h-[44px] py-3 px-5 border border-border-strong bg-surface text-ink rounded-[10px] text-sm font-medium hover:bg-subtle transition-colors flex items-center justify-center gap-2"
                                >
                                    Request quote on WhatsApp
                                    <ChevronRight className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                                </button>
                            </div>

                            <div className="bg-surface rounded-xl p-4 border border-hairline flex items-center justify-between gap-3">
                                <p className="text-xs text-ink-secondary">Planning a multi-tier cake?</p>
                                <button
                                    type="button"
                                    onClick={handleTierCakeInquiry}
                                    className="text-xs font-medium text-rose hover:text-rose-hover underline underline-offset-4 whitespace-nowrap"
                                >
                                    Ask pricing
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
