'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function AdminError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error('Admin error boundary:', error.message);
    }, [error]);

    return (
        <div className="max-w-xl mx-auto my-16 bg-white rounded-2xl border border-neutral-200 p-8 text-center shadow-sm">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-serif font-bold text-sai-charcoal mb-2">
                Something went wrong
            </h1>
            <p className="text-sm text-neutral-600 mb-6">
                Unable to load this admin page. Try again or return to the dashboard.
            </p>
            <div className="flex items-center justify-center gap-3">
                <button
                    type="button"
                    onClick={reset}
                    className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 bg-sai-charcoal text-white rounded-xl text-sm font-semibold hover:bg-black transition-colors"
                >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Retry
                </button>
                <Link
                    href="/admin"
                    className="inline-flex items-center min-h-[44px] px-5 py-2.5 border border-neutral-200 text-neutral-700 rounded-xl text-sm font-semibold hover:bg-neutral-50 transition-colors"
                >
                    Dashboard
                </Link>
            </div>
        </div>
    );
}
