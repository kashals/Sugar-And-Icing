import * as React from 'react';
import { cn } from '@/lib/utils';

interface ToggleSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label?: string;
    ariaLabel?: string;
    disabled?: boolean;
    className?: string;
}

export default function ToggleSwitch({
    checked,
    onChange,
    label,
    ariaLabel,
    disabled = false,
    className
}: ToggleSwitchProps) {
    return (
        <label className={cn("relative inline-flex items-center cursor-pointer", disabled && "cursor-not-allowed opacity-60", className)}>
            <input
                type="checkbox"
                className="sr-only peer"
                checked={checked}
                aria-label={ariaLabel}
                onChange={(e) => onChange(e.target.checked)}
                disabled={disabled}
            />
            <div className="w-11 h-6 bg-subtle border border-hairline peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-rose/30 rounded-full peer peer-checked:after:translate-x-5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border-strong after:border after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:bg-rose peer-checked:border-rose" />
            {label && <span className="ml-3 text-sm font-medium text-ink-secondary">{label}</span>}
        </label>
    );
}
