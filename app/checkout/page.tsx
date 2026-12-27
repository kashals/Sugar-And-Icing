'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft, Loader2, AlertTriangle } from 'lucide-react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';

import { useCheckout } from '@/hooks/useCheckout';
import ContactInfo from './_components/ContactInfo';
import DeliveryOptions from './_components/DeliveryOptions';
import PaymentForm from './_components/PaymentForm';
import OrderSummary from './_components/OrderSummary';
import TurnstileWidget from '@/app/components/TurnstileWidget';

const stripePublishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

function CheckoutContent() {
    const router = useRouter();
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
    const checkout = useCheckout(turnstileToken);

    useEffect(() => {
        if (!checkout.loading && !checkout.user) {
            router.push('/login?redirect=/checkout');
        }
    }, [checkout.loading, checkout.user, router]);

    if (checkout.loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-sai-white">
                <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Loading checkout" />
            </div>
        );
    }

    if (checkout.error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-sai-white gap-4 p-4 text-center">
                <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center text-red-600 mb-2">
                    <AlertTriangle className="w-8 h-8" aria-hidden="true" />
                </div>
                <h1 className="text-xl font-bold text-sai-charcoal">Checkout Unavailable</h1>
                <p className="text-neutral-600 max-w-md">{checkout.error}</p>
                <div className="flex gap-3 mt-4">
                    <Link
                        href="/other-treats"
                        className="inline-flex items-center min-h-[44px] px-4 py-2 text-sai-pink-dark hover:underline font-medium"
                    >
                        Return to Menu
                    </Link>
                    <button
                        type="button"
                        onClick={() => window.location.reload()}
                        className="min-h-[44px] px-4 py-2 bg-sai-charcoal text-white rounded-lg hover:bg-black transition-colors"
                    >
                        Try Again
                    </button>
                </div>
            </div>
        );
    }

    if (checkout.cartItems.length === 0) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-sai-white gap-4 p-4 text-center">
                <h1 className="text-2xl font-serif font-bold text-sai-charcoal">Your cart is empty</h1>
                <p className="text-neutral-600">Add treats to your cart before checking out.</p>
                <Link
                    href="/other-treats"
                    className="inline-flex items-center justify-center min-h-[44px] px-6 py-2 bg-sai-charcoal text-white rounded-xl font-medium hover:bg-black transition-colors"
                >
                    Browse Menu
                </Link>
            </div>
        );
    }

    if (!turnstileToken) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-sai-white gap-6 p-4">
                <div className="text-center">
                    <h1 className="text-2xl font-serif font-bold text-sai-charcoal mb-2">Security Check</h1>
                    <p className="text-neutral-600">Complete verification to continue to payment.</p>
                </div>
                <div className="p-6 bg-white rounded-xl shadow-sm border border-neutral-200">
                    <TurnstileWidget onVerify={(token) => setTurnstileToken(token)} />
                </div>
                <Link href="/cart" className="text-sai-pink-dark hover:underline text-sm font-medium">
                    Return to Cart
                </Link>
            </div>
        );
    }

    if (checkout.paymentLoading || !checkout.clientSecret || !stripePromise) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-sai-white gap-3">
                <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Preparing payment" />
                <p className="text-sm text-neutral-600">Preparing secure payment...</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-sai-white pb-24 lg:pb-12">
            <header className="bg-white border-b border-neutral-200 sticky top-0 z-30 lg:hidden">
                <div className="max-w-7xl mx-auto px-4 h-16 flex items-center">
                    <Link href="/cart" className="flex items-center text-neutral-600 hover:text-sai-charcoal transition-colors">
                        <ChevronLeft className="w-5 h-5 mr-1" aria-hidden="true" /> Back
                    </Link>
                    <h1 className="ml-auto font-serif text-xl font-bold text-sai-charcoal">Checkout</h1>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-4 py-8 lg:mt-16 lg:grid lg:grid-cols-12 lg:gap-8">
                <div className="lg:col-span-8 space-y-6">
                    <ContactInfo
                        contact={checkout.contact}
                        setContact={checkout.setContact}
                        loading={checkout.loading}
                        user={checkout.user}
                    />

                    <DeliveryOptions
                        deliveryType={checkout.deliveryType}
                        setDeliveryType={checkout.setDeliveryType}
                        addresses={checkout.addresses}
                        allowedPostcodes={checkout.allowedPostcodes}
                        customSlots={checkout.deliverySlots}
                        selectedAddress={checkout.selectedAddress}
                        setSelectedAddress={checkout.setSelectedAddress}
                        userId={checkout.user?.id ?? ''}
                        onRefresh={checkout.refreshAddresses}
                        deliveryDate={checkout.deliveryDate}
                        setDeliveryDate={checkout.setDeliveryDate}
                        deliverySlot={checkout.deliverySlot}
                        setDeliverySlot={checkout.setDeliverySlot}
                    />

                    <Elements stripe={stripePromise} options={{ clientSecret: checkout.clientSecret }}>
                        <PaymentForm
                            clientSecret={checkout.clientSecret}
                            orderId={checkout.orderId ?? ''}
                            contact={checkout.contact}
                            cartTotal={checkout.cartTotal}
                            setIsProcessing={checkout.setIsProcessing}
                            deliveryType={checkout.deliveryType}
                            selectedAddress={checkout.selectedAddress}
                            deliveryDate={checkout.deliveryDate}
                            deliverySlot={checkout.deliverySlot}
                            addressSnapshot={checkout.addresses.find((a) => a.id === checkout.selectedAddress)}
                        />
                    </Elements>
                </div>

                <div className="lg:col-span-4 mt-8 lg:mt-0">
                    <OrderSummary
                        cartItems={checkout.cartItems}
                        cartTotal={checkout.cartTotal}
                        isProcessing={checkout.isProcessing}
                        contact={checkout.contact}
                        deliveryType={checkout.deliveryType}
                        selectedAddress={checkout.selectedAddress}
                        deliveryDate={checkout.deliveryDate}
                        deliverySlot={checkout.deliverySlot}
                    />
                </div>
            </div>
        </div>
    );
}

export default function CheckoutPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-sai-white">
                    <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Loading checkout" />
                </div>
            }
        >
            <CheckoutContent />
        </Suspense>
    );
}
