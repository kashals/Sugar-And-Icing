'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { X, MessageCircle, MessageSquare, Info, Loader2 } from 'lucide-react';
import { CAKE_SIZES, CAKE_BASES, CAKE_FROSTINGS, CAKE_DIETARY_OPTIONS } from '../constants';
import { useToast } from '@/app/components/ui/ToastProvider';

interface CakeDetailContentProps {
    cakeName: string;
    imageUrl?: string;
    description?: string;
    className?: string;
    headingLevel?: 'h1' | 'h2';
    onClose?: () => void;
}

export default function CakeDetailContent({
    cakeName,
    imageUrl,
    description,
    className = '',
    headingLevel = 'h2',
    onClose,
}: CakeDetailContentProps) {
    const HeadingTag = headingLevel;
    const router = useRouter();
    const toast = useToast();
    const [selectedSize, setSelectedSize] = useState(CAKE_SIZES[1]);
    const [selectedBase, setSelectedBase] = useState(CAKE_BASES[0]);
    const [selectedFrosting, setSelectedFrosting] = useState(CAKE_FROSTINGS[0]);
    const [selectedDietaryOptions, setSelectedDietaryOptions] = useState<string[]>([]);
    const [message, setMessage] = useState('');
    const [designNotes, setDesignNotes] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [startingChat, setStartingChat] = useState(false);

    const handleChatInApp = async () => {
        const dietaryLabels = selectedDietaryOptions
            .map((id) => CAKE_DIETARY_OPTIONS.find((opt) => opt.id === id)?.label)
            .filter((l): l is string => Boolean(l));

        const summaryText = [
            `Hi, I would like a quote based on ${cakeName}.`,
            designNotes.trim() ? `Design notes: ${designNotes.trim()}` : null,
            message.trim() ? `Message on cake: ${message.trim()}` : null,
        ]
            .filter(Boolean)
            .join('\n');

        setStartingChat(true);
        try {
            const res = await fetch('/api/chat/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic: 'custom_cake',
                    subject: cakeName.slice(0, 100) || 'Custom cake quote',
                    specs: {
                        size: `${selectedSize.weight} (${selectedSize.serves} pax)`,
                        base: selectedBase.label,
                        frosting: selectedFrosting.label,
                        dietary: dietaryLabels,
                        cakeMessage: message.trim() || undefined,
                        designNotes: designNotes.trim() || undefined,
                        quantity,
                        referenceImageUrl: imageUrl || undefined,
                    },
                    message: summaryText,
                }),
            });

            if (res.status === 401) {
                onClose?.();
                router.push(`/login?redirect=${encodeURIComponent(window.location.pathname)}`);
                return;
            }

            const payload = (await res.json()) as { conversationId?: string; error?: string };
            if (!res.ok || !payload.conversationId) {
                toast.error(payload.error ?? 'Unable to start chat right now.');
                return;
            }

            onClose?.();
            router.push(`/messages?chat=${encodeURIComponent(payload.conversationId)}`);
        } catch {
            toast.error('Network error while starting chat.');
        } finally {
            setStartingChat(false);
        }
    };

    const handleRequestQuote = () => {
        const dietaryLabels = selectedDietaryOptions
            .map((id) => CAKE_DIETARY_OPTIONS.find((opt) => opt.id === id)?.label)
            .filter(Boolean)
            .join(', ');

        const lines = [
            "Hi! I'm interested in ordering a custom cake.",
            '',
            `Design Reference: ${cakeName}`,
            `Weight: ${selectedSize.weight} (serves ${selectedSize.serves})`,
            `Base Flavor: ${selectedBase.label}`,
            `Frosting: ${selectedFrosting.label}`,
            dietaryLabels ? `Dietary: ${dietaryLabels}` : null,
            message ? `Message on Cake: ${message}` : null,
            designNotes ? `Design Notes: ${designNotes}` : null,
            quantity > 1 ? `Quantity: ${quantity}` : null,
            '',
            'Please let me know the estimated price and availability.',
        ].filter(Boolean).join('\n');

        const whatsappUrl = `https://wa.me/60108091351?text=${encodeURIComponent(lines)}`;
        window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    };

    return (
        <div className={`flex flex-col md:flex-row md:h-full ${className}`}>
            <div className="w-full md:w-1/2 bg-subtle relative h-64 md:h-full flex-shrink-0 border-b md:border-b-0 md:border-r border-hairline">
                {imageUrl ? (
                    <Image
                        src={imageUrl}
                        alt={cakeName}
                        fill
                        sizes="(max-width: 768px) 100vw, 50vw"
                        priority={headingLevel === 'h1'}
                        className="object-cover"
                    />
                ) : (
                    <div className="flex items-center justify-center h-full text-sm text-ink-muted">
                        No image available
                    </div>
                )}
            </div>

            <div className="w-full md:w-1/2 flex flex-col md:h-full bg-surface relative">
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close cake details"
                        className="absolute top-4 right-4 z-10 hidden md:flex w-9 h-9 bg-surface border border-hairline hover:bg-subtle rounded-[10px] items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                    >
                        <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                    </button>
                )}

                <div className="p-6 pb-4 flex-shrink-0 border-b border-hairline">
                    <HeadingTag className="text-3xl font-serif font-medium text-ink mb-2 pr-10">{cakeName}</HeadingTag>
                    {description && <p className="text-ink-secondary leading-relaxed text-sm mb-3">{description}</p>}
                    <div className="bg-blush rounded-[10px] p-3 border border-blush-border flex gap-2 items-start">
                        <Info className="w-4 h-4 text-rose shrink-0 mt-0.5" strokeWidth={1.6} aria-hidden="true" />
                        <p className="text-xs text-ink-secondary leading-relaxed">
                            Reference design. Customize size, flavors, and colors when requesting a quote.
                        </p>
                    </div>
                </div>

                <div className="md:flex-1 md:overflow-y-auto p-6 space-y-6 overscroll-contain">
                    <section>
                        <h3 className="text-sm font-semibold text-ink mb-3">1. Select weight</h3>
                        <div className="grid grid-cols-3 gap-2.5">
                            {CAKE_SIZES.map((size) => (
                                <button
                                    key={size.id}
                                    type="button"
                                    onClick={() => setSelectedSize(size)}
                                    className={`min-h-[56px] p-3 rounded-[10px] border text-left transition-colors ${
                                        selectedSize.id === size.id
                                            ? 'border-rose bg-blush ring-1 ring-rose'
                                            : 'border-hairline bg-canvas hover:border-border-strong'
                                    }`}
                                >
                                    <div className="font-semibold text-ink text-sm tabular-nums">{size.weight}</div>
                                    <div className="text-xs text-ink-muted mt-0.5 tabular-nums">{size.serves} pax</div>
                                </button>
                            ))}
                        </div>
                    </section>

                    <section>
                        <h3 className="text-sm font-semibold text-ink mb-3">2. Base flavor</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {CAKE_BASES.map((base) => (
                                <button
                                    key={base.id}
                                    type="button"
                                    onClick={() => setSelectedBase(base)}
                                    className={`min-h-[44px] px-3 py-2 rounded-[10px] border text-left text-sm transition-colors flex justify-between items-center gap-2 ${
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
                    </section>

                    <section>
                        <h3 className="text-sm font-semibold text-ink mb-3">3. Frosting</h3>
                        <div className="grid grid-cols-2 gap-2">
                            {CAKE_FROSTINGS.map((frosting) => (
                                <button
                                    key={frosting.id}
                                    type="button"
                                    onClick={() => setSelectedFrosting(frosting)}
                                    className={`min-h-[44px] px-3 py-2 rounded-[10px] border text-left text-sm transition-colors flex justify-between items-center gap-2 ${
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
                    </section>

                    <section>
                        <span className="block text-sm font-semibold text-ink mb-2">Dietary options</span>
                        <div className="space-y-2">
                            {CAKE_DIETARY_OPTIONS.map((opt) => (
                                <label key={opt.id} className="flex items-center gap-2.5 cursor-pointer min-h-[36px]">
                                    <input
                                        type="checkbox"
                                        checked={selectedDietaryOptions.includes(opt.id)}
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                setSelectedDietaryOptions([...selectedDietaryOptions, opt.id]);
                                            } else {
                                                setSelectedDietaryOptions(selectedDietaryOptions.filter((id) => id !== opt.id));
                                            }
                                        }}
                                        className="w-4 h-4 accent-rose rounded"
                                    />
                                    <span className="text-sm text-ink-secondary">{opt.label}</span>
                                </label>
                            ))}
                        </div>
                    </section>

                    <div className="space-y-4">
                        <div>
                            <label htmlFor="cake-detail-notes" className="block text-sm font-medium text-ink mb-1.5">
                                Design notes <span className="text-ink-muted font-normal">(optional)</span>
                            </label>
                            <textarea
                                id="cake-detail-notes"
                                value={designNotes}
                                onChange={(e) => setDesignNotes(e.target.value)}
                                placeholder="Describe desired colors, theme, or topper…"
                                className="w-full px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose outline-none text-sm min-h-[84px] resize-none placeholder:text-ink-muted"
                                maxLength={500}
                            />
                        </div>

                        <div>
                            <label htmlFor="cake-detail-message" className="block text-sm font-medium text-ink mb-1.5">
                                Message on cake <span className="text-ink-muted font-normal">(optional)</span>
                            </label>
                            <input
                                id="cake-detail-message"
                                type="text"
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Example: Happy Birthday Sarah"
                                className="w-full h-11 px-3.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose outline-none text-sm placeholder:text-ink-muted"
                                maxLength={30}
                            />
                        </div>

                        <div>
                            <span className="block text-sm font-medium text-ink mb-1.5">Quantity</span>
                            <div className="inline-flex items-center gap-1 border border-border-strong rounded-[10px] p-1 bg-canvas">
                                <button
                                    type="button"
                                    aria-label="Decrease quantity"
                                    onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                    className="w-9 h-9 rounded-lg hover:bg-surface flex items-center justify-center text-ink transition-colors"
                                >
                                    -
                                </button>
                                <span className="w-10 text-center font-semibold text-sm text-ink tabular-nums">{quantity}</span>
                                <button
                                    type="button"
                                    aria-label="Increase quantity"
                                    onClick={() => setQuantity(quantity + 1)}
                                    className="w-9 h-9 rounded-lg hover:bg-surface flex items-center justify-center text-ink transition-colors"
                                >
                                    +
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="p-5 sm:p-6 border-t border-hairline bg-surface flex-shrink-0 pb-24 md:pb-6 space-y-2.5">
                    <p className="text-xs text-ink-muted">
                        Final pricing depends on design complexity and is confirmed before payment.
                    </p>
                    <button
                        type="button"
                        disabled={startingChat}
                        onClick={() => void handleChatInApp()}
                        className="w-full min-h-[46px] px-5 rounded-[10px] bg-ink hover:bg-rose text-surface text-sm font-medium transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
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
                        onClick={handleRequestQuote}
                        className="w-full min-h-[44px] px-5 rounded-[10px] border border-border-strong bg-surface hover:bg-subtle text-ink text-sm font-medium transition-colors flex items-center justify-center gap-2"
                    >
                        <MessageCircle className="w-4 h-4 text-rose" strokeWidth={1.7} aria-hidden="true" />
                        Ask on WhatsApp instead
                    </button>
                </div>
            </div>
        </div>
    );
}
