'use client';

import { useCart } from '@/hooks/useCart';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import ConfirmationModal from '@/app/components/ConfirmationModal';
import { generateProductSlug } from '@/lib/slugify';

function CartItemThumb({ src, alt }: { src: string | null | undefined; alt: string }) {
    const [imgError, setImgError] = useState(false);

    return (
        <div className="relative w-24 h-24 sm:w-28 sm:h-28 rounded-[10px] overflow-hidden bg-subtle flex-shrink-0 border border-hairline">
            {src && !imgError ? (
                <Image
                    src={src}
                    alt={alt}
                    fill
                    sizes="112px"
                    className="object-cover"
                    onError={() => setImgError(true)}
                />
            ) : (
                <div className="flex items-center justify-center h-full text-xs text-ink-muted">
                    No image
                </div>
            )}
        </div>
    );
}

export default function CartList() {
    const { items, updateQuantity, removeItem } = useCart();
    const [itemToRemove, setItemToRemove] = useState<string | null>(null);

    return (
        <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
            <ul className="divide-y divide-hairline">
                {items.map((item) => {
                    const productHref = `/products/${generateProductSlug({ id: item.productId, name: item.name })}`;
                    return (
                        <li key={item.id} className="p-5 sm:p-6 flex flex-col sm:flex-row gap-5">
                            <CartItemThumb src={item.image_url} alt={item.name} />

                            <div className="flex-1 flex flex-col min-w-0">
                                <div className="flex justify-between items-start gap-4">
                                    <div className="min-w-0">
                                        <h3 className="text-xl font-serif font-medium text-ink">
                                            <Link href={productHref} className="hover:text-rose transition-colors">
                                                {item.name}
                                            </Link>
                                        </h3>
                                        {item.description && (
                                            <p className="mt-1 text-sm text-ink-secondary line-clamp-1">{item.description}</p>
                                        )}

                                        {item.metadata && (
                                            <div className="mt-2 space-y-1 max-w-md">
                                                {Object.entries(item.metadata).map(([key, value]) => {
                                                    if (!value || (Array.isArray(value) && value.length === 0)) return null;
                                                    const displayValue = Array.isArray(value) ? value.join(', ') : String(value);
                                                    return <TruncatableValue key={key} label={key} value={displayValue} />;
                                                })}
                                            </div>
                                        )}
                                    </div>
                                    <p className="text-base font-semibold text-ink whitespace-nowrap tabular-nums">
                                        RM {(item.price * item.quantity).toFixed(2)}
                                    </p>
                                </div>

                                <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1 bg-canvas rounded-[10px] border border-border-strong p-0.5">
                                            <button
                                                type="button"
                                                aria-label={`Decrease quantity for ${item.name}`}
                                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface text-ink transition-colors disabled:opacity-40"
                                                disabled={item.quantity <= 1}
                                            >
                                                <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                            <span className="w-8 text-center text-sm font-medium text-ink tabular-nums">{item.quantity}</span>
                                            <button
                                                type="button"
                                                aria-label={`Increase quantity for ${item.name}`}
                                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface text-ink transition-colors"
                                            >
                                                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                                            </button>
                                        </div>
                                        <div className="text-xs text-ink-muted tabular-nums">
                                            RM {item.price.toFixed(2)} each
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        aria-label={`Remove ${item.name} from cart`}
                                        onClick={() => setItemToRemove(item.id)}
                                        className="min-h-[40px] text-ink-muted hover:text-[#9A2C20] transition-colors flex items-center gap-1.5 text-sm font-medium px-2 rounded-[10px]"
                                    >
                                        <Trash2 className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                        <span className="hidden sm:inline">Remove</span>
                                    </button>
                                </div>
                            </div>
                        </li>
                    );
                })}
            </ul>

            <ConfirmationModal
                isOpen={Boolean(itemToRemove)}
                onClose={() => setItemToRemove(null)}
                onConfirm={() => {
                    if (itemToRemove) removeItem(itemToRemove);
                }}
                title="Remove Item?"
                description="Remove this item from your cart?"
                confirmLabel="Remove"
                variant="danger"
            />
        </div>
    );
}

function TruncatableValue({ label, value }: { label: string; value: string }) {
    const [expanded, setExpanded] = useState(false);
    const isLong = value.length > 50;

    return (
        <div className="text-xs text-ink-secondary">
            <span className="capitalize font-medium text-ink">{label.replace(/_/g, ' ')}: </span>
            <span className="break-words">
                {isLong && !expanded ? (
                    <>
                        {value.slice(0, 50)}...
                        <button
                            type="button"
                            onClick={() => setExpanded(true)}
                            className="text-rose hover:underline ml-1"
                        >
                            more
                        </button>
                    </>
                ) : (
                    <>
                        {value}
                        {isLong && (
                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                className="text-rose hover:underline ml-1"
                            >
                                less
                            </button>
                        )}
                    </>
                )}
            </span>
        </div>
    );
}
