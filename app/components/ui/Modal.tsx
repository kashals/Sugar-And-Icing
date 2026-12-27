'use client';

import React, { useEffect, useId, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { EASE_EDITORIAL } from './MotionPrimitives';

export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | '2xl';
export type ModalTone = 'neutral' | 'rose' | 'danger' | 'success';
export type ModalZIndex = 'base' | 'elevated' | 'top';

const SIZE_CLASSES: Record<ModalSize, string> = {
    sm: 'max-w-[420px]',
    md: 'max-w-[480px]',
    lg: 'max-w-2xl',
    xl: 'max-w-3xl',
    '2xl': 'max-w-5xl',
};

const Z_CLASSES: Record<ModalZIndex, string> = {
    base: 'z-[100]',
    elevated: 'z-[125]',
    top: 'z-[1200]',
};

const TONE_BAR_CLASSES: Record<ModalTone, string> = {
    neutral: '',
    rose: 'bg-rose',
    danger: 'bg-[#B42318]',
    success: 'bg-[#15633B]',
};

const openModalStack: string[] = [];
let savedBodyOverflow = '';

const emptySubscribe = () => () => {};

function useIsClient(): boolean {
    return useSyncExternalStore(
        emptySubscribe,
        () => true,
        () => false
    );
}

function registerModal(id: string) {
    if (openModalStack.length === 0) {
        savedBodyOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
    }
    if (!openModalStack.includes(id)) {
        openModalStack.push(id);
    }
}

function unregisterModal(id: string) {
    const idx = openModalStack.indexOf(id);
    if (idx !== -1) {
        openModalStack.splice(idx, 1);
    }
    if (openModalStack.length === 0) {
        document.body.style.overflow = savedBodyOverflow;
        savedBodyOverflow = '';
    }
}

function isTopModal(id: string): boolean {
    return openModalStack.length > 0 && openModalStack[openModalStack.length - 1] === id;
}

export interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    children: React.ReactNode;
    size?: ModalSize;
    tone?: ModalTone;
    zIndex?: ModalZIndex;
    preventClose?: boolean;
    ariaLabel?: string;
    ariaLabelledBy?: string;
    panelClassName?: string;
}

export function Modal({
    isOpen,
    onClose,
    children,
    size = 'md',
    tone = 'neutral',
    zIndex = 'base',
    preventClose = false,
    ariaLabel,
    ariaLabelledBy,
    panelClassName,
}: ModalProps) {
    const modalId = useId();
    const isClient = useIsClient();
    const prefersReduced = useReducedMotion();

    useEffect(() => {
        if (!isOpen) return;
        registerModal(modalId);
        return () => unregisterModal(modalId);
    }, [isOpen, modalId]);

    useEffect(() => {
        if (!isOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !preventClose && isTopModal(modalId)) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, modalId, onClose, preventClose]);

    if (!isClient) return null;

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={ariaLabelledBy ? undefined : ariaLabel}
                    aria-labelledby={ariaLabelledBy}
                    className={cn(
                        'fixed inset-0 flex items-center justify-center p-4 sm:p-6',
                        Z_CLASSES[zIndex]
                    )}
                >
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.16 }}
                        className="fixed inset-0 bg-espresso/45 backdrop-blur-[4px]"
                        onClick={() => {
                            if (!preventClose) onClose();
                        }}
                    />

                    <motion.div
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.985, y: 6 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.985, y: 4 }}
                        transition={{ duration: prefersReduced ? 0 : 0.2, ease: EASE_EDITORIAL }}
                        className={cn(
                            'relative z-10 w-full bg-surface rounded-[16px] border border-hairline shadow-[0_24px_64px_-20px_rgba(27,19,21,0.28),0_2px_8px_rgba(27,19,21,0.06)] ring-1 ring-inset ring-white/60 overflow-hidden overscroll-contain',
                            SIZE_CLASSES[size],
                            panelClassName
                        )}
                    >
                        {tone !== 'neutral' && (
                            <div
                                className={cn('h-[2px] w-full shrink-0', TONE_BAR_CLASSES[tone])}
                                aria-hidden="true"
                            />
                        )}
                        {children}
                    </motion.div>
                </div>
            )}
        </AnimatePresence>,
        document.body
    );
}

export interface ModalHeaderProps {
    title: string;
    titleId?: string;
    eyebrow?: string;
    description?: React.ReactNode;
    onClose?: () => void;
    closeLabel?: string;
    closeDisabled?: boolean;
    bordered?: boolean;
    className?: string;
}

export function ModalHeader({
    title,
    titleId,
    eyebrow,
    description,
    onClose,
    closeLabel = 'Close dialog',
    closeDisabled = false,
    bordered = false,
    className,
}: ModalHeaderProps) {
    return (
        <div
            className={cn(
                'px-6 pt-5 pb-4 flex items-start justify-between gap-4 shrink-0',
                bordered && 'border-b border-hairline',
                className
            )}
        >
            <div className="min-w-0">
                {eyebrow && (
                    <p className="text-[11px] font-medium text-ink-muted mb-1">
                        {eyebrow}
                    </p>
                )}
                <h2
                    id={titleId}
                    className="font-serif text-[22px] sm:text-2xl font-semibold tracking-[-0.015em] text-ink leading-snug"
                >
                    {title}
                </h2>
                {description && (
                    <p className="text-sm text-ink-secondary mt-1 leading-relaxed">
                        {description}
                    </p>
                )}
            </div>
            {onClose && (
                <button
                    type="button"
                    aria-label={closeLabel}
                    disabled={closeDisabled}
                    onClick={onClose}
                    className="w-8 h-8 -mr-1.5 -mt-0.5 rounded-[8px] flex items-center justify-center shrink-0 text-ink-muted hover:text-ink hover:bg-subtle transition-colors disabled:opacity-40"
                >
                    <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}

export interface ModalBodyProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
}

export function ModalBody({ className, children, ...props }: ModalBodyProps) {
    return (
        <div className={cn('px-6 py-5', className)} {...props}>
            {children}
        </div>
    );
}

export interface ModalFooterProps extends React.HTMLAttributes<HTMLDivElement> {
    children: React.ReactNode;
}

export function ModalFooter({ className, children, ...props }: ModalFooterProps) {
    return (
        <div
            className={cn(
                'bg-canvas/75 border-t border-hairline px-6 py-3.5 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 shrink-0',
                className
            )}
        >
            {children}
        </div>
    );
}
