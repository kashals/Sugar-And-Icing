'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Trash2, AlertTriangle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';

interface DeleteAccountModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function DeleteAccountModal({ isOpen, onClose }: DeleteAccountModalProps) {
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
            const onKeyDown = (e: KeyboardEvent) => {
                if (e.key === 'Escape' && step !== 'deleting') {
                    onClose();
                }
            };
            window.addEventListener('keydown', onKeyDown);
            return () => window.removeEventListener('keydown', onKeyDown);
        }
        setStep('warning');
        setConfirmText('');
        setError(null);
        setActiveOrderCount(null);
    }, [isOpen, checkActiveOrders, step, onClose]);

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

            await supabase.auth.signOut({ scope: 'global' });
            window.location.assign('/');
        } catch {
            setError('Something went wrong. Please try again.');
            setStep('error');
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => { if (step !== 'deleting') onClose(); }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
                    />

                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="delete-account-title"
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-50"
                    >
                        <div className="bg-white rounded-2xl shadow-xl p-6 mx-4">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                                        <Trash2 className="w-5 h-5 text-red-600" aria-hidden="true" />
                                    </div>
                                    <h2 id="delete-account-title" className="text-xl font-bold text-sai-charcoal">
                                        Delete Account
                                    </h2>
                                </div>
                                {step !== 'deleting' && (
                                    <button
                                        type="button"
                                        aria-label="Close dialog"
                                        onClick={onClose}
                                        className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
                                    >
                                        <X className="w-5 h-5 text-neutral-600" aria-hidden="true" />
                                    </button>
                                )}
                            </div>

                            {step === 'warning' && (
                                <div className="space-y-4">
                                    <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
                                        <div className="flex gap-3">
                                            <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <div>
                                                <p className="font-medium text-red-800">This action cannot be undone</p>
                                                <p className="text-sm text-red-700 mt-1">
                                                    Deleting your account permanently removes your profile, saved addresses, occasions, cart, and notifications. Completed order records are anonymized for accounting.
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    {checkingOrders ? (
                                        <div className="flex items-center justify-center py-4">
                                            <Loader2 className="w-5 h-5 animate-spin text-neutral-500" aria-hidden="true" />
                                            <span className="ml-2 text-neutral-600 text-sm">Checking active orders...</span>
                                        </div>
                                    ) : activeOrderCount !== null && activeOrderCount > 0 ? (
                                        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
                                            <AlertTriangle className="w-5 h-5 text-amber-700 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <div>
                                                <p className="font-medium text-amber-800">You have {activeOrderCount} active order(s)</p>
                                                <p className="text-sm text-amber-700 mt-1">
                                                    Wait until all orders are completed, cancelled, or refunded before deleting your account.
                                                </p>
                                            </div>
                                        </div>
                                    ) : null}

                                    <div className="flex gap-3 pt-2">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="flex-1 min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl text-neutral-700 font-medium hover:bg-neutral-50 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStep('confirm')}
                                            disabled={checkingOrders || (activeOrderCount !== null && activeOrderCount > 0)}
                                            className="flex-1 min-h-[44px] px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                                        >
                                            Continue
                                        </button>
                                    </div>
                                </div>
                            )}

                            {step === 'confirm' && (
                                <div className="space-y-4">
                                    <label htmlFor="delete-confirm-input" className="block text-neutral-700 text-sm">
                                        Type <span className="font-mono font-bold text-red-700">DELETE</span> below to confirm:
                                    </label>

                                    <input
                                        id="delete-confirm-input"
                                        type="text"
                                        value={confirmText}
                                        onChange={(e) => setConfirmText(e.target.value.toUpperCase())}
                                        placeholder="Type DELETE"
                                        className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-[#B42318]/20 focus:border-[#B42318] outline-none transition-colors text-center font-mono text-lg tracking-wider"
                                    />

                                    <div className="flex gap-3 pt-2">
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setStep('warning');
                                                setConfirmText('');
                                            }}
                                            className="flex-1 min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl text-neutral-700 font-medium hover:bg-neutral-50 transition-colors"
                                        >
                                            Back
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleDelete}
                                            disabled={confirmText !== 'DELETE'}
                                            className="flex-1 min-h-[44px] px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors disabled:opacity-50"
                                        >
                                            Delete Forever
                                        </button>
                                    </div>
                                </div>
                            )}

                            {step === 'deleting' && (
                                <div className="text-center py-8">
                                    <Loader2 className="w-12 h-12 animate-spin text-red-600 mx-auto mb-4" aria-hidden="true" />
                                    <p className="text-neutral-700 font-medium">Deleting your account...</p>
                                    <p className="text-sm text-neutral-500 mt-2">Do not close this window.</p>
                                </div>
                            )}

                            {step === 'error' && (
                                <div className="space-y-4">
                                    <div className="p-4 bg-red-50 border border-red-200 rounded-xl" role="alert">
                                        <p className="font-medium text-red-800">Failed to delete account</p>
                                        <p className="text-sm text-red-700 mt-1">{error}</p>
                                    </div>

                                    <div className="flex gap-3">
                                        <button
                                            type="button"
                                            onClick={onClose}
                                            className="flex-1 min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl text-neutral-700 font-medium hover:bg-neutral-50 transition-colors"
                                        >
                                            Close
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setStep('confirm')}
                                            className="flex-1 min-h-[44px] px-4 py-3 bg-red-600 text-white rounded-xl font-medium hover:bg-red-700 transition-colors"
                                        >
                                            Try Again
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
