'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { EASE_EDITORIAL } from '@/app/components/ui/MotionPrimitives';
import SignInForm from './_components/SignInForm';
import SignUpForm from './_components/SignUpForm';
import AuthSuccess from './_components/AuthSuccess';
import LoginSkeleton from './loading';

function AuthContent() {
    const router = useRouter();
    const prefersReduced = useReducedMotion();
    const [isSignUp, setIsSignUp] = useState(false);
    const [errors, setErrors] = useState<{ [key: string]: string }>({});
    const [signupSuccess, setSignupSuccess] = useState(false);
    const [signupEmail, setSignupEmail] = useState('');

    const handleSignupSuccess = (email: string) => {
        setSignupEmail(email);
        setSignupSuccess(true);
    };

    const handleSuccessClose = () => {
        setSignupSuccess(false);
        setIsSignUp(false);
    };

    return (
        <div className="min-h-screen bg-canvas grid grid-cols-1 lg:grid-cols-12 pb-20 lg:pb-0">
            {signupSuccess && (
                <AuthSuccess email={signupEmail} onClose={handleSuccessClose} />
            )}

            <div className="lg:col-span-6 flex flex-col justify-between px-5 sm:px-10 lg:px-16 py-6 min-h-screen overflow-x-hidden">
                <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0">
                        <button
                            type="button"
                            onClick={() => {
                                if (typeof window !== 'undefined' && window.history.length > 1) {
                                    router.back();
                                } else {
                                    router.push('/');
                                }
                            }}
                            aria-label="Go back"
                            className="lg:hidden w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:text-rose hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                        </button>
                        <Link href="/" className="inline-flex items-center gap-2.5 min-w-0">
                            <Image
                                src="/images/logo/icon-pink.svg"
                                alt=""
                                width={26}
                                height={26}
                                className="object-contain shrink-0"
                            />
                            <span translate="no" className="font-serif text-[22px] font-medium text-ink truncate">
                                Sugar &amp; Icing
                            </span>
                        </Link>
                    </div>
                    <Link
                        href="/other-treats"
                        className="text-sm font-medium text-ink-secondary hover:text-ink transition-colors shrink-0"
                    >
                        Browse menu
                    </Link>
                </div>

                <div className="w-full max-w-[440px] mx-auto my-8 lg:my-auto py-4">
                    <div
                        role="tablist"
                        aria-label="Authentication mode"
                        className="grid grid-cols-2 p-1 rounded-[12px] bg-subtle border border-hairline mb-6"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={!isSignUp}
                            onClick={() => { setIsSignUp(false); setErrors({}); }}
                            className={`min-h-[40px] rounded-[9px] text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ${
                                !isSignUp
                                    ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(35,26,27,0.06)]'
                                    : 'text-ink-secondary hover:text-ink'
                            }`}
                        >
                            Sign in
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={isSignUp}
                            onClick={() => { setIsSignUp(true); setErrors({}); }}
                            className={`min-h-[40px] rounded-[9px] text-sm font-medium transition-[background-color,color,box-shadow] duration-200 ${
                                isSignUp
                                    ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(35,26,27,0.06)]'
                                    : 'text-ink-secondary hover:text-ink'
                            }`}
                        >
                            Create account
                        </button>
                    </div>

                    <AnimatePresence mode="wait">
                        {isSignUp ? (
                            <motion.div
                                key="signup"
                                initial={prefersReduced ? false : { opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={prefersReduced ? undefined : { opacity: 0 }}
                                transition={{ duration: prefersReduced ? 0 : 0.2, ease: EASE_EDITORIAL }}
                            >
                                <SignUpForm
                                    setErrors={setErrors}
                                    errors={errors}
                                    onSuccess={handleSignupSuccess}
                                />
                            </motion.div>
                        ) : (
                            <motion.div
                                key="signin"
                                initial={prefersReduced ? false : { opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={prefersReduced ? undefined : { opacity: 0 }}
                                transition={{ duration: prefersReduced ? 0 : 0.2, ease: EASE_EDITORIAL }}
                            >
                                <SignInForm
                                    setErrors={setErrors}
                                    errors={errors}
                                />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>

                <p className="text-xs text-ink-muted">
                    Brickfields, KL Sentral. Local pickup and 50470 delivery.
                </p>
            </div>

            <div className="hidden lg:block lg:col-span-6 relative bg-espresso overflow-hidden sticky top-0 h-screen">
                <Image
                    src="/images/hero/baking.png"
                    alt="Sugar & Icing bakery studio table"
                    fill
                    sizes="50vw"
                    className="object-cover"
                    priority
                />
                <div className="absolute inset-0 bg-gradient-to-t from-espresso/85 via-espresso/20 to-transparent" />
                <div className="absolute bottom-12 left-12 right-12 max-w-md space-y-3 text-canvas">
                    <h2 className="font-serif text-4xl font-medium leading-[1.08] tracking-[-0.02em] text-canvas">
                        Custom cakes and treats baked in Brickfields
                    </h2>
                    <p className="text-sm text-canvas/80 leading-relaxed">
                        Track order status, save delivery addresses, and set reminders for upcoming celebrations.
                    </p>
                </div>
            </div>
        </div>
    );
}

export default function AuthPage() {
    return (
        <Suspense fallback={<LoginSkeleton />}>
            <AuthContent />
        </Suspense>
    );
}
