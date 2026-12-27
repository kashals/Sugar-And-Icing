import Link from 'next/link';
import { ShoppingBag } from 'lucide-react';

export default function EmptyCartView() {
    return (
        <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-5 py-16">
            <div className="text-center space-y-4 max-w-md bg-surface border border-hairline rounded-[20px] p-10">
                <div className="w-12 h-12 bg-subtle rounded-xl flex items-center justify-center mx-auto text-ink-muted">
                    <ShoppingBag className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-serif font-medium text-ink">Your cart is empty</h1>
                <p className="text-sm text-ink-secondary leading-relaxed">
                    Add brownies, cupcake boxes, or seasonal loaves to begin an order.
                </p>
                <div className="pt-2">
                    <Link
                        href="/other-treats"
                        className="inline-flex items-center justify-center min-h-[44px] px-6 bg-rose text-surface rounded-[10px] text-sm font-medium hover:bg-rose-hover transition-colors"
                    >
                        Browse daily treats
                    </Link>
                </div>
            </div>
        </div>
    );
}
