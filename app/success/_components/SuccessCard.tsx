'use client';

import Link from 'next/link';
import { CheckCircle, AlertCircle, ShoppingBag, ClipboardList } from 'lucide-react';
import { motion } from 'framer-motion';

interface SuccessCardProps {
    orderId: string | null;
    paymentStatus?: string | null;
    verified?: boolean;
}

export default function SuccessCard({ orderId, paymentStatus, verified }: SuccessCardProps) {
    const isFailed = paymentStatus === 'failed';
    const isSuccess = !isFailed && (paymentStatus === 'succeeded' || verified === true);

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
            className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden"
        >
            <div className={`p-8 text-center ${isFailed ? 'bg-red-50' : isSuccess ? 'bg-emerald-50/70' : 'bg-sai-pink-light/40'}`}>
                <div
                    className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 ${
                        isFailed ? 'bg-red-100' : isSuccess ? 'bg-emerald-100' : 'bg-amber-100'
                    }`}
                >
                    {isFailed ? (
                        <AlertCircle className="w-8 h-8 text-red-700" aria-hidden="true" />
                    ) : (
                        <CheckCircle className={`w-8 h-8 ${isSuccess ? 'text-emerald-700' : 'text-amber-700'}`} aria-hidden="true" />
                    )}
                </div>
                <h1 className="text-3xl font-serif font-bold text-sai-charcoal mb-2">
                    {isFailed ? 'Payment Failed' : isSuccess ? 'Order Confirmed' : 'Verifying Payment'}
                </h1>
                <p className="text-neutral-600 text-sm">
                    {isFailed
                        ? 'Your payment did not go through. No charge was completed.'
                        : isSuccess
                          ? 'Thank you for your order. We have received your payment.'
                          : 'We are confirming your payment with Stripe.'}
                </p>
            </div>

            <div className="p-8 space-y-6">
                <div className="bg-neutral-50 rounded-lg p-4 border border-neutral-200">
                    <p className="text-xs font-medium text-neutral-500 mb-1">Order ID</p>
                    <p className="font-mono font-medium text-sai-charcoal text-sm select-all break-all">
                        {orderId ?? 'Pending'}
                    </p>
                </div>

                <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-600">
                    <li>
                        Payment status:{' '}
                        <span className={`font-semibold ${isFailed ? 'text-red-700' : isSuccess ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {isFailed ? 'Failed' : isSuccess ? 'Paid (Stripe)' : 'Pending Verification'}
                        </span>
                    </li>
                    <li>
                        {isFailed
                            ? 'Return to checkout to retry payment with another method.'
                            : 'Order updates will appear in your inbox and orders page.'}
                    </li>
                </ul>

                <div className="flex flex-col gap-3 pt-2">
                    {isFailed && orderId ? (
                        <Link
                            href={`/checkout?orderId=${orderId}`}
                            className="w-full min-h-[44px] bg-sai-charcoal text-white py-3 rounded-lg font-semibold hover:bg-black transition-colors flex items-center justify-center gap-2"
                        >
                            Retry Payment
                        </Link>
                    ) : (
                        <Link
                            href="/orders"
                            className="w-full min-h-[44px] bg-sai-charcoal text-white py-3 rounded-lg font-semibold hover:bg-black transition-colors flex items-center justify-center gap-2"
                        >
                            <ClipboardList className="w-4 h-4" aria-hidden="true" />
                            View Order Status
                        </Link>
                    )}
                    <Link
                        href="/other-treats"
                        className="w-full min-h-[44px] py-3 rounded-lg font-semibold text-neutral-700 hover:bg-neutral-50 transition-colors flex items-center justify-center gap-2 border border-neutral-200"
                    >
                        <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                        Browse More Treats
                    </Link>
                </div>
            </div>
        </motion.div>
    );
}
