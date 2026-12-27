'use client';

import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';
import { buttonClass } from './ui/Button';

interface FilterModalProps {
    isOpen: boolean;
    onClose: () => void;
    sortBy: 'newest' | 'price-low' | 'price-high' | 'name';
    onSortChange: (sort: 'newest' | 'price-low' | 'price-high' | 'name') => void;
}

const SORT_OPTIONS = [
    { value: 'newest' as const, label: 'Newest first' },
    { value: 'price-low' as const, label: 'Price: low to high' },
    { value: 'price-high' as const, label: 'Price: high to low' },
    { value: 'name' as const, label: 'Name: A to Z' },
];

export default function FilterModal({ isOpen, onClose, sortBy, onSortChange }: FilterModalProps) {
    const [draftSort, setDraftSort] = useState<'newest' | 'price-low' | 'price-high' | 'name' | null>(null);
    const prefersReduced = useReducedMotion();
    const tempSort = draftSort ?? sortBy;

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setDraftSort(null);
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, onClose]);

    const handleClose = () => {
        setDraftSort(null);
        onClose();
    };

    const handleApply = () => {
        onSortChange(tempSort);
        setDraftSort(null);
        onClose();
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div role="dialog" aria-modal="true" aria-label="Sort products" className="fixed inset-0 z-[1100] md:hidden">
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.18 }}
                        className="fixed inset-0 bg-espresso/45 backdrop-blur-[4px]"
                        onClick={handleClose}
                    />

                    <motion.div
                        initial={prefersReduced ? { opacity: 0 } : { y: '100%' }}
                        animate={{ y: 0, opacity: 1 }}
                        exit={prefersReduced ? { opacity: 0 } : { y: '100%' }}
                        transition={{ duration: prefersReduced ? 0 : 0.26, ease: EASE_EDITORIAL }}
                        className="fixed bottom-0 left-0 right-0 bg-surface border-t border-hairline rounded-t-[20px] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] overscroll-contain"
                    >
                        <div className="flex items-center justify-between mb-5">
                            <h3 className="text-2xl font-serif font-medium text-ink">Sort menu</h3>
                            <button
                                type="button"
                                onClick={handleClose}
                                aria-label="Close sort drawer"
                                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                            >
                                <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                            </button>
                        </div>

                        <div className="space-y-2 mb-6">
                            {SORT_OPTIONS.map((option) => {
                                const selected = tempSort === option.value;
                                return (
                                    <label
                                        key={option.value}
                                        className={`flex items-center gap-3 min-h-[48px] px-4 py-3 rounded-[10px] border cursor-pointer transition-colors ${
                                            selected
                                                ? 'border-rose bg-blush text-ink'
                                                : 'border-hairline bg-surface hover:bg-subtle text-ink-secondary'
                                        }`}
                                    >
                                        <input
                                            type="radio"
                                            name="sort"
                                            value={option.value}
                                            checked={selected}
                                            onChange={() => setDraftSort(option.value)}
                                            className="w-4 h-4 accent-rose"
                                        />
                                        <span className="text-sm font-medium">{option.label}</span>
                                    </label>
                                );
                            })}
                        </div>

                        <button
                            type="button"
                            onClick={handleApply}
                            className={buttonClass({ variant: 'primary', size: 'lg', fullWidth: true })}
                        >
                            Apply sort
                        </button>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
