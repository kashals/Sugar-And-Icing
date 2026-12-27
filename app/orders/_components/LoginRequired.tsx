import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/app/components/ui/Button';

export default function LoginRequired() {
    return (
        <div className="min-h-[75vh] bg-canvas flex items-center justify-center px-5 py-16">
            <div className="max-w-md w-full mx-auto text-center space-y-4 bg-surface border border-hairline rounded-2xl p-8 shadow-[var(--shadow-card)]">
                <div className="w-12 h-12 bg-blush border border-blush-border rounded-[10px] flex items-center justify-center mx-auto">
                    <ShoppingBag className="w-5 h-5 text-rose" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-serif font-semibold text-ink">Sign in to view orders</h1>
                <p className="text-sm text-ink-secondary">
                    Please sign in to access your order history and tracking status.
                </p>
                <div className="pt-2">
                    <Link
                        href="/login?next=/orders"
                        className={buttonClass({ variant: 'primary', size: 'lg' })}
                    >
                        Sign in
                    </Link>
                </div>
            </div>
        </div>
    );
}
