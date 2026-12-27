'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X, AlertTriangle } from 'lucide-react';
import { useEffect } from 'react';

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
                        transition={{ duration: 0.2 }}
                        className="absolute inset-0 bg-black/70 backdrop-blur-md"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: 10 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 10 }}
                        transition={{
                            type: 'spring',
                            damping: 25,
                            stiffness: 300,
                            duration: 0.3,
                        }}
                        className="relative bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden"
                    >
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close modal"
                            className="absolute top-4 right-4 text-neutral-500 hover:text-neutral-800 transition-colors p-1"
                        >
                            <X className="w-5 h-5" aria-hidden="true" />
                        </button>

                        <div className="p-6 text-center">
                            <div
                                className={`mx-auto w-12 h-12 rounded-full flex items-center justify-center mb-4 ${
                                    variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-blue-50 text-blue-600'
                                }`}
                            >
                                <AlertTriangle className="w-6 h-6" aria-hidden="true" />
                            </div>

                            <h3 className="text-xl font-serif font-bold text-sai-charcoal mb-2">
                                {title}
                            </h3>
                            <p className="text-neutral-600 text-sm mb-6 leading-relaxed">
                                {description}
                            </p>

                            <div className="flex gap-3">
                                <button
                                    type="button"
                                    onClick={onClose}
                                    className="flex-1 min-h-[44px] py-2.5 rounded-xl border border-neutral-200 font-medium text-neutral-700 hover:bg-neutral-50 transition-colors"
                                >
                                    {cancelLabel}
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onConfirm();
                                        onClose();
                                    }}
                                    className={`flex-1 min-h-[44px] py-2.5 rounded-xl font-medium text-white shadow-sm transition-colors ${
                                        variant === 'danger'
                                            ? 'bg-red-600 hover:bg-red-700'
                                            : 'bg-blue-600 hover:bg-blue-700'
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
