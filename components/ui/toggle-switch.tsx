import * as React from 'react';
import { cn } from '@/lib/styles/classNames';

interface ToggleSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label?: string;
    disabled?: boolean;
    className?: string;
}

export default function ToggleSwitch({
    checked,
    onChange,
    label,
    disabled = false,
    className
}: ToggleSwitchProps) {
    return (
        <label className={cn("relative inline-flex items-center cursor-pointer", className)}>
            <input
                type="checkbox"
                className="sr-only peer"
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                disabled={disabled}
            />
            <div className="w-11 h-6 bg-subtle peer-focus:outline-none peer-focus-visible:ring-2 peer-focus-visible:ring-rose/30 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-border-strong after:border after:rounded-full after:h-5 after:w-5 after:transition-transform peer-checked:bg-rose disabled:opacity-50 disabled:cursor-not-allowed" />
            {label && <span className="ml-3 text-sm font-medium text-gray-700">{label}</span>}
        </label>
    );
}
