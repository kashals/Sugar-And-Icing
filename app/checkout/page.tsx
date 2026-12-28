'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, AlertTriangle } from 'lucide-react';
import { Elements } from '@stripe/react-stripe-js';
import { loadStripe } from '@stripe/stripe-js';

import { useCheckout } from '@/hooks/useCheckout';
import { trackBeginCheckout } from '@/lib/analytics';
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
    const trackedBeginCheckoutRef = useRef(false);

    useEffect(() => {
        if (!checkout.loading && !checkout.user) {
            router.push('/login?redirect=/checkout');
        }
    }, [checkout.loading, checkout.user, router]);

    useEffect(() => {
        if (trackedBeginCheckoutRef.current) return;
        if (!checkout.clientSecret || checkout.cartItems.length === 0) return;
        trackedBeginCheckoutRef.current = true;
        trackBeginCheckout(
            checkout.cartItems.map((item) => ({
                item_id: item.productId,
                item_name: item.name,
                item_category: item.category,
                price: Number(item.price) || 0,
                quantity: item.quantity,
            })),
            checkout.cartTotal
        );
    }, [checkout.clientSecret, checkout.cartItems, checkout.cartTotal]);

    if (checkout.loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-canvas">
                <Loader2 className="w-7 h-7 animate-spin text-rose" aria-label="Loading checkout" />
            </div>
        );
    }

    if (checkout.error) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-canvas gap-4 p-5 text-center">
                <div className="w-12 h-12 bg-[#FDF1F0] rounded-xl flex items-center justify-center text-[#9A2C20]">
                    <AlertTriangle className="w-6 h-6" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-serif font-medium text-ink">Checkout unavailable</h1>
                <p className="text-sm text-ink-secondary max-w-md">{checkout.error}</p>
                <div className="flex gap-3 mt-2">
                    <Link
                        href="/other-treats"
                        className="inline-flex items-center min-h-[44px] px-4 py-2 text-rose hover:underline text-sm font-medium"
                    >
                        Return to menu
                    </Link>
                    <button
                        type="button"
                        onClick={() => {
                            setTurnstileToken(null);
                            checkout.resetError();
                        }}
                        className="min-h-[44px] px-5 py-2 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors"
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    if (checkout.cartItems.length === 0) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-canvas gap-4 p-5 text-center">
                <h1 className="text-3xl font-serif font-medium text-ink">Your cart is empty</h1>
                <p className="text-sm text-ink-secondary">Add treats to your cart before checking out.</p>
                <Link
                    href="/other-treats"
                    className="inline-flex items-center justify-center min-h-[44px] px-6 py-2 bg-rose text-surface rounded-[10px] text-sm font-medium hover:bg-rose-hover transition-colors"
                >
                    Browse menu
                </Link>
            </div>
        );
    }

    if (!turnstileToken) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-canvas gap-6 p-5">
                <div className="text-center space-y-2">
                    <h1 className="text-3xl font-serif font-medium text-ink">Security check</h1>
                    <p className="text-sm text-ink-secondary">Complete verification to continue to payment.</p>
                </div>
                <div className="w-full max-w-md space-y-4">
                    <TurnstileWidget
                        onVerify={(token) => setTurnstileToken(token)}
                        onExpire={() => setTurnstileToken(null)}
                    />
                </div>
                <Link href="/cart" className="text-rose hover:underline text-sm font-medium">
                    Return to cart
                </Link>
            </div>
        );
    }

    if (checkout.paymentLoading || !checkout.clientSecret || !stripePromise) {
        return (
            <div className="min-h-screen flex flex-col items-center justify-center bg-canvas gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-rose" aria-label="Preparing payment" />
                <p className="text-sm text-ink-secondary">Preparing secure payment…</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-canvas pb-28 lg:pb-16">
            <header className="bg-surface/95 backdrop-blur-md border-b border-hairline sticky top-0 z-30 lg:hidden">
                <div className="max-w-7xl mx-auto px-4 h-14 flex items-center gap-1.5">
                    <Link
                        href="/cart"
                        aria-label="Back to cart"
                        className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:text-rose hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                    >
                        <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                    </Link>
                    <span className="font-serif text-[19px] font-semibold leading-none text-ink">Checkout</span>
                </div>
            </header>

            <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-8 lg:py-12">
                <h1 className="hidden lg:block font-serif text-4xl font-medium text-ink mb-8 border-b border-hairline pb-5">
                    Checkout
                </h1>
                <div className="lg:grid lg:grid-cols-12 lg:gap-8">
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
        </div>
    );
}

export default function CheckoutPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-canvas">
                    <Loader2 className="w-7 h-7 animate-spin text-rose" aria-label="Loading checkout" />
                </div>
            }
        >
            <CheckoutContent />
        </Suspense>
    );
}
