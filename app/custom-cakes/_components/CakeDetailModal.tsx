'use client';

import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import CakeDetailContent from './CakeDetailContent';
import { EASE_EDITORIAL } from '@/app/components/ui/MotionPrimitives';

interface CakeDetailModalProps {
    isOpen: boolean;
    onClose: () => void;
    cakeName: string;
    imageUrl?: string;
    description?: string;
}

export default function CakeDetailModal({
    isOpen,
    onClose,
    cakeName,
    imageUrl,
    description,
}: CakeDetailModalProps) {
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
                    aria-label={cakeName || 'Cake details'}
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
                >
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.18 }}
                        className="absolute inset-0 bg-espresso/55 backdrop-blur-[2px]"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.97, y: 12 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.98, y: 8 }}
                        transition={{ duration: prefersReduced ? 0 : 0.24, ease: EASE_EDITORIAL }}
                        className="relative bg-surface border border-hairline w-full max-w-5xl rounded-[20px] shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] overflow-hidden max-h-[90vh] md:h-[620px] overscroll-contain"
                    >
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close modal"
                            className="absolute top-4 right-4 z-10 min-w-[40px] min-h-[40px] flex items-center justify-center bg-surface/95 border border-hairline rounded-[10px] md:hidden text-ink"
                        >
                            <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                        </button>

                        <CakeDetailContent
                            cakeName={cakeName}
                            imageUrl={imageUrl}
                            description={description}
                            onClose={onClose}
                        />
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
