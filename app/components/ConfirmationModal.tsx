'use client';

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';

interface ConfirmationModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    description: string;
    confirmLabel?: string;
    cancelLabel?: string;
    variant?: 'danger' | 'info';
}

export default function ConfirmationModal({
    isOpen,
    onClose,
    onConfirm,
    title,
    description,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    variant = 'danger',
}: ConfirmationModalProps) {
    const prefersReduced = useReducedMotion();

    useEffect(() => {
        if (!isOpen) return;
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = 'unset';
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, onClose]);

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={title}
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                >
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.18 }}
                        className="absolute inset-0 bg-espresso/50 backdrop-blur-[2px]"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 6 }}
                        transition={{ duration: prefersReduced ? 0 : 0.22, ease: EASE_EDITORIAL }}
                        className="relative bg-surface border border-hairline rounded-[20px] w-full max-w-sm shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] overflow-hidden overscroll-contain"
                    >
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close modal"
                            className="absolute top-4 right-4 w-9 h-9 rounded-[10px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                        >
                            <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                        </button>

                        <div className="p-6 text-left">
                            <div
                                className={`w-11 h-11 rounded-xl flex items-center justify-center mb-4 ${
                                    variant === 'danger' ? 'bg-[#FDF1F0] text-[#9A2C20]' : 'bg-[#EFF3FA] text-[#2B4B80]'
                                }`}
                            >
                                <AlertTriangle className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
                            </div>

                            <h3 className="text-2xl font-serif font-medium text-ink mb-2">
                                {title}
                            </h3>
                            <p className="text-ink-secondary text-sm mb-6 leading-relaxed">
                                {description}
                            </p>

                            <div className="flex gap-2.5">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="flex-1 min-h-[44px] py-2.5 rounded-[10px] border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors"
                                >
                                    {cancelLabel}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onConfirm();
                                        onClose();
                                    }}
                                    className={`flex-1 min-h-[44px] py-2.5 rounded-[10px] text-sm font-medium text-surface transition-colors ${
                                        variant === 'danger'
                                            ? 'bg-[#B42318] hover:bg-[#912018]'
                                            : 'bg-ink hover:bg-rose'
                                    }`}
                                >
                                    {confirmLabel}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
