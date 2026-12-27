import React from 'react';
import { Check } from 'lucide-react';

interface SharedTableCheckboxProps {
    checked: boolean;
    onClick: (e: React.MouseEvent<HTMLElement>) => void;
    className?: string;
    label?: string;
}

export default function SharedTableCheckbox({
    checked,
    onClick,
    className = '',
    label = 'Select row',
}: SharedTableCheckboxProps) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={label}
            onClick={(e) => {
                e.stopPropagation();
                onClick(e);
            }}
            className={`w-4.5 h-4.5 rounded-[5px] border flex items-center justify-center mx-auto transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose ${
                checked
                    ? 'bg-rose border-rose text-surface'
                    : 'border-border-strong bg-surface hover:border-rose'
            } ${className}`}
        >
            {checked && <Check className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />}
        </button>
    );
}
