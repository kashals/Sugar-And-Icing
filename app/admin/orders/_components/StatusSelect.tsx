'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { updateOrderStatus } from '../_actions';
import { ChevronDown, Loader2 } from 'lucide-react';
import { ORDER_STATUS_TRANSITIONS, getOrderStatusLabel, getOrderStatusBadgeClass } from '@/lib/pricing';

interface StatusSelectProps {
    orderId: string;
    currentStatus: string;
}

export function StatusSelect({ orderId, currentStatus }: StatusSelectProps) {
    const router = useRouter();
    const [status, setStatus] = useState(currentStatus);
    const [error, setError] = useState<string | null>(null);
    const [isPending, startTransition] = useTransition();

    const normalized = status.toLowerCase();
    const allowedNext = ORDER_STATUS_TRANSITIONS[normalized] ?? [];
    const options = Array.from(new Set([normalized, ...allowedNext]));
    const isTerminal = allowedNext.length === 0;

    const handleChange = (nextStatus: string) => {
        if (nextStatus === status) return;
        const previous = status;
        setError(null);
        setStatus(nextStatus);

        startTransition(async () => {
            const result = await updateOrderStatus(orderId, nextStatus);
            if (result?.error) {
                setStatus(previous);
                setError(result.error);
            } else {
                router.refresh();
            }
        });
    };

    return (
        <div className="inline-flex flex-col items-end">
            <div className="relative inline-block">
                <select
                    value={normalized}
                    onChange={(e) => handleChange(e.target.value)}
                    disabled={isPending || isTerminal}
                    aria-label="Order status"
                    className={`appearance-none text-xs font-bold uppercase tracking-wider px-3 py-1.5 pr-8 rounded-full border cursor-pointer focus:outline-none focus:ring-2 focus:ring-sai-pink/30 transition-colors ${getOrderStatusBadgeClass(normalized)} ${isPending ? 'opacity-60' : ''} ${isTerminal ? 'cursor-not-allowed opacity-80' : ''}`}
                >
                    {options.map((opt) => (
                        <option key={opt} value={opt} className="bg-white text-sai-charcoal normal-case">
                            {getOrderStatusLabel(opt)}
                        </option>
                    ))}
                </select>
                <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2.5 text-current opacity-70">
                    {isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : !isTerminal ? (
                        <ChevronDown className="h-3 w-3" aria-hidden="true" />
                    ) : null}
                </span>
            </div>
            {error && <span className="text-[11px] text-red-600 mt-1 max-w-[220px] text-right">{error}</span>}
        </div>
    );
}
