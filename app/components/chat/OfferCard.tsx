'use client';

import { useState } from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';
import { Check, Clock, ExternalLink, Loader2, Store, Truck, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { OfferStatus, QuoteOfferDTO } from '@/lib/services/chatService';

const OFFER_STATUS_STYLES: Record<OfferStatus, { label: string; className: string }> = {
    pending: {
        label: 'Pending',
        className: 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]',
    },
    accepted: {
        label: 'Accepted',
        className: 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]',
    },
    declined: {
        label: 'Declined',
        className: 'bg-subtle text-ink-secondary border-hairline',
    },
    expired: {
        label: 'Expired',
        className: 'bg-subtle text-ink-muted border-hairline',
    },
    superseded: {
        label: 'Updated',
        className: 'bg-subtle text-ink-muted border-hairline',
    },
    cancelled: {
        label: 'Withdrawn',
        className: 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6]',
    },
};

interface OfferCardProps {
    offer: QuoteOfferDTO;
    viewerRole: 'customer' | 'admin';
    busy?: boolean;
    onAccept?: (offer: QuoteOfferDTO) => void;
    onDecline?: (offer: QuoteOfferDTO) => void;
    onCancel?: (offer: QuoteOfferDTO) => void;
    onRecordOffline?: (offer: QuoteOfferDTO) => void;
}

export function OfferCard({
    offer,
    viewerRole,
    busy = false,
    onAccept,
    onDecline,
    onCancel,
    onRecordOffline,
}: OfferCardProps) {
    const [nowMs] = useState(() => Date.now());
    const isExpired =
        offer.status === 'pending' && new Date(offer.expiresAt).getTime() <= nowMs;
    const effectiveStatus: OfferStatus = isExpired ? 'expired' : offer.status;
    const style = OFFER_STATUS_STYLES[effectiveStatus] ?? OFFER_STATUS_STYLES.pending;
    const expiryText =
        effectiveStatus === 'pending'
            ? `Expires ${formatDistanceToNow(new Date(offer.expiresAt), { addSuffix: true })}`
            : null;

    return (
        <div className="w-full max-w-[340px] rounded-2xl border border-border-strong bg-surface shadow-[var(--shadow-card)] overflow-hidden text-left">
            <div className="px-4 py-2.5 bg-canvas border-b border-hairline flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-ink-secondary">
                    Price offer
                </span>
                <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium ${style.className}`}
                >
                    {style.label}
                </span>
            </div>

            <div className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                        <p className="font-serif text-[17px] leading-snug font-medium text-ink break-words">
                            {offer.title}
                        </p>
                        <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                            Qty {offer.quantity}
                        </p>
                    </div>
                    <p className="text-lg font-semibold text-rose tabular-nums shrink-0">
                        {formatCurrency(offer.quotedPrice)}
                    </p>
                </div>

                {offer.description && (
                    <p className="text-xs text-ink-secondary leading-relaxed whitespace-pre-wrap break-words">
                        {offer.description}
                    </p>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-ink-muted">
                    <span className="inline-flex items-center gap-1 capitalize">
                        {offer.deliveryType === 'delivery' ? (
                            <Truck className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        ) : (
                            <Store className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        )}
                        {offer.deliveryType === 'delivery' ? 'Delivery' : 'Pickup'}
                    </span>
                    {expiryText && (
                        <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                            {expiryText}
                        </span>
                    )}
                </div>
            </div>

            {viewerRole === 'customer' && effectiveStatus === 'pending' && (
                <div className="px-4 py-3 border-t border-hairline bg-canvas/60 grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onDecline?.(offer)}
                        className="min-h-[44px] px-3 rounded-[10px] border border-border-strong bg-surface text-xs font-medium text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1"
                    >
                        <X className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                        Decline
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onAccept?.(offer)}
                        className="min-h-[44px] px-3 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-1"
                    >
                        {busy ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                            <Check className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                        )}
                        Accept &amp; pay
                    </button>
                </div>
            )}

            {viewerRole === 'customer' && effectiveStatus === 'accepted' && offer.orderId && (
                <div className="px-4 py-3 border-t border-hairline bg-canvas/60">
                    <Link
                        href={`/checkout?orderId=${encodeURIComponent(offer.orderId)}`}
                        className="w-full min-h-[44px] px-3 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                        Continue to checkout
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                    </Link>
                </div>
            )}

            {viewerRole === 'admin' && effectiveStatus === 'pending' && (
                <div className="px-4 py-3 border-t border-hairline bg-canvas/60 flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onRecordOffline?.(offer)}
                        className="flex-1 min-h-[40px] px-3 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                        Record offline order
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onCancel?.(offer)}
                        className="min-h-[40px] px-3 rounded-[10px] border border-[#E8C5C0] bg-surface text-[#9A2C20] text-xs font-medium hover:bg-[#FDF1F0] disabled:opacity-50 transition-colors"
                    >
                        Withdraw
                    </button>
                </div>
            )}

            {viewerRole === 'admin' && effectiveStatus === 'accepted' && offer.orderId && (
                <div className="px-4 py-3 border-t border-hairline bg-canvas/60 flex items-center gap-2">
                    <Link
                        href={`/admin/orders/${encodeURIComponent(offer.orderId)}`}
                        className="flex-1 min-h-[40px] px-3 rounded-[10px] border border-border-strong bg-surface text-ink text-xs font-medium hover:bg-subtle transition-colors inline-flex items-center justify-center gap-1.5"
                    >
                        View order
                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                    </Link>
                </div>
            )}
        </div>
    );
}
