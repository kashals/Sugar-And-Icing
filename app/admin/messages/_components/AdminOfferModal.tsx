'use client';

import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';
import { CustomSelect } from '@/app/components/ui/CustomSelect';
import {
    CHAT_LIMITS,
    parseSafeCurrency,
    sanitizeCurrencyInput,
    sanitizeIntegerInput,
} from '@/lib/input-guards';
import type { ChatMessageDTO, QuoteOfferDTO } from '@/lib/services/chatService';
import { useToast } from '@/app/components/ui/ToastProvider';

interface AdminOfferModalProps {
    isOpen: boolean;
    onClose: () => void;
    conversationId: string;
    defaultTitle: string;
    onSent: (result: { message: ChatMessageDTO; preview: string }) => void;
}

export function AdminOfferModal({
    isOpen,
    onClose,
    conversationId,
    defaultTitle,
    onSent,
}: AdminOfferModalProps) {
    const toast = useToast();
    const [title, setTitle] = useState(defaultTitle);
    const [quantity, setQuantity] = useState('1');
    const [price, setPrice] = useState('');
    const [description, setDescription] = useState('');
    const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
    const [expiresInHours, setExpiresInHours] = useState('72');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const parsedPrice = parseSafeCurrency(price, CHAT_LIMITS.OFFER_PRICE_MAX);
        const parsedQty = Math.min(100, Math.max(1, Number.parseInt(quantity || '1', 10) || 1));

        if (!title.trim()) {
            setError('Enter an item name.');
            return;
        }
        if (parsedPrice < CHAT_LIMITS.OFFER_PRICE_MIN) {
            setError(`Enter a total price of at least RM ${CHAT_LIMITS.OFFER_PRICE_MIN}.00.`);
            return;
        }

        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch(
                `/api/admin/chat/conversations/${encodeURIComponent(conversationId)}/offers`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        title: title.trim(),
                        description: description.trim(),
                        quantity: parsedQty,
                        quotedPrice: parsedPrice,
                        deliveryType,
                        expiresInHours: Number(expiresInHours),
                    }),
                }
            );
            const payload = (await res.json()) as {
                message?: ChatMessageDTO;
                preview?: string;
                error?: string;
            };
            if (!res.ok || !payload.message) {
                setError(payload.error ?? 'Unable to send price offer.');
                return;
            }
            toast.success('Price offer sent to customer.');
            setPrice('');
            setDescription('');
            onSent({
                message: payload.message,
                preview: payload.preview ?? `Price offer: RM ${parsedPrice.toFixed(2)}`,
            });
            onClose();
        } catch {
            setError('Network error while sending offer.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => {
                if (!submitting) onClose();
            }}
            size="md"
            preventClose={submitting}
            ariaLabel="Send price offer"
        >
            <form onSubmit={(e) => void handleSubmit(e)}>
                <ModalHeader
                    title="Send price offer"
                    description="The customer can accept and pay this exact total in the app. Sending a new offer replaces any previous pending quote."
                    onClose={onClose}
                    closeDisabled={submitting}
                    bordered
                />
                <ModalBody className="space-y-4">
                    <div>
                        <label htmlFor="offer-title" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Item name *
                        </label>
                        <input
                            id="offer-title"
                            required
                            maxLength={CHAT_LIMITS.OFFER_TITLE_MAX}
                            value={title}
                            onChange={(e) => setTitle(e.target.value.slice(0, CHAT_LIMITS.OFFER_TITLE_MAX))}
                            placeholder="Example: 6-inch Vintage Lambeth Cake"
                            className="w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm text-ink"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="offer-qty" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Quantity *
                            </label>
                            <input
                                id="offer-qty"
                                type="text"
                                inputMode="numeric"
                                required
                                value={quantity}
                                onChange={(e) =>
                                    setQuantity(sanitizeIntegerInput(e.target.value, CHAT_LIMITS.OFFER_QTY_MAX))
                                }
                                placeholder="1"
                                className="w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm font-medium text-ink tabular-nums"
                            />
                        </div>
                        <div>
                            <label htmlFor="offer-price" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Total price (RM) *
                            </label>
                            <input
                                id="offer-price"
                                type="text"
                                inputMode="decimal"
                                required
                                value={price}
                                onChange={(e) =>
                                    setPrice(sanitizeCurrencyInput(e.target.value, CHAT_LIMITS.OFFER_PRICE_MAX))
                                }
                                placeholder="0.00"
                                className="w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm font-medium text-ink tabular-nums"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="offer-delivery" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Pickup or delivery
                            </label>
                            <CustomSelect
                                id="offer-delivery"
                                value={deliveryType}
                                onChange={(val) => setDeliveryType(val as 'pickup' | 'delivery')}
                                options={[
                                    { value: 'pickup', label: 'Pickup' },
                                    { value: 'delivery', label: 'Delivery' },
                                ]}
                                ariaLabel="Pickup or delivery"
                                searchable={false}
                                buttonClassName="h-10 rounded-xl bg-canvas/40"
                            />
                        </div>
                        <div>
                            <label htmlFor="offer-expiry" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Valid for
                            </label>
                            <CustomSelect
                                id="offer-expiry"
                                value={expiresInHours}
                                onChange={setExpiresInHours}
                                options={[
                                    { value: '24', label: '24 hours' },
                                    { value: '72', label: '3 days' },
                                    { value: '168', label: '7 days' },
                                ]}
                                ariaLabel="Offer validity"
                                searchable={false}
                                buttonClassName="h-10 rounded-xl bg-canvas/40"
                            />
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label htmlFor="offer-notes" className="text-xs font-medium text-ink-secondary">
                                Notes for customer (optional)
                            </label>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                                {description.length}/{CHAT_LIMITS.OFFER_DESCRIPTION_MAX}
                            </span>
                        </div>
                        <textarea
                            id="offer-notes"
                            rows={3}
                            maxLength={CHAT_LIMITS.OFFER_DESCRIPTION_MAX}
                            value={description}
                            onChange={(e) =>
                                setDescription(e.target.value.slice(0, CHAT_LIMITS.OFFER_DESCRIPTION_MAX))
                            }
                            placeholder="Include agreed flavors, colors, topper, or delivery notes."
                            className="w-full px-3.5 py-2.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm text-ink resize-y"
                        />
                    </div>

                    {error && (
                        <div
                            className="p-3 rounded-[10px] bg-[#FDF1F0] border border-[#F0CBC6] text-xs text-[#9A2C20]"
                            role="alert"
                        >
                            {error}
                        </div>
                    )}
                </ModalBody>
                <ModalFooter>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={onClose}
                        className={buttonClass({ variant: 'secondary', size: 'md' })}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className={buttonClass({ variant: 'dark', size: 'md' })}
                    >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        Send offer
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}

