'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface CustomSelectOption {
    value: string;
    label: string;
    sublabel?: string;
    disabled?: boolean;
}

export interface CustomSelectProps {
    id?: string;
    value: string;
    onChange: (value: string) => void;
    options: CustomSelectOption[];
    placeholder?: string;
    disabled?: boolean;
    ariaLabel?: string;
    className?: string;
    buttonClassName?: string;
    align?: 'left' | 'right';
    searchable?: boolean;
    searchPlaceholder?: string;
}

export function CustomSelect({
    id,
    value,
    onChange,
    options,
    placeholder = 'Select an option',
    disabled = false,
    ariaLabel,
    className,
    buttonClassName,
    align = 'left',
    searchable,
    searchPlaceholder = 'Filter options...',
}: CustomSelectProps) {
    const generatedId = useId();
    const listboxId = `${id ?? generatedId}-listbox`;
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const [open, setOpen] = useState(false);
    const [openUpward, setOpenUpward] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [highlightedIndex, setHighlightedIndex] = useState(-1);

    const enableSearch = searchable ?? options.length > 8;

    const selectedOption = useMemo(
        () => options.find((opt) => opt.value === value) ?? null,
        [options, value]
    );

    const filteredOptions = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return options;
        return options.filter(
            (opt) =>
                opt.label.toLowerCase().includes(q) ||
                (opt.sublabel?.toLowerCase().includes(q) ?? false)
        );
    }, [options, searchQuery]);

    useEffect(() => {
        if (!open) return;

        const handleOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleEscape);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleEscape);
        };
    }, [open]);

    useEffect(() => {
        if (open && enableSearch) {
            const frame = requestAnimationFrame(() => {
                searchInputRef.current?.focus();
            });
            return () => cancelAnimationFrame(frame);
        }
    }, [open, enableSearch]);

    const toggleOpen = () => {
        if (disabled) return;
        if (!open && containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const spaceBelow = window.innerHeight - rect.bottom;
            setOpenUpward(spaceBelow < 260 && rect.top > spaceBelow);
            setSearchQuery('');
            const currentIdx = options.findIndex((opt) => opt.value === value && !opt.disabled);
            setHighlightedIndex(currentIdx >= 0 ? currentIdx : 0);
        }
        setOpen((prev) => !prev);
    };

    const selectOption = (opt: CustomSelectOption) => {
        if (opt.disabled) return;
        onChange(opt.value);
        setOpen(false);
        setSearchQuery('');
    };

    const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
        if (disabled) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!open) {
                toggleOpen();
                return;
            }
            const delta = event.key === 'ArrowDown' ? 1 : -1;
            const enabledIndices = filteredOptions
                .map((opt, idx) => (!opt.disabled ? idx : -1))
                .filter((idx) => idx >= 0);
            if (enabledIndices.length === 0) return;
            const currentPos = enabledIndices.indexOf(highlightedIndex);
            const nextPos =
                currentPos === -1
                    ? 0
                    : (currentPos + delta + enabledIndices.length) % enabledIndices.length;
            setHighlightedIndex(enabledIndices[nextPos]);
        } else if (event.key === 'Enter' && open && highlightedIndex >= 0) {
            event.preventDefault();
            const target = filteredOptions[highlightedIndex];
            if (target && !target.disabled) {
                selectOption(target);
            }
        }
    };

    return (
        <div ref={containerRef} className={cn('relative w-full', className)}>
            <button
                id={id}
                type="button"
                disabled={disabled}
                onClick={toggleOpen}
                onKeyDown={handleTriggerKeyDown}
                role="combobox"
                aria-controls={listboxId}
                aria-expanded={open}
                aria-haspopup="listbox"
                aria-label={ariaLabel}
                className={cn(
                    'w-full h-11 px-3.5 rounded-[10px] border border-border-strong bg-surface text-sm text-ink flex items-center justify-between gap-2 text-left transition-colors hover:border-ink/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-55 disabled:cursor-not-allowed',
                    open && 'border-rose ring-2 ring-rose/15',
                    buttonClassName
                )}
            >
                <span className={cn('truncate', !selectedOption && 'text-ink-muted')}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <ChevronDown
                    className={cn(
                        'w-4 h-4 text-ink-muted shrink-0 transition-transform duration-200',
                        open && 'rotate-180 text-rose'
                    )}
                    strokeWidth={1.7}
                    aria-hidden="true"
                />
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div
                        id={listboxId}
                        role="listbox"
                        aria-label={ariaLabel ?? placeholder}
                        initial={{ opacity: 0, y: openUpward ? 6 : -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: openUpward ? 4 : -4, scale: 0.98 }}
                        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                            'absolute z-50 w-full min-w-[180px] rounded-xl bg-surface border border-hairline shadow-[var(--shadow-large)] overflow-hidden',
                            openUpward ? 'bottom-full mb-1.5' : 'top-full mt-1.5',
                            align === 'right' ? 'right-0' : 'left-0'
                        )}
                    >
                        {enableSearch && (
                            <div className="p-2 border-b border-hairline bg-canvas/50">
                                <div className="relative">
                                    <Search
                                        className="w-3.5 h-3.5 text-ink-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                        aria-hidden="true"
                                    />
                                    <input
                                        ref={searchInputRef}
                                        type="text"
                                        value={searchQuery}
                                        onChange={(e) => {
                                            setSearchQuery(e.target.value);
                                            setHighlightedIndex(0);
                                        }}
                                        placeholder={searchPlaceholder}
                                        className="w-full h-8 pl-8 pr-7 rounded-lg border border-border-strong bg-surface text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-rose"
                                    />
                                    {searchQuery && (
                                        <button
                                            type="button"
                                            onClick={() => setSearchQuery('')}
                                            aria-label="Clear filter"
                                            className="absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink"
                                        >
                                            <X className="w-3 h-3" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            </div>
                        )}

                        <div className="max-h-60 overflow-y-auto py-1">
                            {filteredOptions.length === 0 ? (
                                <div className="px-3.5 py-4 text-center text-xs text-ink-muted">
                                    {searchQuery.trim()
                                        ? `No results for "${searchQuery.trim()}".`
                                        : 'No options available.'}
                                </div>
                            ) : (
                                filteredOptions.map((opt, idx) => {
                                    const isSelected = opt.value === value;
                                    const isHighlighted = idx === highlightedIndex;
                                    return (
                                        <button
                                            key={opt.value}
                                            type="button"
                                            role="option"
                                            disabled={opt.disabled}
                                            aria-selected={isSelected}
                                            onMouseEnter={() => setHighlightedIndex(idx)}
                                            onClick={() => selectOption(opt)}
                                            className={cn(
                                                'w-full px-3.5 py-2 text-left text-sm flex items-center justify-between gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed',
                                                isSelected
                                                    ? 'bg-blush/55 text-ink font-medium'
                                                    : isHighlighted
                                                      ? 'bg-subtle text-ink'
                                                      : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                                            )}
                                        >
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate">{opt.label}</span>
                                                {opt.sublabel && (
                                                    <span className="block text-[11px] text-ink-muted truncate mt-0.5">
                                                        {opt.sublabel}
                                                    </span>
                                                )}
                                            </span>
                                            {isSelected && (
                                                <Check
                                                    className="w-4 h-4 text-rose shrink-0"
                                                    strokeWidth={2}
                                                    aria-hidden="true"
                                                />
                                            )}
                                        </button>
                                    );
                                })
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
