'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

export type MobileFilterGroup =
    | {
          id: string;
          label: string;
          multi?: false;
          value: string;
          options: Array<{ label: string; value: string }>;
          onChange: (value: string) => void;
      }
    | {
          id: string;
          label: string;
          multi: true;
          values: string[];
          allLabel?: string;
          options: Array<{ label: string; value: string }>;
          onMultiChange: (values: string[]) => void;
      };

interface AdminMobileFilterMenuProps {
    groups: MobileFilterGroup[];
    activeCount: number;
    onReset?: () => void;
    ariaLabel?: string;
}

export function AdminMobileFilterMenu({
    groups,
    activeCount,
    onReset,
    ariaLabel = 'Filter options',
}: AdminMobileFilterMenuProps) {
    const [open, setOpen] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        const handleOutside = (e: MouseEvent | TouchEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('touchstart', handleOutside);
        window.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('touchstart', handleOutside);
            window.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    return (
        <div ref={containerRef} className="relative shrink-0">
            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                aria-expanded={open}
                aria-haspopup="menu"
                aria-label={activeCount > 0 ? `${ariaLabel} (${activeCount} active)` : ariaLabel}
                className={cn(
                    'relative inline-flex items-center justify-center w-10 h-10 rounded-[10px] border shadow-[0_1px_2px_rgba(35,26,27,0.04)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25',
                    open || activeCount > 0
                        ? 'bg-blush/70 border-rose/40 text-rose'
                        : 'bg-surface border-border-strong text-ink-secondary hover:text-ink hover:border-ink/30'
                )}
            >
                <SlidersHorizontal className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                {activeCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-rose text-surface text-[10px] font-semibold inline-flex items-center justify-center tabular-nums ring-2 ring-surface">
                        {activeCount}
                    </span>
                )}
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        role="menu"
                        initial={{ opacity: 0, y: 6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.97 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-2rem))] max-h-[70vh] overflow-y-auto overscroll-contain bg-surface border border-hairline rounded-2xl shadow-[0_14px_34px_-10px_rgba(35,26,27,0.2)] p-3.5 z-50 space-y-3.5"
                    >
                        <div className="flex items-center justify-between pb-2 border-b border-hairline">
                            <span className="text-xs font-semibold text-ink">Filters</span>
                            {activeCount > 0 && onReset && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        onReset();
                                        setOpen(false);
                                    }}
                                    className="inline-flex items-center gap-1 text-xs font-medium text-rose hover:underline"
                                >
                                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                    Reset
                                </button>
                            )}
                        </div>

                        {groups.map((group) => (
                            <div key={group.id} className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <span className="block text-[11px] font-medium text-ink-muted">
                                        {group.label}
                                    </span>
                                    {group.multi && (
                                        <span className="text-[10px] text-ink-muted">Select multiple</span>
                                    )}
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {group.multi ? (
                                        <>
                                            <button
                                                type="button"
                                                role="menuitemcheckbox"
                                                aria-checked={group.values.length === 0}
                                                onClick={() => group.onMultiChange([])}
                                                className={cn(
                                                    'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                                                    group.values.length === 0
                                                        ? 'bg-blush text-rose border-rose/30'
                                                        : 'bg-canvas/60 text-ink-secondary border-hairline hover:text-ink hover:border-border-strong'
                                                )}
                                            >
                                                {group.values.length === 0 && (
                                                    <Check className="w-3 h-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                                                )}
                                                <span>{group.allLabel ?? 'All'}</span>
                                            </button>
                                            {group.options.map((opt) => {
                                                const isSelected = group.values.includes(opt.value);
                                                return (
                                                    <button
                                                        key={opt.value}
                                                        type="button"
                                                        role="menuitemcheckbox"
                                                        aria-checked={isSelected}
                                                        onClick={() => {
                                                            if (isSelected) {
                                                                group.onMultiChange(
                                                                    group.values.filter((v) => v !== opt.value)
                                                                );
                                                            } else {
                                                                group.onMultiChange([...group.values, opt.value]);
                                                            }
                                                        }}
                                                        className={cn(
                                                            'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                                                            isSelected
                                                                ? 'bg-blush text-rose border-rose/30'
                                                                : 'bg-canvas/60 text-ink-secondary border-hairline hover:text-ink hover:border-border-strong'
                                                        )}
                                                    >
                                                        {isSelected && (
                                                            <Check className="w-3 h-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                                                        )}
                                                        <span>{opt.label}</span>
                                                    </button>
                                                );
                                            })}
                                        </>
                                    ) : (
                                        group.options.map((opt) => {
                                            const isSelected = group.value === opt.value;
                                            return (
                                                <button
                                                    key={opt.value}
                                                    type="button"
                                                    role="menuitemradio"
                                                    aria-checked={isSelected}
                                                    onClick={() => group.onChange(opt.value)}
                                                    className={cn(
                                                        'inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors',
                                                        isSelected
                                                            ? 'bg-blush text-rose border-rose/30'
                                                            : 'bg-canvas/60 text-ink-secondary border-hairline hover:text-ink hover:border-border-strong'
                                                    )}
                                                >
                                                    {isSelected && (
                                                        <Check className="w-3 h-3 shrink-0" strokeWidth={2.2} aria-hidden="true" />
                                                    )}
                                                    <span>{opt.label}</span>
                                                </button>
                                            );
                                        })
                                    )}
                                </div>
                            </div>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
