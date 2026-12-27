import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import React from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

export interface FilterOption {
    label: string;
    value: string;
}

interface SharedFilterDropdownProps {
    options: FilterOption[];
    activeValue: string;
    onFilterChange: (value: string) => void;
    align?: 'start' | 'center' | 'end';
    triggerLabel?: string;
    triggerIcon?: React.ReactNode;
    iconOnly?: boolean;
}

export default function SharedFilterDropdown({
    options,
    activeValue,
    onFilterChange,
    align = 'end',
    triggerLabel,
    triggerIcon,
    iconOnly = false,
}: SharedFilterDropdownProps) {
    const activeOption = options.find((o) => o.value === activeValue);
    const displayLabel = triggerLabel || activeOption?.label || 'Filter';
    const showLabel = !iconOnly;

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                {showLabel ? (
                    <button
                        type="button"
                        className="inline-flex items-center justify-between gap-2.5 px-3.5 bg-surface border border-border-strong rounded-[10px] shadow-[0_1px_2px_rgba(35,26,27,0.04)] hover:border-ink/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus-visible:border-rose transition-colors font-medium text-sm text-ink h-10 whitespace-nowrap"
                    >
                        <span className="inline-flex items-center gap-2">
                            {triggerIcon}
                            <span>{displayLabel}</span>
                        </span>
                        <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                ) : (
                    <button
                        type="button"
                        aria-label={displayLabel}
                        className="inline-flex items-center justify-center p-2 bg-surface border border-border-strong rounded-[10px] shadow-[0_1px_2px_rgba(35,26,27,0.04)] hover:border-ink/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus-visible:border-rose transition-colors w-10 h-10"
                    >
                        <SlidersHorizontal className="w-4 h-4 text-ink-secondary" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                )}
            </DropdownMenuTrigger>
            <DropdownMenuContent align={align} className="w-52 bg-surface border border-hairline rounded-xl shadow-[0_8px_24px_-12px_rgba(35,26,27,0.16)] p-1 z-50">
                {options.map((option) => (
                    <DropdownMenuItem
                        key={option.value}
                        onClick={() => onFilterChange(option.value)}
                        className={`cursor-pointer rounded-lg px-3 py-2 text-sm transition-colors ${
                            activeValue === option.value
                                ? 'bg-blush text-rose font-medium'
                                : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                        }`}
                    >
                        {option.label}
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
