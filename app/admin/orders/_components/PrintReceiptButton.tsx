'use client';

import { Printer } from 'lucide-react';
import { buttonClass } from '@/app/components/ui/Button';

export function PrintReceiptButton({ iconOnly = false }: { iconOnly?: boolean }) {
    if (iconOnly) {
        return (
            <button
                type="button"
                onClick={() => window.print()}
                aria-label="Print receipt"
                title="Print receipt"
                className="no-print inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-border-strong bg-surface text-ink-secondary hover:text-ink hover:border-ink/35 transition-colors shrink-0"
            >
                <Printer className="h-4 w-4" strokeWidth={1.7} aria-hidden="true" />
            </button>
        );
    }

    return (
        <button
            type="button"
            onClick={() => window.print()}
            className={buttonClass({ variant: 'secondary', size: 'md', className: 'no-print' })}
        >
            <Printer className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
            Print
        </button>
    );
}
