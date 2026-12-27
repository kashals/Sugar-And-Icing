'use client';

import { X } from 'lucide-react';
import CakeDetailContent from './CakeDetailContent';
import { Modal } from '@/app/components/ui/Modal';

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
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="2xl"
            zIndex="base"
            ariaLabel={cakeName || 'Cake details'}
            panelClassName="max-h-[90vh] md:h-[620px]"
        >
            <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center bg-surface/95 border border-hairline rounded-[9px] md:hidden text-ink hover:bg-subtle transition-colors"
            >
                <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </button>

            <CakeDetailContent
                cakeName={cakeName}
                imageUrl={imageUrl}
                description={description}
                onClose={onClose}
            />
        </Modal>
    );
}
