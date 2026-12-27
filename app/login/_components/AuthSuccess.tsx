'use client';

import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';

interface AuthSuccessProps {
    email: string;
    onClose: () => void;
}

export default function AuthSuccess({ email, onClose }: AuthSuccessProps) {
    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            size="sm"
            zIndex="top"
            tone="success"
            ariaLabel="Confirm your email"
        >
            <ModalHeader
                title="Check your email"
                description={
                    <>
                        We sent a confirmation link to{' '}
                        <strong className="font-medium text-ink">{email}</strong>.
                    </>
                }
                onClose={onClose}
            />
            <ModalBody className="pt-0 pb-5 space-y-3">
                <div className="bg-canvas border border-hairline rounded-xl p-4 space-y-1.5 text-sm text-ink-secondary">
                    <p className="text-xs font-semibold text-ink">Next steps</p>
                    <ol className="space-y-1 list-decimal list-inside">
                        <li>Open your email inbox</li>
                        <li>Select the confirmation link</li>
                        <li>Return here to sign in</li>
                    </ol>
                </div>
                <p className="text-xs text-ink-muted">
                    Did not receive an email? Check your spam folder.
                </p>
            </ModalBody>
            <ModalFooter>
                <button
                    type="button"
                    onClick={onClose}
                    className={buttonClass({
                        variant: 'dark',
                        size: 'md',
                        className: 'w-full sm:w-auto',
                    })}
                >
                    Back to sign in
                </button>
            </ModalFooter>
        </Modal>
    );
}
