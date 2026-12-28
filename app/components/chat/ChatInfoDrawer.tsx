'use client';

import { useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import {
    ExternalLink,
    Image as ImageIcon,
    Lock,
    Mail,
    Phone,
    Search,
    Store,
    Tag,
    Truck,
    Unlock,
    X,
} from 'lucide-react';
import { formatCurrency, getInitials } from '@/lib/utils';
import type {
    ChatConversationSummary,
    ChatMessageDTO,
    OfferStatus,
} from '@/lib/services/chatService';

export interface ChatMediaItem {
    url: string;
    label: string;
}

interface ChatInfoDrawerProps {
    isOpen: boolean;
    onClose: () => void;
    conversation: ChatConversationSummary;
    messages: ChatMessageDTO[];
    media: ChatMediaItem[];
    viewerRole: 'customer' | 'admin';
    onOpenMedia: (index: number) => void;
    onStartSearch: () => void;
    onToggleStatus?: () => void;
}

const OFFER_BADGE_STYLES: Record<OfferStatus, { label: string; className: string }> = {
    pending: { label: 'Pending', className: 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]' },
    accepted: { label: 'Accepted', className: 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]' },
    declined: { label: 'Declined', className: 'bg-subtle text-ink-secondary border-hairline' },
    expired: { label: 'Expired', className: 'bg-subtle text-ink-muted border-hairline' },
    superseded: { label: 'Updated', className: 'bg-subtle text-ink-muted border-hairline' },
    cancelled: { label: 'Withdrawn', className: 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6]' },
};

const TOPIC_LABELS: Record<string, string> = {
    custom_cake: 'Custom cake quote',
    treat_quote: 'Treat quote',
    general: 'General message',
};

export function ChatInfoDrawer({
    isOpen,
    onClose,
    conversation,
    messages,
    media,
    viewerRole,
    onOpenMedia,
    onStartSearch,
    onToggleStatus,
}: ChatInfoDrawerProps) {
    useEffect(() => {
        if (!isOpen) return;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose]);

    const offers = useMemo(() => {
        return messages
            .filter((m) => m.messageType === 'offer' && m.offer)
            .map((m) => m.offer!)
            .reverse();
    }, [messages]);

    const specs = conversation.specs;
    const hasSpecs = Boolean(
        specs.size ||
            specs.base ||
            specs.frosting ||
            (specs.dietary && specs.dietary.length > 0) ||
            specs.cakeMessage ||
            specs.designNotes ||
            typeof specs.quantity === 'number' ||
            (typeof specs.estimatedPrice === 'number' && specs.estimatedPrice > 0) ||
            specs.referenceImageUrl
    );
    const refMediaIndex = specs.referenceImageUrl
        ? media.findIndex((item) => item.url === specs.referenceImageUrl)
        : -1;
    const isClosed = conversation.status === 'closed';

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Chat details and shared media"
                    initial={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.4 }}
                    animate={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
                    exit={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.4 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed inset-0 z-[70] bg-canvas text-ink flex flex-col overflow-hidden"
                >
                    <header className="h-14 px-4 sm:px-6 border-b border-hairline bg-surface/90 backdrop-blur-md flex items-center justify-between gap-3 shrink-0">
                        <h2 className="font-serif text-lg sm:text-xl font-medium text-ink truncate">
                            Chat details
                        </h2>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close chat details"
                            className="w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle transition-colors shrink-0"
                        >
                            <X className="w-5 h-5" strokeWidth={1.8} aria-hidden="true" />
                        </button>
                    </header>

                    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
                        <div className="max-w-2xl mx-auto w-full space-y-4">
                            <section
                                className={`grid gap-2.5 ${
                                    viewerRole === 'admin' && onToggleStatus
                                        ? 'grid-cols-2'
                                        : 'grid-cols-1'
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        onClose();
                                        onStartSearch();
                                    }}
                                    className="min-h-[48px] px-4 rounded-2xl bg-surface border border-hairline hover:bg-blush/50 hover:border-blush-border text-sm font-medium text-ink inline-flex items-center justify-center gap-2 transition-colors"
                                >
                                    <Search className="w-4 h-4 text-rose" strokeWidth={1.7} aria-hidden="true" />
                                    Search in chat
                                </button>
                                {viewerRole === 'admin' && onToggleStatus && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            onToggleStatus();
                                            onClose();
                                        }}
                                        className="min-h-[48px] px-4 rounded-2xl bg-surface border border-hairline hover:bg-blush/50 hover:border-blush-border text-sm font-medium text-ink inline-flex items-center justify-center gap-2 transition-colors"
                                    >
                                        {isClosed ? (
                                            <>
                                                <Unlock className="w-4 h-4 text-rose" strokeWidth={1.7} aria-hidden="true" />
                                                Reopen chat
                                            </>
                                        ) : (
                                            <>
                                                <Lock className="w-4 h-4 text-ink-secondary" strokeWidth={1.7} aria-hidden="true" />
                                                Close chat
                                            </>
                                        )}
                                    </button>
                                )}
                            </section>

                            {viewerRole === 'admin' && conversation.customer && (
                                <section className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 space-y-3">
                                    <h3 className="text-xs font-semibold text-ink-secondary">
                                        Customer
                                    </h3>
                                    <div className="flex items-center gap-3.5">
                                        <div className="relative w-12 h-12 rounded-full bg-blush text-rose flex items-center justify-center text-sm font-semibold overflow-hidden shrink-0 border border-blush-border">
                                            {conversation.customer.avatarUrl ? (
                                                <Image
                                                    src={conversation.customer.avatarUrl}
                                                    alt={conversation.customer.name}
                                                    fill
                                                    sizes="48px"
                                                    className="object-cover"
                                                />
                                            ) : (
                                                getInitials(
                                                    conversation.customer.name,
                                                    undefined,
                                                    conversation.customer.email ?? undefined
                                                )
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-sm font-semibold text-ink truncate">
                                                {conversation.customer.name}
                                            </p>
                                            {conversation.customer.email && (
                                                <p className="text-xs text-ink-muted truncate flex items-center gap-1.5 mt-0.5">
                                                    <Mail className="w-3 h-3 shrink-0" aria-hidden="true" />
                                                    <span className="truncate">{conversation.customer.email}</span>
                                                </p>
                                            )}
                                            {conversation.customer.phone && (
                                                <p className="text-xs text-ink-muted truncate flex items-center gap-1.5 mt-0.5 tabular-nums">
                                                    <Phone className="w-3 h-3 shrink-0" aria-hidden="true" />
                                                    <span>{conversation.customer.phone}</span>
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <Link
                                        href={`/admin/customers/${encodeURIComponent(conversation.customer.id)}?from=${encodeURIComponent(`/admin/messages?chat=${conversation.id}`)}`}
                                        className="w-full min-h-[40px] px-3.5 rounded-xl border border-blush-border bg-blush/50 text-xs font-medium text-rose hover:bg-blush transition-colors inline-flex items-center justify-center gap-1.5"
                                    >
                                        View full profile
                                        <ExternalLink className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                    </Link>
                                </section>
                            )}

                            <section className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold text-ink-secondary">
                                        Quote details
                                    </h3>
                                    <span className="text-[11px] text-ink-muted">
                                        {TOPIC_LABELS[conversation.topic] ?? 'Message'}
                                    </span>
                                </div>

                                {hasSpecs ? (
                                    <div className="space-y-3">
                                        {specs.referenceImageUrl && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    if (refMediaIndex >= 0) onOpenMedia(refMediaIndex);
                                                }}
                                                className="relative w-full max-w-xs aspect-[16/10] rounded-xl overflow-hidden border border-hairline bg-canvas"
                                                aria-label="Open reference photo"
                                            >
                                                <Image
                                                    src={specs.referenceImageUrl}
                                                    alt={conversation.subject}
                                                    fill
                                                    sizes="320px"
                                                    className="object-cover"
                                                    unoptimized
                                                />
                                            </button>
                                        )}
                                        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
                                            {specs.size && (
                                                <div>
                                                    <dt className="text-[11px] text-ink-muted">Size</dt>
                                                    <dd className="font-medium text-ink">{specs.size}</dd>
                                                </div>
                                            )}
                                            {specs.base && (
                                                <div>
                                                    <dt className="text-[11px] text-ink-muted">Flavor</dt>
                                                    <dd className="font-medium text-ink">{specs.base}</dd>
                                                </div>
                                            )}
                                            {specs.frosting && (
                                                <div>
                                                    <dt className="text-[11px] text-ink-muted">Frosting</dt>
                                                    <dd className="font-medium text-ink">{specs.frosting}</dd>
                                                </div>
                                            )}
                                            {typeof specs.quantity === 'number' && (
                                                <div>
                                                    <dt className="text-[11px] text-ink-muted">Quantity</dt>
                                                    <dd className="font-medium text-ink tabular-nums">{specs.quantity}</dd>
                                                </div>
                                            )}
                                            {typeof specs.estimatedPrice === 'number' && specs.estimatedPrice > 0 && (
                                                <div>
                                                    <dt className="text-[11px] text-ink-muted">Estimated price</dt>
                                                    <dd className="font-medium text-rose tabular-nums">
                                                        {formatCurrency(specs.estimatedPrice)}
                                                    </dd>
                                                </div>
                                            )}
                                        </dl>
                                        {specs.dietary && specs.dietary.length > 0 && (
                                            <div className="text-xs">
                                                <span className="text-[11px] text-ink-muted block">Dietary</span>
                                                <span className="font-medium text-ink">
                                                    {specs.dietary.join(', ')}
                                                </span>
                                            </div>
                                        )}
                                        {specs.cakeMessage && (
                                            <div className="text-xs">
                                                <span className="text-[11px] text-ink-muted block">Message on cake</span>
                                                <span className="font-medium text-ink">
                                                    &ldquo;{specs.cakeMessage}&rdquo;
                                                </span>
                                            </div>
                                        )}
                                        {specs.designNotes && (
                                            <div className="text-xs">
                                                <span className="text-[11px] text-ink-muted block">Notes</span>
                                                <p className="text-ink-secondary whitespace-pre-wrap break-words leading-relaxed">
                                                    {specs.designNotes}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <p className="text-xs text-ink-muted">
                                        Started {format(new Date(conversation.createdAt), 'MMM d, yyyy')}.
                                    </p>
                                )}
                            </section>

                            <section className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold text-ink-secondary inline-flex items-center gap-1.5">
                                        <ImageIcon className="w-3.5 h-3.5 text-rose" strokeWidth={1.7} aria-hidden="true" />
                                        Shared media
                                    </h3>
                                    <span className="text-[11px] text-ink-muted tabular-nums">
                                        {media.length}
                                    </span>
                                </div>

                                {media.length === 0 ? (
                                    <p className="text-xs text-ink-muted py-1">No media shared yet.</p>
                                ) : (
                                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                                        {media.map((item, idx) => (
                                            <button
                                                key={`${item.url}-${idx}`}
                                                type="button"
                                                onClick={() => onOpenMedia(idx)}
                                                aria-label={`Open ${item.label}`}
                                                className="relative aspect-square rounded-xl overflow-hidden border border-hairline bg-canvas hover:opacity-90 transition-opacity"
                                            >
                                                <Image
                                                    src={item.url}
                                                    alt={item.label}
                                                    fill
                                                    sizes="140px"
                                                    className="object-cover"
                                                    unoptimized
                                                />
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </section>

                            <section className="rounded-2xl bg-surface border border-hairline p-4 sm:p-5 space-y-3">
                                <div className="flex items-center justify-between gap-2">
                                    <h3 className="text-xs font-semibold text-ink-secondary inline-flex items-center gap-1.5">
                                        <Tag className="w-3.5 h-3.5 text-rose" strokeWidth={1.7} aria-hidden="true" />
                                        Price offers
                                    </h3>
                                    <span className="text-[11px] text-ink-muted tabular-nums">
                                        {offers.length}
                                    </span>
                                </div>

                                {offers.length === 0 ? (
                                    <p className="text-xs text-ink-muted py-1">No price offers sent yet.</p>
                                ) : (
                                    <ul className="space-y-2">
                                        {offers.map((offer) => {
                                            const badge =
                                                OFFER_BADGE_STYLES[offer.status] ?? OFFER_BADGE_STYLES.pending;
                                            const orderHref = offer.orderId
                                                ? viewerRole === 'admin'
                                                    ? `/admin/orders/${encodeURIComponent(offer.orderId)}`
                                                    : `/checkout?orderId=${encodeURIComponent(offer.orderId)}`
                                                : null;

                                            return (
                                                <li
                                                    key={offer.id}
                                                    className="rounded-xl border border-hairline bg-canvas/55 p-3 space-y-1.5"
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <p className="text-xs font-semibold text-ink truncate">
                                                            {offer.title}
                                                        </p>
                                                        <span
                                                            className={`px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0 leading-none ${badge.className}`}
                                                        >
                                                            {badge.label}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted">
                                                        <span className="inline-flex items-center gap-1">
                                                            {offer.deliveryType === 'delivery' ? (
                                                                <Truck className="w-3 h-3" aria-hidden="true" />
                                                            ) : (
                                                                <Store className="w-3 h-3" aria-hidden="true" />
                                                            )}
                                                            Qty {offer.quantity}
                                                        </span>
                                                        <span className="font-semibold text-rose tabular-nums">
                                                            {formatCurrency(offer.quotedPrice)}
                                                        </span>
                                                    </div>
                                                    {orderHref && offer.status === 'accepted' && (
                                                        <Link
                                                            href={orderHref}
                                                            className="inline-flex items-center gap-1 text-[11px] font-medium text-rose hover:underline pt-0.5"
                                                        >
                                                            {viewerRole === 'admin'
                                                                ? 'View order'
                                                                : 'Continue to checkout'}
                                                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                                        </Link>
                                                    )}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </section>
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
