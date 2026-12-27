'use client';

import { useCart } from '@/hooks/useCart';
import CartSkeleton from './_components/CartSkeleton';
import EmptyCartView from './_components/EmptyCartView';
import CartList from './_components/CartList';
import CartSummary from './_components/CartSummary';

export default function CartPage() {
    const { items, totalItems, isLoading } = useCart();

    if (isLoading) {
        return <CartSkeleton />;
    }

    if (items.length === 0) {
        return <EmptyCartView />;
    }

    return (
        <div className="min-h-screen bg-canvas py-8 lg:py-12 px-5 sm:px-6 lg:px-8 pb-28 lg:pb-16">
            <div className="max-w-7xl mx-auto">
                <div className="mb-8 flex items-baseline justify-between gap-4 border-b border-hairline pb-5">
                    <h1 className="text-4xl font-serif font-medium text-ink">
                        Your cart
                    </h1>
                    <span className="text-sm text-ink-muted tabular-nums">
                        {totalItems()} {totalItems() === 1 ? 'item' : 'items'}
                    </span>
                </div>

                <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                    <div className="lg:col-span-8">
                        <CartList />
                    </div>

                    <div className="lg:col-span-4 mt-8 lg:mt-0">
                        <CartSummary />
                    </div>
                </div>
            </div>
        </div>
    );
}
