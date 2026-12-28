'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { buttonClass } from '@/app/components/ui/Button';

interface ErrorPageProps {
    error: Error & { digest?: string };
    reset: () => void;
}

export default function AppError({ error, reset }: ErrorPageProps) {
    useEffect(() => {
        console.error('Unhandled route error:', error.message, error.digest ?? '');
    }, [error]);

    return (
        <div className="min-h-[70vh] bg-canvas flex flex-col items-center justify-center px-5 py-16 text-center">
            <div className="max-w-md space-y-4">
                <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.02em]">
                    Something went wrong
                </h1>
                <p className="text-sm text-ink-secondary leading-relaxed">
                    We could not load this page right now. Try again, or return to the storefront.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                    <button
                        type="button"
                        onClick={reset}
                        className={buttonClass({ variant: 'primary', size: 'md' })}
                    >
                        Try again
                    </button>
                    <Link href="/" className={buttonClass({ variant: 'secondary', size: 'md' })}>
                        Return home
                    </Link>
                </div>
            </div>
        </div>
    );
}
