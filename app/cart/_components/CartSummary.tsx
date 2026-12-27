'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '@/hooks/useCart';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import Counter from '@/app/components/Counter';

export default function CartSummary() {
    const { subtotal } = useCart();
    const router = useRouter();
    const [isGuest, setIsGuest] = useState(true);
    const supabase = createClient();

    useEffect(() => {
        supabase.auth.getUser().then(({ data: { user } }) => {
            setIsGuest(!user);
        });
    }, [supabase]);

    const handleCheckout = async () => {
        if (isGuest) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
            const { count } = await supabase
                .from('cart_items')
                .select('*', { count: 'exact', head: true })
                .eq('user_id', user.id);

            if (count === 0) {
                window.location.reload();
                return;
            }
        }

        router.push('/checkout');
    };

    return (
        <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 p-6 sticky top-24">
            <h2 className="text-lg font-bold text-sai-charcoal mb-6">Order Summary</h2>

            <div className="space-y-4">
                <div className="flex justify-between text-neutral-600">
                    <span>Subtotal</span>
                    <span className="font-medium text-sai-charcoal">RM {subtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-neutral-600">
                    <span>Delivery</span>
                    <span className="text-neutral-500 text-sm">Free local zone (50470)</span>
                </div>

                <Separator />

                <div className="flex justify-between items-end">
                    <span className="text-base font-bold text-sai-charcoal">Estimated Total</span>
                    <div className="flex items-center gap-2">
                        <span className="text-2xl font-serif font-bold text-sai-pink-dark">RM</span>
                        <Counter
                            value={subtotal()}
                            fontSize={24}
                            padding={0}
                            gap={2}
                            textColor="var(--color-sai-pink-dark)"
                            fontWeight="bold"
                            gradientHeight={0}
                            gradientFrom="white"
                            gradientTo="transparent"
                        />
                    </div>
                </div>
            </div>

            {isGuest ? (
                <Link
                    href="/login?redirect=/checkout"
                    className="mt-8 w-full min-h-[48px] inline-flex items-center justify-center rounded-xl py-3 px-4 bg-sai-charcoal hover:bg-black text-white font-semibold transition-colors"
                >
                    Sign in to Checkout
                </Link>
            ) : (
                <Button
                    onClick={handleCheckout}
                    className="w-full min-h-[48px] mt-8 rounded-xl py-6 text-lg bg-sai-charcoal hover:bg-black text-white transition-colors"
                >
                    Proceed to Checkout
                    <ArrowRight className="w-5 h-5 ml-2" aria-hidden="true" />
                </Button>
            )}

            <p className="mt-4 text-xs text-center text-neutral-500">
                Secure card payment processed by Stripe.
            </p>
        </div>
    );
}
