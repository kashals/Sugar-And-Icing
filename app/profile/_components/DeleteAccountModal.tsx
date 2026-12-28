'use client';

import { useState, useEffect, useCallback, useId } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';

interface DeleteAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function DeleteAccountModal({ isOpen, onClose }: DeleteAccountModalProps) {
    const titleId = useId();
    const supabase = createClient();
    const [step, setStep] = useState<'warning' | 'confirm' | 'deleting' | 'error'>('warning');
    const [confirmText, setConfirmText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [activeOrderCount, setActiveOrderCount] = useState<number | null>(null);
    const [checkingOrders, setCheckingOrders] = useState(false);

    const checkActiveOrders = useCallback(async () => {
        setCheckingOrders(true);
        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const { data: orders, error: fetchError } = await supabase
                .from('orders')
                .select('id')
                .eq('user_id', user.id)
                .not('status', 'in', `(${TERMINAL_ORDER_STATUSES.map((s) => `"${s}"`).join(',')})`);

            if (!fetchError && orders) {
                setActiveOrderCount(orders.length);
            }
        } catch {
            setError('Unable to check active orders.');
        } finally {
            setCheckingOrders(false);
        }
    }, [supabase]);

    useEffect(() => {
        if (isOpen) {
            void checkActiveOrders();
            return;
        }
        setStep('warning');
        setConfirmText('');
        setError(null);
        setActiveOrderCount(null);
    }, [isOpen, checkActiveOrders]);

    const handleDelete = async () => {
        if (confirmText !== 'DELETE') return;

        setStep('deleting');
        setError(null);

        try {
            const response = await fetch('/api/account/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ confirmText }),
            });

            const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };

            if (!response.ok) {
                setError(data.message ?? data.error ?? 'Failed to delete account.');
                setStep('error');
                return;
            }

            useCart.getState().clearLocalCart();
            clearChatThreadCache();
            await supabase.auth.signOut({ scope: 'global' });
            window.location.assign('/');
        } catch {
            setError('Something went wrong. Please try again.');
            setStep('error');
        }
    };

    const hasActiveOrders = activeOrderCount !== null && activeOrderCount > 0;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="md"
            zIndex="elevated"
            tone="danger"
            preventClose={step === 'deleting'}
            ariaLabelledBy={titleId}
        >
            <ModalHeader
                title="Delete account"
                titleId={titleId}
                description="Permanent removal of your profile and saved bakery details."
                onClose={step === 'deleting' ? undefined : onClose}
                bordered
            />

            {step === 'warning' && (
                <>
                    <ModalBody className="space-y-4">
                        <div className="bg-canvas border border-hairline rounded-xl p-4 space-y-2.5">
                            <p className="text-xs font-semibold text-ink">What happens next</p>
                            <ul className="space-y-1.5 text-sm text-ink-secondary list-disc list-inside leading-relaxed">
                                <li>Your profile, addresses, occasions, cart, and inbox are removed.</li>
                                <li>Your sign-in access is permanently revoked.</li>
                                <li>Completed order records are anonymized for accounting.</li>
                            </ul>
                        </div>

                        {checkingOrders ? (
                            <div className="flex items-center gap-2 text-sm text-ink-secondary py-1">
                                <Loader2 className="w-4 h-4 animate-spin text-ink-muted" aria-hidden="true" />
                                <span>Checking active orders</span>
                            </div>
                        ) : hasActiveOrders ? (
                            <div className="p-3.5 bg-[#FEF6E7] border border-[#F2D8A7] rounded-[10px] flex gap-2.5">
                                <AlertTriangle className="w-4 h-4 text-[#8F5109] shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />
                                <div>
                                    <p className="text-sm font-medium text-[#8F5109]">
                                        You have {activeOrderCount} active {activeOrderCount === 1 ? 'order' : 'orders'}
                                    </p>
                                    <p className="text-xs text-[#8F5109]/90 mt-0.5 leading-relaxed">
                                        Wait until all orders are completed, cancelled, or refunded before closing your account.
                                    </p>
                                </div>
                            </div>
                        ) : null}
                    </ModalBody>

                    <ModalFooter>
                        <button
                            type="button"
                            onClick={onClose}
                            className={buttonClass({
                                variant: 'secondary',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => setStep('confirm')}
                            disabled={checkingOrders || hasActiveOrders}
                            className={buttonClass({
                                variant: 'destructive',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Continue
                        </button>
                    </ModalFooter>
                </>
            )}

            {step === 'confirm' && (
                <>
                    <ModalBody className="space-y-3">
                        <label htmlFor="delete-confirm-input" className="block text-sm text-ink-secondary leading-relaxed">
                            Type <span className="font-mono font-semibold text-[#9A2C20]">DELETE</span> below to confirm permanent account removal.
                        </label>
                        <input
                            id="delete-confirm-input"
                            type="text"
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value.toUpperCase())}
                            placeholder="DELETE"
                            className="w-full h-11 px-3.5 border border-border-strong bg-surface rounded-[10px] text-center font-mono text-sm tracking-widest text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B42318]/20 focus:border-[#B42318] transition-colors"
                        />
                    </ModalBody>

                    <ModalFooter>
                        <button
                            type="button"
                            onClick={() => {
                                setStep('warning');
                                setConfirmText('');
                            }}
                            className={buttonClass({
                                variant: 'secondary',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Back
                        </button>
                        <button
                            type="button"
                            onClick={() => void handleDelete()}
                            disabled={confirmText !== 'DELETE'}
                            className={buttonClass({
                                variant: 'destructive',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Delete forever
                        </button>
                    </ModalFooter>
                </>
            )}

            {step === 'deleting' && (
                <ModalBody className="py-8 flex items-center gap-3 text-sm text-ink-secondary">
                    <Loader2 className="w-4 h-4 animate-spin text-[#9A2C20] shrink-0" aria-hidden="true" />
                    <span>Deleting your account. Do not close this window.</span>
                </ModalBody>
            )}

            {step === 'error' && (
                <>
                    <ModalBody>
                        <div className="p-3.5 bg-[#FDF1F0] border border-[#F0CBC6] rounded-[10px]" role="alert">
                            <p className="text-sm font-medium text-[#9A2C20]">Failed to delete account</p>
                            <p className="text-sm text-[#9A2C20]/90 mt-1">{error}</p>
                        </div>
                    </ModalBody>
                    <ModalFooter>
                        <button
                            type="button"
                            onClick={onClose}
                            className={buttonClass({
                                variant: 'secondary',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={() => setStep('confirm')}
                            className={buttonClass({
                                variant: 'destructive',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Try again
                        </button>
                    </ModalFooter>
                </>
            )}
        </Modal>
    );
}
