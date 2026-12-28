import { Check, ChevronDown, SlidersHorizontal } from 'lucide-react';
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
    activeValue?: string;
    onFilterChange?: (value: string) => void;
    multi?: boolean;
    selectedValues?: string[];
    onMultiChange?: (values: string[]) => void;
    allLabel?: string;
    align?: 'start' | 'center' | 'end';
    triggerLabel?: string;
    triggerIcon?: React.ReactNode;
    iconOnly?: boolean;
}

export default function SharedFilterDropdown({
    options,
    activeValue = '',
    onFilterChange,
    multi = false,
    selectedValues = [],
    onMultiChange,
    allLabel = 'All',
    align = 'end',
    triggerLabel,
    triggerIcon,
    iconOnly = false,
}: SharedFilterDropdownProps) {
    const activeOption = options.find((o) => o.value === activeValue);

    const displayLabel = (() => {
        if (multi) {
            if (selectedValues.length === 0) {
                return triggerLabel || allLabel;
            }
            if (selectedValues.length === 1) {
                const match = options.find((o) => o.value === selectedValues[0]);
                return match?.label ?? triggerLabel ?? allLabel;
            }
            const base = triggerLabel || allLabel;
            return `${base} (${selectedValues.length})`;
        }
        return triggerLabel || activeOption?.label || 'Filter';
    })();

    const isHighlightedTrigger = multi && selectedValues.length > 0;
    const showLabel = !iconOnly;

    const handleMultiToggle = (value: string) => {
        if (!onMultiChange) return;
        if (selectedValues.includes(value)) {
            onMultiChange(selectedValues.filter((v) => v !== value));
        } else {
            onMultiChange([...selectedValues, value]);
        }
    };

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
                {showLabel ? (
                    <button
                        type="button"
                        className={`inline-flex items-center justify-between gap-2.5 px-3.5 border rounded-[10px] shadow-[0_1px_2px_rgba(35,26,27,0.04)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus-visible:border-rose transition-colors font-medium text-sm h-10 whitespace-nowrap ${
                            isHighlightedTrigger
                                ? 'bg-blush/65 border-rose/35 text-rose'
                                : 'bg-surface border-border-strong text-ink hover:border-ink/30'
                        }`}
                    >
                        <span className="inline-flex items-center gap-2">
                            {triggerIcon}
                            <span>{displayLabel}</span>
                        </span>
                        <ChevronDown className="w-4 h-4 opacity-70 shrink-0" strokeWidth={1.6} aria-hidden="true" />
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
            <DropdownMenuContent
                align={align}
                className="w-56 max-h-72 overflow-y-auto bg-surface border border-hairline rounded-xl shadow-[0_8px_24px_-12px_rgba(35,26,27,0.16)] p-1 z-50"
            >
                {multi ? (
                    <>
                        <DropdownMenuItem
                            onSelect={(e) => {
                                e.preventDefault();
                                onMultiChange?.([]);
                            }}
                            className={`cursor-pointer rounded-lg px-3 py-2 text-sm flex items-center justify-between transition-colors ${
                                selectedValues.length === 0
                                    ? 'bg-blush text-rose font-medium'
                                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                            }`}
                        >
                            <span>{allLabel}</span>
                            {selectedValues.length === 0 && (
                                <Check className="w-3.5 h-3.5 text-rose shrink-0" strokeWidth={2} aria-hidden="true" />
                            )}
                        </DropdownMenuItem>
                        <div className="my-1 border-t border-hairline" />
                        {options.map((option) => {
                            const checked = selectedValues.includes(option.value);
                            return (
                                <DropdownMenuItem
                                    key={option.value}
                                    onSelect={(e) => {
                                        e.preventDefault();
                                        handleMultiToggle(option.value);
                                    }}
                                    className={`cursor-pointer rounded-lg px-3 py-2 text-sm flex items-center justify-between gap-2 transition-colors ${
                                        checked
                                            ? 'bg-blush/70 text-rose font-medium'
                                            : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                                    }`}
                                >
                                    <span className="truncate">{option.label}</span>
                                    <span
                                        className={`w-4 h-4 rounded-[5px] border inline-flex items-center justify-center shrink-0 transition-colors ${
                                            checked
                                                ? 'bg-rose border-rose text-surface'
                                                : 'border-border-strong bg-surface'
                                        }`}
                                        aria-hidden="true"
                                    >
                                        {checked && <Check className="w-3 h-3" strokeWidth={2.5} />}
                                    </span>
                                </DropdownMenuItem>
                            );
                        })}
                    </>
                ) : (
                    options.map((option) => (
                        <DropdownMenuItem
                            key={option.value}
                            onClick={() => onFilterChange?.(option.value)}
                            className={`cursor-pointer rounded-lg px-3 py-2 text-sm flex items-center justify-between gap-2 transition-colors ${
                                activeValue === option.value
                                    ? 'bg-blush text-rose font-medium'
                                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                            }`}
                        >
                            <span className="truncate">{option.label}</span>
                            {activeValue === option.value && (
                                <Check className="w-3.5 h-3.5 text-rose shrink-0" strokeWidth={2} aria-hidden="true" />
                            )}
                        </DropdownMenuItem>
                    ))
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
