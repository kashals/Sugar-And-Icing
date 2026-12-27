'use client';

import Image from 'next/image';
import { Loader2, Lock } from 'lucide-react';
import { isValidEmail, isValidPhone, isValidName } from '@/lib/validators';
import type { CartItem } from '@/types';
import type { CheckoutContact } from '@/hooks/useCheckout';

interface OrderSummaryProps {
    cartItems: CartItem[];
    cartTotal: number;
    isProcessing: boolean;
    contact: CheckoutContact;
    deliveryType: 'pickup' | 'delivery';
    selectedAddress: string;
    deliveryDate: string;
    deliverySlot: string;
}

export default function OrderSummary({
    cartItems,
    cartTotal,
    isProcessing,
    contact,
    deliveryType,
    selectedAddress,
    deliveryDate,
    deliverySlot,
}: OrderSummaryProps) {
    const isContactComplete =
        isValidName(contact.first_name) &&
        isValidName(contact.last_name) &&
        isValidEmail(contact.email) &&
        isValidPhone(contact.phone);

    const isScheduleValid = Boolean(deliveryDate && deliverySlot);
    const isDeliveryValid = isScheduleValid && (deliveryType === 'pickup' || Boolean(selectedAddress));

    return (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-neutral-200 sticky top-24">
            <h2 className="text-lg font-bold text-sai-charcoal mb-4">Order Summary</h2>

            <div className="space-y-4 mb-6">
                {cartItems.map((item) => (
                    <div key={item.id} className="flex gap-3">
                        <div className="relative w-16 h-16 rounded-md overflow-hidden bg-neutral-100 border border-neutral-200 flex-shrink-0">
                            {item.image_url ? (
                                <Image src={item.image_url} alt={item.name} fill className="object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">
                                    No image
                                </div>
                            )}
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-sai-charcoal truncate">{item.name}</p>
                            <p className="text-sm text-sai-pink-dark font-semibold">
                                RM {(item.price * item.quantity).toFixed(2)}
                            </p>
                            <p className="text-xs text-neutral-500">Qty: {item.quantity}</p>
                        </div>
                    </div>
                ))}
            </div>

            <div className="border-t border-neutral-200 pt-4 flex justify-between text-base font-bold text-sai-charcoal">
                <span>Total</span>
                <span>RM {cartTotal.toFixed(2)}</span>
            </div>

            <div className="hidden lg:block mt-6">
                <button
                    type="submit"
                    form="checkout-form"
                    disabled={isProcessing || !isContactComplete || !isDeliveryValid}
                    className="w-full min-h-[48px] bg-sai-charcoal text-white py-4 rounded-xl font-bold hover:bg-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                    {isProcessing ? (
                        <Loader2 className="animate-spin w-5 h-5" aria-hidden="true" />
                    ) : (
                        <>
                            <Lock className="w-4 h-4" aria-hidden="true" />
                            Pay RM {cartTotal.toFixed(2)}
                        </>
                    )}
                </button>
                {!isContactComplete && (
                    <p className="text-xs text-red-600 text-center mt-2">
                        Complete all contact details to proceed.
                    </p>
                )}
                {isContactComplete && !isDeliveryValid && (
                    <p className="text-xs text-red-600 text-center mt-2">
                        {deliveryType === 'delivery' && !selectedAddress
                            ? 'Select an eligible delivery address.'
                            : `Select a ${deliveryType === 'pickup' ? 'pickup' : 'delivery'} date and time slot.`}
                    </p>
                )}
            </div>
        </div>
    );
}
