'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Loader2, RefreshCw, RotateCcw } from 'lucide-react';
import {
    canRefundStripeOrder,
    canSyncStripeOrder,
    getAllowedAdminOrderTransitions,
    getAutoCompleteCountdown,
    getOrderStatusBadgeClass,
    getOrderStatusLabel,
    isStripeBackedOrder,
} from '@/lib/pricing';
import AlertModal from '@/app/components/AlertModal';
import { buttonClass } from '@/app/components/ui/Button';
import { useToast } from '@/app/components/ui/ToastProvider';
import { refundStripeOrder, syncOrderWithStripe, updateOrderStatus } from '../_actions';
import { PrintReceiptButton } from './PrintReceiptButton';

interface StatusSelectProps {
    orderId: string;
    currentStatus: string;
    paymentMethod?: string | null;
    hasStripeIntent?: boolean;
    hasCustomerAccount?: boolean;
    deliveredAt?: string | null;
}

export function StatusSelect({
    orderId,
    currentStatus,
    paymentMethod,
    hasStripeIntent = false,
    hasCustomerAccount = true,
    deliveredAt = null,
}: StatusSelectProps) {
    const router = useRouter();
    const toast = useToast();
    const [status, setStatus] = useState(currentStatus.toLowerCase());
    const [open, setOpen] = useState(false);
    const [pendingTransition, setPendingTransition] = useState<string | null>(null);
    const [showRefundModal, setShowRefundModal] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [isSyncing, setIsSyncing] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    const normalized = status.toLowerCase();
    const stripeOrder = isStripeBackedOrder({
        payment_method: paymentMethod,
        stripe_payment_intent_id: hasStripeIntent ? 'linked' : null,
    });
    const allowedNext = getAllowedAdminOrderTransitions(normalized, stripeOrder, hasCustomerAccount);
    const isTerminal = allowedNext.length === 0;
    const awaitingBuyerConfirmation = normalized === 'delivered' && hasCustomerAccount;
    const autoCompleteText = awaitingBuyerConfirmation ? getAutoCompleteCountdown(deliveredAt) : null;
    const showStripeRefund = canRefundStripeOrder({
        status: normalized,
        stripe_payment_intent_id: hasStripeIntent ? 'linked' : null,
    });
    const showStripeSync = canSyncStripeOrder({
        status: normalized,
        stripe_payment_intent_id: hasStripeIntent ? 'linked' : null,
    });

    useEffect(() => {
        setStatus(currentStatus.toLowerCase());
    }, [currentStatus]);

    useEffect(() => {
        if (!open) return;
        const handleOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setOpen(false);
            }
        };
        const handleKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleKey);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleKey);
        };
    }, [open]);

    const commitStatusChange = (nextStatus: string) => {
        if (nextStatus === normalized) return;
        const previous = normalized;
        setStatus(nextStatus);

        startTransition(async () => {
            const result = await updateOrderStatus(orderId, nextStatus);
            if (result?.error) {
                setStatus(previous);
                toast.error(result.error);
            } else {
                toast.success(`Order updated to ${getOrderStatusLabel(nextStatus)}.`);
                router.refresh();
            }
        });
    };

    const handleOptionClick = (nextStatus: string) => {
        setOpen(false);
        if (nextStatus === normalized) return;
        if (nextStatus === 'cancelled' || nextStatus === 'refunded') {
            setPendingTransition(nextStatus);
            return;
        }
        commitStatusChange(nextStatus);
    };

    const handleStripeSync = async () => {
        setIsSyncing(true);
        const result = await syncOrderWithStripe(orderId);
        if (result.error) {
            toast.error(result.error);
        } else {
            if (result.status) setStatus(result.status);
            toast.info(result.message ?? 'Stripe status checked.');
            router.refresh();
        }
        setIsSyncing(false);
    };

    const handleConfirmStripeRefund = async (): Promise<boolean> => {
        const result = await refundStripeOrder(orderId, 'requested_by_customer');
        if (result.error) {
            toast.error(result.error);
            return true;
        }
        setStatus('refunded');
        toast.success(result.message ?? 'Stripe refund issued.');
        router.refresh();
        return true;
    };

    return (
        <>
            <div className="flex flex-col items-start sm:items-end gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                <div className="relative" ref={menuRef}>
                    {isTerminal ? (
                        <span
                            className={`inline-flex items-center h-10 px-3.5 rounded-[10px] border text-sm font-medium ${getOrderStatusBadgeClass(normalized)}`}
                        >
                            {getOrderStatusLabel(normalized)}
                        </span>
                    ) : (
                        <button
                            type="button"
                            disabled={isPending}
                            onClick={() => setOpen((prev) => !prev)}
                            aria-haspopup="listbox"
                            aria-expanded={open}
                            aria-label="Change order status"
                            className={`inline-flex items-center justify-between gap-2.5 h-10 min-w-[144px] px-3.5 rounded-[10px] border text-sm font-medium transition-colors disabled:opacity-60 ${getOrderStatusBadgeClass(normalized)}`}
                        >
                            <span className="truncate">{getOrderStatusLabel(normalized)}</span>
                            {isPending ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                            ) : (
                                <ChevronDown
                                    className={`w-4 h-4 shrink-0 opacity-75 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                    )}

                    <AnimatePresence>
                        {open && !isTerminal && (
                            <motion.div
                                role="listbox"
                                aria-label="Available order statuses"
                                initial={{ opacity: 0, y: 6, scale: 0.98 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: 4, scale: 0.98 }}
                                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                                className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-56 rounded-xl bg-surface border border-hairline shadow-[var(--shadow-large)] py-1.5 z-50"
                            >
                                <div className="px-3 py-1.5 text-[11px] font-medium text-ink-muted border-b border-hairline">
                                    Move order to
                                </div>
                                <div className="py-1">
                                    <div
                                        role="option"
                                        aria-selected="true"
                                        className="px-3 py-2 text-xs font-medium text-ink flex items-center justify-between bg-canvas/70"
                                    >
                                        <span>{getOrderStatusLabel(normalized)}</span>
                                        <Check className="w-3.5 h-3.5 text-rose" aria-hidden="true" />
                                    </div>
                                    {allowedNext.map((opt) => (
                                        <button
                                            key={opt}
                                            type="button"
                                            role="option"
                                            aria-selected="false"
                                            onClick={() => handleOptionClick(opt)}
                                            className={`w-full text-left px-3 py-2 text-xs font-medium transition-colors flex items-center justify-between ${
                                                opt === 'cancelled' || opt === 'refunded'
                                                    ? 'text-[#9A2C20] hover:bg-[#FDF1F0]'
                                                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                                            }`}
                                        >
                                            <span>{getOrderStatusLabel(opt)}</span>
                                        </button>
                                    ))}
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                {showStripeRefund && (
                    <button
                        type="button"
                        onClick={() => setShowRefundModal(true)}
                        className={buttonClass({
                            variant: 'secondary',
                            size: 'md',
                            className:
                                'text-[#9A2C20] border-[#F0CBC6] hover:bg-[#FDF1F0] hover:border-[#E2AAA3]',
                        })}
                    >
                        <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                        Refund
                    </button>
                )}

                <div className="inline-flex items-center gap-1.5">
                    {showStripeSync && (
                        <button
                            type="button"
                            disabled={isSyncing}
                            onClick={() => void handleStripeSync()}
                            aria-label="Re-sync payment with Stripe"
                            title="Re-sync payment with Stripe"
                            className="inline-flex items-center justify-center w-10 h-10 rounded-[10px] border border-border-strong bg-surface text-ink-secondary hover:text-ink hover:border-ink/35 transition-colors disabled:opacity-55 shrink-0"
                        >
                            <RefreshCw
                                className={`w-4 h-4 ${isSyncing ? 'animate-spin text-rose' : ''}`}
                                strokeWidth={1.7}
                                aria-hidden="true"
                            />
                        </button>
                    )}
                    <PrintReceiptButton iconOnly />
                </div>
            </div>
            {awaitingBuyerConfirmation && (
                <p className="text-xs text-ink-muted">
                    Awaiting buyer confirmation{autoCompleteText ? ` (${autoCompleteText.toLowerCase()})` : ''}
                </p>
            )}
            </div>

            <AlertModal
                isOpen={Boolean(pendingTransition)}
                onClose={() => setPendingTransition(null)}
                title={pendingTransition === 'cancelled' ? 'Cancel order' : 'Mark order refunded'}
                message={
                    pendingTransition === 'cancelled'
                        ? stripeOrder
                            ? 'This will verify and cancel the unpaid Stripe PaymentIntent, cancel the order, and restore reserved stock. If the customer has already paid, the order will be synced to Paid instead.'
                            : 'Cancel this order and restore reserved stock for unpaid items? Cancelled orders cannot be reopened.'
                        : 'Confirm that you have refunded the customer offline? Refunded orders cannot be changed back.'
                }
                type="confirm"
                confirmText={pendingTransition === 'cancelled' ? 'Cancel order' : 'Confirm refund'}
                onConfirm={() => {
                    if (pendingTransition) {
                        const target = pendingTransition;
                        setPendingTransition(null);
                        commitStatusChange(target);
                    }
                }}
            />

            <AlertModal
                isOpen={showRefundModal}
                onClose={() => setShowRefundModal(false)}
                title="Issue Stripe refund"
                message="This will immediately issue a full refund through Stripe to the customer's original payment method and mark the order as Refunded. This action cannot be undone."
                type="delete"
                confirmText="Issue full refund"
                onConfirm={handleConfirmStripeRefund}
            />
        </>
    );
}
