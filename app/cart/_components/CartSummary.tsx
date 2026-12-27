'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useCart } from '@/hooks/useCart';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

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
        <div className="bg-surface rounded-2xl border border-hairline p-6 sticky top-24">
            <h2 className="font-serif text-2xl font-medium text-ink mb-6">Order summary</h2>

            <div className="space-y-4">
                <div className="flex justify-between text-sm text-ink-secondary">
                    <span>Subtotal</span>
                    <span className="font-medium text-ink tabular-nums">RM {subtotal().toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm text-ink-secondary">
                    <span>Delivery</span>
                    <span className="text-ink-muted">Free local zone (50470)</span>
                </div>

                <div className="border-t border-hairline pt-4 flex justify-between items-end">
                    <span className="text-sm font-medium text-ink">Estimated total</span>
                    <span className="text-xl font-semibold text-rose tabular-nums">
                        RM {subtotal().toFixed(2)}
                    </span>
                </div>
            </div>

            {isGuest ? (
                <Link
                    href="/login?redirect=/checkout"
                    className="mt-7 w-full min-h-[48px] inline-flex items-center justify-center rounded-[10px] py-3 px-4 bg-rose hover:bg-rose-hover text-surface text-sm font-medium transition-colors"
                >
                    Sign in to checkout
                </Link>
            ) : (
                <button
                    type="button"
                    onClick={() => void handleCheckout()}
                    className="w-full min-h-[48px] mt-7 rounded-[10px] py-3 px-4 text-sm font-medium bg-rose hover:bg-rose-hover text-surface transition-colors"
                >
                    Proceed to checkout
                </button>
            )}

            <p className="mt-4 text-xs text-center text-ink-muted">
                Secure card payment processed by Stripe.
            </p>
        </div>
    );
}
