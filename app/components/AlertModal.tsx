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
        const timer = setTimeout(() => setIsVisible(false), 200);
        document.body.style.overflow = 'unset';
        return () => {
            clearTimeout(timer);
        };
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
                return <AlertCircle className="w-11 h-11 text-[#9A2C20] bg-[#FDF1F0] p-2.5 rounded-xl" strokeWidth={1.6} aria-hidden="true" />;
            case 'success':
                return <CheckCircle className="w-11 h-11 text-[#15633B] bg-[#EDF7F1] p-2.5 rounded-xl" strokeWidth={1.6} aria-hidden="true" />;
            case 'delete':
                return <Trash2 className="w-11 h-11 text-[#9A2C20] bg-[#FDF1F0] p-2.5 rounded-xl" strokeWidth={1.6} aria-hidden="true" />;
            case 'confirm':
                return <AlertCircle className="w-11 h-11 text-[#2B4B80] bg-[#EFF3FA] p-2.5 rounded-xl" strokeWidth={1.6} aria-hidden="true" />;
            default:
                return <AlertCircle className="w-11 h-11 text-rose bg-blush p-2.5 rounded-xl" strokeWidth={1.6} aria-hidden="true" />;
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
                className="absolute inset-0 bg-espresso/50 backdrop-blur-[2px]"
                onClick={() => {
                    if (!isSubmitting) onClose();
                }}
            />

            <div
                className={`bg-surface rounded-[20px] border border-hairline shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] w-full max-w-sm p-6 relative z-10 overscroll-contain transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isOpen ? 'scale-100 translate-y-0 opacity-100' : 'scale-[0.98] translate-y-2 opacity-0'
                }`}
            >
                <button
                    type="button"
                    aria-label="Close dialog"
                    disabled={isSubmitting}
                    onClick={onClose}
                    className="absolute top-4 right-4 w-9 h-9 rounded-[10px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors disabled:opacity-50"
                >
                    <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                </button>

                <div className="flex flex-col items-start text-left">
                    <div className="mb-4">{renderIcon()}</div>

                    <h3 id="alert-modal-title" className="text-2xl font-serif font-medium text-ink mb-2">
                        {title}
                    </h3>

                    <p className="text-ink-secondary mb-6 text-sm leading-relaxed">{message}</p>

                    <div className="flex gap-2.5 w-full">
                        {(type === 'confirm' || type === 'delete') && (
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={onClose}
                                className="flex-1 min-h-[44px] px-4 py-2 border border-border-strong bg-surface text-ink text-sm font-medium rounded-[10px] hover:bg-subtle transition-colors disabled:opacity-50"
                            >
                                {cancelText}
                            </button>
                        )}

                        <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={handleConfirm}
                            className={`flex-1 min-h-[44px] px-4 py-2 text-surface text-sm font-medium rounded-[10px] transition-colors flex items-center justify-center gap-2 disabled:opacity-60 ${
                                type === 'delete' || type === 'error'
                                    ? 'bg-[#B42318] hover:bg-[#912018]'
                                    : 'bg-ink hover:bg-rose'
                            }`}
                        >
                            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {isSubmitting ? 'Processing…' : confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
