'use client';

import { useId, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Modal, ModalBody, ModalFooter, ModalHeader, type ModalTone } from './ui/Modal';
import { buttonClass } from './ui/Button';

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

function getTone(type: NonNullable<AlertModalProps['type']>): ModalTone {
    if (type === 'delete' || type === 'error') return 'danger';
    if (type === 'success') return 'success';
    return 'neutral';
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
    const titleId = useId();
    const [isSubmitting, setIsSubmitting] = useState(false);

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

    const showCancel = type === 'confirm' || type === 'delete';
    const isDestructive = type === 'delete' || type === 'error';

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="sm"
            zIndex="top"
            tone={getTone(type)}
            preventClose={isSubmitting}
            ariaLabelledBy={titleId}
        >
            <ModalHeader
                title={title}
                titleId={titleId}
                onClose={onClose}
                closeDisabled={isSubmitting}
            />
            <ModalBody className="pt-0 pb-5">
                <p className="text-sm text-ink-secondary leading-relaxed">{message}</p>
            </ModalBody>
            <ModalFooter>
                {showCancel && (
                    <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={onClose}
                        className={buttonClass({
                            variant: 'secondary',
                            size: 'md',
                            className: 'w-full sm:w-auto',
                        })}
                    >
                        {cancelText}
                    </button>
                )}
                <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => void handleConfirm()}
                    className={buttonClass({
                        variant: isDestructive ? 'destructive' : 'dark',
                        size: 'md',
                        className: 'w-full sm:w-auto',
                    })}
                >
                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    {isSubmitting ? 'Processing' : confirmText}
                </button>
            </ModalFooter>
        </Modal>
    );
}
