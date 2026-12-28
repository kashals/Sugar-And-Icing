'use client';

import { useEffect } from 'react';
import './globals.css';

interface GlobalErrorProps {
    error: Error & { digest?: string };
    reset: () => void;
}

export default function GlobalError({ error, reset }: GlobalErrorProps) {
    useEffect(() => {
        console.error('Unhandled global error:', error.message, error.digest ?? '');
    }, [error]);

    return (
        <html lang="en">
            <body className="min-h-screen bg-[#F7F2EC] text-[#241C1B] flex flex-col items-center justify-center px-5 py-16 text-center font-sans">
                <main className="max-w-md space-y-4">
                    <h1 className="text-3xl font-semibold">Something went wrong</h1>
                    <p className="text-sm text-[#5C504F]">
                        An unexpected error occurred. Refresh the page or try again.
                    </p>
                    <button
                        type="button"
                        onClick={reset}
                        className="inline-flex items-center justify-center h-10 px-5 rounded-[10px] bg-[#9E194D] text-white text-sm font-medium"
                    >
                        Try again
                    </button>
                </main>
            </body>
        </html>
    );
}
