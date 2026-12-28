'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { buttonClass } from '@/app/components/ui/Button';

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
        <div className="max-w-xl mx-auto my-16 bg-surface rounded-2xl border border-hairline p-8 text-center">
            <div className="w-12 h-12 rounded-full bg-red-50 text-red-700 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle className="w-6 h-6" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <h1 className="text-2xl font-serif font-medium text-ink mb-2">
                Something went wrong
            </h1>
            <p className="text-sm text-ink-secondary mb-6">
                Unable to load this admin page. Try again or return to the overview.
            </p>
            <div className="flex items-center justify-center gap-3">
                <button
                    type="button"
                    onClick={reset}
                    className={buttonClass({ variant: 'dark', size: 'md' })}
                >
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    Retry
                </button>
                <Link
                    href="/admin"
                    className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                    Overview
                </Link>
            </div>
        </div>
    );
}
