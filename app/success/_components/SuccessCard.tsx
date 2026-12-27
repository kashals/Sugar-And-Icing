'use client';

import Link from 'next/link';
import { CheckCircle, AlertCircle, ShoppingBag, ClipboardList } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import { EASE_EDITORIAL } from '@/app/components/ui/MotionPrimitives';

interface SuccessCardProps {
    orderId: string | null;
    paymentStatus?: string | null;
    verified?: boolean;
}

export default function SuccessCard({ orderId, paymentStatus, verified }: SuccessCardProps) {
    const prefersReduced = useReducedMotion();
    const isFailed = paymentStatus === 'failed';
    const isSuccess = !isFailed && (paymentStatus === 'succeeded' || verified === true);

    return (
        <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.28, ease: EASE_EDITORIAL }}
            className="max-w-md w-full bg-surface rounded-[20px] border border-hairline overflow-hidden"
        >
            <div className={`p-8 text-center border-b border-hairline ${isFailed ? 'bg-[#FDF1F0]' : isSuccess ? 'bg-[#EDF7F1]' : 'bg-blush'}`}>
                <div
                    className={`w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-4 ${
                        isFailed ? 'bg-surface text-[#9A2C20]' : isSuccess ? 'bg-surface text-[#15633B]' : 'bg-surface text-rose'
                    }`}
                >
                    {isFailed ? (
                        <AlertCircle className="w-6 h-6" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                        <CheckCircle className="w-6 h-6" strokeWidth={1.6} aria-hidden="true" />
                    )}
                </div>
                <h1 className="text-3xl font-serif font-medium text-ink mb-2">
                    {isFailed ? 'Payment failed' : isSuccess ? 'Order confirmed' : 'Verifying payment'}
                </h1>
                <p className="text-ink-secondary text-sm leading-relaxed">
                    {isFailed
                        ? 'Your payment did not go through. No charge was completed.'
                        : isSuccess
                          ? 'We have received your order and payment.'
                          : 'We are confirming your payment with Stripe.'}
                </p>
            </div>

            <div className="p-8 space-y-6">
                <div className="bg-canvas rounded-[10px] p-4 border border-hairline">
                    <p className="text-xs font-medium text-ink-muted mb-1">Order ID</p>
                    <p className="font-mono font-medium text-ink text-xs select-all break-all">
                        {orderId ?? 'Pending'}
                    </p>
                </div>

                <ul className="list-disc pl-5 space-y-1.5 text-sm text-ink-secondary">
                    <li>
                        Payment status:{' '}
                        <span className={`font-medium ${isFailed ? 'text-[#9A2C20]' : isSuccess ? 'text-[#15633B]' : 'text-[#8F5109]'}`}>
                            {isFailed ? 'Failed' : isSuccess ? 'Paid (Stripe)' : 'Pending verification'}
                        </span>
                    </li>
                    <li>
                        {isFailed
                            ? 'Return to checkout to retry payment with another method.'
                            : 'Order updates will appear in your inbox and orders page.'}
                    </li>
                </ul>

                <div className="flex flex-col gap-2.5 pt-2">
                    {isFailed && orderId ? (
                        <Link
                            href={`/checkout?orderId=${orderId}`}
                            className="w-full min-h-[44px] bg-rose text-surface py-2.5 rounded-[10px] text-sm font-medium hover:bg-rose-hover transition-colors flex items-center justify-center"
                        >
                            Retry payment
                        </Link>
                    ) : (
                        <Link
                            href="/orders"
                            className="w-full min-h-[44px] bg-ink text-canvas py-2.5 rounded-[10px] text-sm font-medium hover:bg-rose transition-colors flex items-center justify-center gap-2"
                        >
                            <ClipboardList className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            View order status
                        </Link>
                    )}
                    <Link
                        href="/other-treats"
                        className="w-full min-h-[44px] py-2.5 rounded-[10px] text-sm font-medium text-ink hover:bg-subtle transition-colors flex items-center justify-center gap-2 border border-border-strong"
                    >
                        <ShoppingBag className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        Browse more treats
                    </Link>
                </div>
            </div>
        </motion.div>
    );
}
