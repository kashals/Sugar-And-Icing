'use client';

import { X, AlertCircle, CheckCircle, Trash2, Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';

interface AlertModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    message: string;
    type?: 'info' | 'error' | 'success' | 'confirm' | 'delete';
    onConfirm?: () => void | Promise<void | boolean>;
    confirmText?: string;
    cancelText?: string;
}

export default function AlertModal({
    isOpen,
    onClose,
    title,
    message,
    type = 'info',
    onConfirm,
    confirmText = 'OK',
    cancelText = 'Cancel',
}: AlertModalProps) {
    const [isVisible, setIsVisible] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (isOpen) {
            setIsVisible(true);
            document.body.style.overflow = 'hidden';
            const handleKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape' && !isSubmitting) {
                    onClose();
                }
            };
            window.addEventListener('keydown', handleKeyDown);
            return () => {
                window.removeEventListener('keydown', handleKeyDown);
                document.body.style.overflow = 'unset';
            };
        }
        const timer = setTimeout(() => setIsVisible(false), 250);
        document.body.style.overflow = 'unset';
        return () => clearTimeout(timer);
    }, [isOpen, isSubmitting, onClose]);

    if (!isVisible && !isOpen) return null;

    const handleConfirm = async () => {
        if (!onConfirm) {
            onClose();
            return;
        }
        try {
            setIsSubmitting(true);
            const result = await onConfirm();
            if (result !== false) {
                onClose();
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const renderIcon = () => {
        switch (type) {
            case 'error':
                return <AlertCircle className="w-12 h-12 text-red-600 bg-red-100 p-2 rounded-full" aria-hidden="true" />;
            case 'success':
                return <CheckCircle className="w-12 h-12 text-emerald-600 bg-emerald-100 p-2 rounded-full" aria-hidden="true" />;
            case 'delete':
                return <Trash2 className="w-12 h-12 text-red-600 bg-red-100 p-2 rounded-full" aria-hidden="true" />;
            case 'confirm':
                return <AlertCircle className="w-12 h-12 text-blue-600 bg-blue-100 p-2 rounded-full" aria-hidden="true" />;
            default:
                return <AlertCircle className="w-12 h-12 text-sai-pink-dark bg-sai-pink-light p-2 rounded-full" aria-hidden="true" />;
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="alert-modal-title"
            className={`fixed inset-0 z-[1200] flex items-center justify-center p-4 transition-opacity duration-200 ${isOpen ? 'opacity-100' : 'opacity-0'}`}
        >
            <div
                className="absolute inset-0 bg-black/40 backdrop-blur-sm"
                onClick={() => {
                    if (!isSubmitting) onClose();
                }}
            />

            <div className={`bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 relative z-10 transition-transform duration-200 ${isOpen ? 'scale-100 translate-y-0' : 'scale-95 translate-y-4'}`}>
                <button
                    type="button"
                    aria-label="Close dialog"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="absolute top-4 right-4 text-neutral-500 hover:text-neutral-800 transition-colors disabled:opacity-50"
                >
                    <X className="w-5 h-5" aria-hidden="true" />
                </button>

                <div className="flex flex-col items-center text-center">
                    <div className="mb-4">{renderIcon()}</div>

                    <h3 id="alert-modal-title" className="text-xl font-bold text-sai-charcoal mb-2">
                        {title}
                    </h3>

                    <p className="text-neutral-600 mb-6 text-sm leading-relaxed">{message}</p>

                    <div className="flex gap-3 w-full">
                        {(type === 'confirm' || type === 'delete') && (
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={onClose}
                                className="flex-1 min-h-[44px] px-4 py-2 border border-neutral-200 text-neutral-700 font-semibold rounded-xl hover:bg-neutral-50 transition-colors disabled:opacity-50"
                            >
                                {cancelText}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleConfirm}
                            className={`flex-1 min-h-[44px] px-4 py-2 text-white font-semibold rounded-xl shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-60 ${
                                type === 'delete' || type === 'error'
                                    ? 'bg-red-600 hover:bg-red-700'
                                    : 'bg-sai-charcoal hover:bg-black'
                            }`}
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {isSubmitting ? 'Processing...' : confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
