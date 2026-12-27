'use client';

import { Printer } from 'lucide-react';
import { buttonClass } from '@/app/components/ui/Button';

export function PrintReceiptButton() {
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
