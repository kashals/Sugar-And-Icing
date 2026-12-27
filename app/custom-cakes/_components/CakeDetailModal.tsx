'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect } from 'react';
import CakeDetailContent from './CakeDetailContent';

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
                        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                        onClick={onClose}
                    />

                    <motion.div
                        initial={{ opacity: 0, scale: 0.96, y: 16 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.96, y: 16 }}
                        className="relative bg-white w-full max-w-5xl rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] md:h-[600px]"
                    >
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close modal"
                            className="absolute top-4 right-4 z-10 min-w-[40px] min-h-[40px] flex items-center justify-center bg-white/90 rounded-full md:hidden text-neutral-800"
                        >
                            <X className="w-5 h-5" aria-hidden="true" />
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
