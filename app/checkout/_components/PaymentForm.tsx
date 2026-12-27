'use client';

import { useState } from 'react';
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js';
import { Loader2, AlertCircle, Lock } from 'lucide-react';
import NumberBadge from '@/components/ui/number-badge';
import { isValidEmail, isValidPhone, isValidName } from '@/lib/validators';
import type { Address } from '@/lib/services/authService';
import type { CheckoutContact } from '@/hooks/useCheckout';

interface PaymentFormProps {
    clientSecret: string;
    orderId: string;
    contact: CheckoutContact;
    cartTotal: number;
    setIsProcessing: (b: boolean) => void;
    deliveryType: 'pickup' | 'delivery';
    selectedAddress: string;
    deliveryDate: string;
    deliverySlot: string;
    addressSnapshot: Address | undefined;
}

export default function PaymentForm({
    clientSecret,
    orderId,
    contact,
    cartTotal,
    setIsProcessing,
    deliveryType,
    selectedAddress,
    deliveryDate,
    deliverySlot,
    addressSnapshot,
}: PaymentFormProps) {
    const stripe = useStripe();
    const elements = useElements();

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const isContactValid =
        isValidName(contact.first_name) &&
        isValidName(contact.last_name) &&
        isValidEmail(contact.email) &&
        isValidPhone(contact.phone);

    const isScheduleValid = Boolean(deliveryDate && deliverySlot);
    const isDeliveryValid = isScheduleValid && (deliveryType === 'pickup' || Boolean(selectedAddress && addressSnapshot));

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!stripe || !elements || !orderId) {
            setError('Payment session is not ready. Please refresh the page.');
            return;
        }

        if (!isContactValid || !isDeliveryValid) {
            setError('Complete your contact details, address (for delivery), and schedule before paying.');
            return;
        }

        setLoading(true);
        setIsProcessing(true);
        setError(null);

        try {
            const { error: submitError } = await elements.submit();
            if (submitError) {
                setError(submitError.message ?? 'Check your payment details.');
                return;
            }

            const snapshotPayload =
                deliveryType === 'delivery' && addressSnapshot
                    ? {
                          id: addressSnapshot.id,
                          label: addressSnapshot.label,
                          address_line1: addressSnapshot.address_line1,
                          address_line2: addressSnapshot.address_line2,
                          city: addressSnapshot.city,
                          state: addressSnapshot.state,
                          postcode: addressSnapshot.postcode,
                          first_name: contact.first_name.trim(),
                          last_name: contact.last_name.trim(),
                          phone: contact.phone.trim(),
                          email: contact.email.trim(),
                      }
                    : null;

            const updateRes = await fetch(`/api/account/orders/${orderId}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    deliveryType,
                    deliveryAddressSnapshot: snapshotPayload,
                    deliveryDate,
                    deliverySlot,
                    paymentMethod: 'card',
                }),
            });

            if (!updateRes.ok) {
                const errData = (await updateRes.json().catch(() => ({}))) as { error?: string };
                setError(errData.error ?? 'Failed to save order details.');
                return;
            }

            const { error: payError } = await stripe.confirmPayment({
                elements,
                clientSecret,
                confirmParams: {
                    return_url: `${window.location.origin}/success?orderId=${orderId}`,
                    payment_method_data: {
                        billing_details: {
                            name: `${contact.first_name} ${contact.last_name}`.trim(),
                            email: contact.email,
                            phone: contact.phone,
                        },
                    },
                },
            });

            if (payError) {
                setError(payError.message ?? 'Payment could not be completed.');
            }
        } catch {
            setError('Unable to process payment right now. Please try again.');
        } finally {
            setLoading(false);
            setIsProcessing(false);
        }
    };

    return (
        <form id="checkout-form" onSubmit={handleSubmit} className="space-y-6">
            <section className="bg-white p-6 rounded-2xl shadow-sm border border-neutral-100 space-y-4">
                <h2 className="text-lg font-bold text-sai-charcoal flex items-center gap-2">
                    <NumberBadge number={3} size="sm" /> Payment Details
                </h2>
                <div className="border border-neutral-200 rounded-xl p-4">
                    <PaymentElement />
                </div>
            </section>

            {error && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg flex gap-2 items-start" role="alert">
                    <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                </div>
            )}

            <div className="block lg:hidden">
                <button
                    type="submit"
                    disabled={!stripe || loading || !isContactValid || !isDeliveryValid}
                    className="w-full min-h-[48px] bg-sai-charcoal text-white py-4 rounded-xl font-bold hover:bg-black transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                    {loading ? (
                        <Loader2 className="animate-spin w-5 h-5" aria-hidden="true" />
                    ) : (
                        <>
                            <Lock className="w-4 h-4" aria-hidden="true" />
                            Pay RM {cartTotal.toFixed(2)}
                        </>
                    )}
                </button>
                {!isContactValid && (
                    <p className="text-xs text-red-600 text-center mt-2">
                        Complete all contact details to proceed.
                    </p>
                )}
                {isContactValid && !isDeliveryValid && (
                    <p className="text-xs text-red-600 text-center mt-2">
                        {deliveryType === 'delivery' && !selectedAddress
                            ? 'Select an eligible delivery address.'
                            : `Select a ${deliveryType === 'pickup' ? 'pickup' : 'delivery'} date and time slot.`}
                    </p>
                )}
            </div>
        </form>
    );
}