interface AdminOfflineOrderModalProps {
    offer: QuoteOfferDTO | null;
    deliverySlots: string[];
    onClose: () => void;
    onRecorded: (orderId: string) => void;
}

export function AdminOfflineOrderModal({
    offer,
    deliverySlots,
    onClose,
    onRecorded,
}: AdminOfflineOrderModalProps) {
    const toast = useToast();
    const [paymentMethod, setPaymentMethod] = useState<'cash' | 'duitnow' | 'bank_transfer'>('duitnow');
    const [deliveryDate, setDeliveryDate] = useState('');
    const [deliverySlot, setDeliverySlot] = useState(deliverySlots[0] ?? '10:00 AM');
    const [markPaid, setMarkPaid] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!offer) return;
        if (!deliveryDate) {
            setError('Choose a pickup or delivery date.');
            return;
        }

        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch(
                `/api/admin/chat/offers/${encodeURIComponent(offer.id)}/offline-order`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        paymentMethod,
                        deliveryDate,
                        deliverySlot,
                        markPaid,
                    }),
                }
            );
            const payload = (await res.json()) as { orderId?: string; error?: string };
            if (!res.ok || !payload.orderId) {
                setError(payload.error ?? 'Unable to record offline order.');
                return;
            }
            toast.success('Offline order saved.');
            onRecorded(payload.orderId);
            onClose();
        } catch {
            setError('Network error while saving offline order.');
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <Modal
            isOpen={Boolean(offer)}
            onClose={() => {
                if (!submitting) onClose();
            }}
            size="sm"
            preventClose={submitting}
            ariaLabel="Record offline order"
        >
            <form onSubmit={(e) => void handleSubmit(e)}>
                <ModalHeader
                    title="Record offline order"
                    description={
                        offer
                            ? `Create an order for "${offer.title}" (RM ${offer.quotedPrice.toFixed(2)}) paid outside Stripe.`
                            : ''
                    }
                    onClose={onClose}
                    closeDisabled={submitting}
                    bordered
                />
                <ModalBody className="space-y-4">
                    <div>
                        <label htmlFor="offline-method" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Payment method
                        </label>
                        <CustomSelect
                            id="offline-method"
                            value={paymentMethod}
                            onChange={(v) => setPaymentMethod(v as 'cash' | 'duitnow' | 'bank_transfer')}
                            options={[
                                { value: 'duitnow', label: 'DuitNow QR' },
                                { value: 'bank_transfer', label: 'Bank transfer' },
                                { value: 'cash', label: 'Cash on pickup/delivery' },
                            ]}
                            ariaLabel="Payment method"
                            searchable={false}
                            buttonClassName="h-10 rounded-xl bg-canvas/40"
                        />
                    </div>

                    <div>
                        <label htmlFor="offline-date" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Pickup or delivery date *
                        </label>
                        <input
                            id="offline-date"
                            type="date"
                            required
                            value={deliveryDate}
                            onChange={(e) => setDeliveryDate(e.target.value)}
                            className="w-full h-10 px-3.5 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm text-ink"
                        />
                    </div>

                    <div>
                        <label htmlFor="offline-slot" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Time slot
                        </label>
                        <CustomSelect
                            id="offline-slot"
                            value={deliverySlot}
                            onChange={setDeliverySlot}
                            options={deliverySlots.map((slot) => ({ value: slot, label: slot }))}
                            ariaLabel="Time slot"
                            searchable={false}
                            buttonClassName="h-10 rounded-xl bg-canvas/40"
                        />
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer pt-1">
                        <input
                            type="checkbox"
                            checked={markPaid}
                            onChange={(e) => setMarkPaid(e.target.checked)}
                            className="w-4 h-4 accent-rose rounded"
                        />
                        <span className="text-xs text-ink-secondary">
                            Payment has already been received
                        </span>
                    </label>

                    {error && (
                        <div
                            className="p-3 rounded-[10px] bg-[#FDF1F0] border border-[#F0CBC6] text-xs text-[#9A2C20]"
                            role="alert"
                        >
                            {error}
                        </div>
                    )}
                </ModalBody>
                <ModalFooter>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={onClose}
                        className={buttonClass({ variant: 'secondary', size: 'md' })}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className={buttonClass({ variant: 'dark', size: 'md' })}
                    >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        Save order
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}
