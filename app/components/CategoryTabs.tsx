'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';

interface CategoryTabsProps {
    categories: string[];
    activeCategory: string;
    onCategoryChange: (category: string) => void;
}

export default function CategoryTabs({
    categories,
    activeCategory,
    onCategoryChange,
}: CategoryTabsProps) {
    const prefersReduced = useReducedMotion();

    return (
        <div
            role="tablist"
            aria-label="Categories"
            className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide"
        >
            {categories.map((category) => {
                const isActive = activeCategory === category;
                return (
                    <button
                        key={category}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onCategoryChange(category)}
                        className={`relative min-h-[40px] px-4 py-2 rounded-[10px] whitespace-nowrap font-medium text-sm transition-colors ${
                            isActive
                                ? 'text-canvas'
                                : 'text-ink-secondary hover:text-ink border border-hairline bg-surface'
                        }`}
                    >
                        {isActive && (
                            <motion.span
                                layoutId="category-tab-pill"
                                transition={
                                    prefersReduced
                                        ? { duration: 0 }
                                        : { duration: 0.24, ease: EASE_EDITORIAL }
                                }
                                className="absolute inset-0 rounded-[10px] bg-ink"
                                aria-hidden="true"
                            />
                        )}
                        <span className="relative z-10">{category}</span>
                    </button>
                );
            })}
        </div>
    );
}
