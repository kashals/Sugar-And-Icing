'use client';

import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

type BulkButtonTone = 'primary' | 'default' | 'danger';

const BULK_BUTTON_BASE =
    'inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-[10px] text-xs font-medium transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25';

const BULK_BUTTON_TONES: Record<BulkButtonTone, string> = {
    primary: 'bg-ink text-surface border border-ink hover:bg-ink/90',
    default: 'bg-canvas text-ink border border-hairline hover:bg-subtle hover:border-border-strong',
    danger: 'bg-surface text-[#9A2C20] border border-[#E8C5C0] hover:bg-[#FDF1F0]',
};

export const BULK_EXPORT_BUTTON_CLASS = cn(BULK_BUTTON_BASE, BULK_BUTTON_TONES.default);

interface AdminBulkActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
    tone?: BulkButtonTone;
    children: ReactNode;
}

export function AdminBulkActionButton({
    tone = 'default',
    className,
    type = 'button',
    children,
    ...rest
}: AdminBulkActionButtonProps) {
    return (
        <button
            type={type}
            className={cn(BULK_BUTTON_BASE, BULK_BUTTON_TONES[tone], className)}
            {...rest}
        >
            {children}
        </button>
    );
}

interface AdminBulkToggleButtonProps {
    checked: boolean;
    label: string;
    onToggle: () => void;
    disabled?: boolean;
    ariaLabel?: string;
}

export function AdminBulkToggleButton({
    checked,
    label,
    onToggle,
    disabled = false,
    ariaLabel,
}: AdminBulkToggleButtonProps) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={ariaLabel ?? label}
            disabled={disabled}
            onClick={onToggle}
            className={cn(BULK_BUTTON_BASE, BULK_BUTTON_TONES.default, 'gap-2')}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'relative inline-flex h-4 w-7 shrink-0 items-center rounded-full p-0.5 transition-colors',
                    checked ? 'bg-[#15633B]' : 'bg-border-strong'
                )}
            >
                <span
                    className={cn(
                        'block h-3 w-3 rounded-full bg-surface shadow-sm transition-transform',
                        checked ? 'translate-x-3' : 'translate-x-0'
                    )}
                />
            </span>
            <span>{label}</span>
        </button>
    );
}

interface AdminBulkActionBarProps {
    count: number;
    noun: string;
    onClear: () => void;
    children: ReactNode;
}

export function AdminBulkActionBar({
    count,
    noun,
    onClear,
    children,
}: AdminBulkActionBarProps) {
    return (
        <AnimatePresence>
            {count > 0 && (
                <motion.div
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                    role="region"
                    aria-label={`${count} ${noun} selected`}
                    className="fixed bottom-[calc(env(safe-area-inset-bottom)+16px)] inset-x-3.5 max-w-md mx-auto z-30 lg:bottom-6 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 lg:mx-0 lg:w-auto lg:min-w-[440px] lg:max-w-[90vw] print:hidden"
                >
                    <div className="bg-surface text-ink rounded-2xl border border-border-strong shadow-[var(--shadow-medium)] px-3.5 py-2.5 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:gap-3">
                        <div className="flex items-center justify-between gap-2.5 shrink-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-subtle border border-hairline text-ink text-xs font-semibold tabular-nums shrink-0">
                                    {count}
                                </span>
                                <span className="text-xs sm:text-sm font-medium text-ink truncate">
                                    {noun} selected
                                </span>
                            </div>

                            <button
                                type="button"
                                onClick={onClear}
                                aria-label="Clear selection"
                                title="Clear selection"
                                className="lg:hidden w-8 h-8 -mr-1 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                            >
                                <X className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            </button>
                        </div>

                        <div className="border-t border-hairline pt-2.5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-3 flex items-center justify-center flex-wrap gap-2 lg:flex-nowrap flex-1">
                            {children}
                        </div>

                        <button
                            type="button"
                            onClick={onClear}
                            aria-label="Clear selection"
                            title="Clear selection"
                            className="hidden lg:inline-flex w-8 h-8 items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                        >
                            <X className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        </button>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
