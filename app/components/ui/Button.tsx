import React from 'react';
import { cn } from '@/lib/utils';

export type ButtonVariant = 'primary' | 'dark' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const BASE_CLASSES =
    'inline-flex items-center justify-center gap-2 rounded-[10px] font-medium whitespace-nowrap transition-[background-color,color,border-color,box-shadow,transform] duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose disabled:opacity-50 disabled:cursor-not-allowed';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
    primary:
        'bg-rose text-surface border border-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(35,26,27,0.14)] hover:bg-rose-hover active:translate-y-[0.5px]',
    dark:
        'bg-ink text-canvas border border-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_2px_rgba(35,26,27,0.16)] hover:bg-rose active:translate-y-[0.5px]',
    secondary:
        'bg-surface text-ink border border-border-strong shadow-[0_1px_2px_rgba(35,26,27,0.05)] hover:bg-subtle hover:border-ink/30',
    soft:
        'bg-blush text-rose border border-blush-border hover:bg-blush-border/40',
    ghost:
        'bg-transparent text-ink-secondary border border-transparent hover:bg-subtle hover:text-ink',
    danger:
        'bg-[#FDF1F0] text-[#9A2C20] border border-[#F0CBC6] hover:bg-[#FCE4E2]',
    destructive:
        'bg-[#B42318] text-surface border border-transparent shadow-[inset_0_1px_0_rgba(255,255,255,0.16),0_1px_2px_rgba(35,26,27,0.18)] hover:bg-[#912018] active:translate-y-[0.5px]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
    sm: 'h-9 px-3.5 text-xs',
    md: 'h-10 px-4 text-sm',
    lg: 'h-12 px-5 text-sm',
    icon: 'h-10 w-10 p-0',
};

export interface ButtonStyleOptions {
    variant?: ButtonVariant;
    size?: ButtonSize;
    fullWidth?: boolean;
    className?: string;
}

export function buttonClass({
    variant = 'dark',
    size = 'md',
    fullWidth = false,
    className,
}: ButtonStyleOptions = {}): string {
    return cn(
        BASE_CLASSES,
        VARIANT_CLASSES[variant],
        SIZE_CLASSES[size],
        fullWidth && 'w-full',
        className
    );
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    variant?: ButtonVariant;
    size?: ButtonSize;
    fullWidth?: boolean;
}

export function Button({
    variant = 'dark',
    size = 'md',
    fullWidth = false,
    className,
    type = 'button',
    ...props
}: ButtonProps) {
    return (
        <button
            type={type}
            className={buttonClass({ variant, size, fullWidth, className })}
            {...props}
        />
    );
}
