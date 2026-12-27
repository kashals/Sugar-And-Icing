'use client';

import { useCart } from '@/hooks/useCart';
import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2 } from 'lucide-react';
import ConfirmationModal from '@/app/components/ConfirmationModal';
import { generateProductSlug } from '@/lib/slugify';

export default function CartList() {
    const { items, updateQuantity, removeItem } = useCart();
    const [itemToRemove, setItemToRemove] = useState<string | null>(null);

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
            <ul className="divide-y divide-neutral-100">
                {items.map((item) => {
                    const productHref = `/products/${generateProductSlug({ id: item.productId, name: item.name })}`;
                    return (
                        <li key={item.id} className="p-6 flex flex-col sm:flex-row gap-6">
                            <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-xl overflow-hidden bg-neutral-50 flex-shrink-0 border border-neutral-200">
                                {item.image_url ? (
                                    <Image src={item.image_url} alt={item.name} fill className="object-cover" />
                                ) : (
                                    <div className="flex items-center justify-center h-full text-xs text-neutral-500">
                                        No image
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 flex flex-col">
                                <div className="flex justify-between items-start gap-4">
                                    <div>
                                        <h3 className="text-lg font-semibold text-sai-charcoal">
                                            <Link href={productHref} className="hover:text-sai-pink-dark transition-colors">
                                                {item.name}
                                            </Link>
                                        </h3>
                                        {item.description && (
                                            <p className="mt-1 text-sm text-neutral-600 line-clamp-1">{item.description}</p>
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
                                    <p className="text-lg font-bold text-sai-pink-dark font-serif whitespace-nowrap">
                                        RM {(item.price * item.quantity).toFixed(2)}
                                    </p>
                                </div>

                                <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-3">
                                        <div className="flex items-center gap-1 bg-neutral-50 rounded-lg border border-neutral-200 p-1">
                                            <button
                                                type="button"
                                                aria-label={`Decrease quantity for ${item.name}`}
                                                onClick={() => updateQuantity(item.id, item.quantity - 1)}
                                                className="w-9 h-9 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm text-neutral-700 transition-all disabled:opacity-40"
                                                disabled={item.quantity <= 1}
                                            >
                                                <Minus className="w-4 h-4" aria-hidden="true" />
                                            </button>
                                            <span className="w-9 text-center font-medium text-sai-charcoal">{item.quantity}</span>
                                            <button
                                                type="button"
                                                aria-label={`Increase quantity for ${item.name}`}
                                                onClick={() => updateQuantity(item.id, item.quantity + 1)}
                                                className="w-9 h-9 flex items-center justify-center rounded-md hover:bg-white hover:shadow-sm text-neutral-700 transition-all"
                                            >
                                                <Plus className="w-4 h-4" aria-hidden="true" />
                                            </button>
                                        </div>
                                        <div className="text-xs text-neutral-500">
                                            RM {item.price.toFixed(2)} each
                                        </div>
                                    </div>

                                    <button
                                        type="button"
                                        aria-label={`Remove ${item.name} from cart`}
                                        onClick={() => setItemToRemove(item.id)}
                                        className="min-h-[44px] text-neutral-500 hover:text-red-600 transition-colors flex items-center gap-1 text-sm font-medium px-2"
                                    >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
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
        <div className="text-xs text-neutral-600">
            <span className="capitalize font-medium text-neutral-800">{label.replace(/_/g, ' ')}: </span>
            <span className="break-words">
                {isLong && !expanded ? (
                    <>
                        {value.slice(0, 50)}...
                        <button
                            type="button"
                            onClick={() => setExpanded(true)}
                            className="text-sai-pink-dark hover:underline ml-1"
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
                                className="text-sai-pink-dark hover:underline ml-1"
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
