'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { trackPurchase } from '@/lib/analytics';
import { uuidSchema } from '@/lib/validations';
import MobileTopBar from '@/app/components/MobileTopBar';
import SuccessCard from './_components/SuccessCard';

function SuccessContent() {
    const searchParams = useSearchParams();
    const rawOrderId = searchParams.get('orderId');
    const orderId = rawOrderId && uuidSchema.safeParse(rawOrderId).success ? rawOrderId : null;
    const paymentStatus = searchParams.get('redirect_status');
    const paymentIntentId = searchParams.get('payment_intent');
    const { clearCart } = useCart();
    const [verified, setVerified] = useState(false);

    useEffect(() => {
        if (paymentIntentId && paymentStatus !== 'failed') {
            fetch('/api/payment/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    orderId: orderId ?? undefined,
                    paymentIntentId,
                }),
            })
                .then((res) => res.json())
                .then((data: { success?: boolean; totalAmount?: number }) => {
                    if (data.success) {
                        setVerified(true);
                        void clearCart();
                        if (orderId) {
                            trackPurchase(orderId, data.totalAmount);
                        }
                    }
                })
                .catch((err) => console.error('Verification request failed:', err));
        }
    }, [clearCart, orderId, paymentIntentId, paymentStatus]);

    return (
        <div className="min-h-screen bg-sai-white flex flex-col">
            <MobileTopBar title="Order confirmation" backHref="/orders" backLabel="orders" />
            <div className="flex-1 flex flex-col items-center justify-start md:justify-center px-4 pt-8 pb-32 md:p-4 lg:pt-20">
                <SuccessCard orderId={orderId} paymentStatus={paymentStatus} verified={verified} />
            </div>
        </div>
    );
}

export default function SuccessPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen bg-sai-white flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Loading order confirmation" />
                </div>
            }
        >
            <SuccessContent />
        </Suspense>
    );
}
