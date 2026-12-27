'use client';

import { Suspense, useState } from 'react';
import { Loader2 } from 'lucide-react';
import './auth.css';
import SignInForm from './_components/SignInForm';
import SignUpForm from './_components/SignUpForm';
import AuthSuccess from './_components/AuthSuccess';
import { motion, AnimatePresence } from 'framer-motion';
import Image from 'next/image';

function AuthContent() {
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
        <div className={`auth-page min-h-screen bg-white flex flex-col ${isSignUp ? 'md:flex-row-reverse' : 'md:flex-row'} md:h-screen md:overflow-hidden pb-24 lg:pb-0`}>
            {signupSuccess && (
                <AuthSuccess email={signupEmail} onClose={handleSuccessClose} />
            )}

            <motion.div
                layout
                transition={{ type: 'spring', stiffness: 200, damping: 25 }}
                className="w-full md:w-1/2 flex items-center md:items-start justify-center p-6 sm:p-12 lg:p-24 md:pt-32 bg-white relative overflow-y-auto z-10"
            >
                <div className="w-full max-w-md relative">
                    <AnimatePresence mode="wait">
                        {isSignUp ? (
                            <motion.div
                                key="signup"
                                initial={{ opacity: 0, x: 20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ duration: 0.25 }}
                                className="w-full"
                            >
                                <SignUpForm
                                    setIsSignUp={setIsSignUp}
                                    setErrors={setErrors}
                                    errors={errors}
                                    onSuccess={handleSignupSuccess}
                                />
                            </motion.div>
                        ) : (
                            <motion.div
                                key="signin"
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                transition={{ duration: 0.25 }}
                                className="w-full"
                            >
                                <SignInForm
                                    setIsSignUp={setIsSignUp}
                                    setErrors={setErrors}
                                    errors={errors}
                                />
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </motion.div>

            <motion.div
                layout
                transition={{ type: 'spring', stiffness: 200, damping: 25 }}
                className="hidden md:flex w-1/2 relative bg-sai-charcoal items-center justify-center p-12 overflow-hidden z-0"
            >
                <Image
                    src="/images/hero/baking.png"
                    alt="Sugar And Icing Bakery"
                    fill
                    className="object-cover opacity-90"
                    priority
                />
                <div className="relative z-10 max-w-md w-full bg-black/50 backdrop-blur-md p-8 rounded-2xl border border-white/15">
                    <h2 className="text-3xl font-serif text-white mb-4">
                        Custom cakes and treats baked in Brickfields.
                    </h2>
                    <p className="text-neutral-200 text-sm leading-relaxed">
                        Track your orders, save delivery addresses, and set reminders for upcoming celebrations.
                    </p>
                </div>
            </motion.div>
        </div>
    );
}

export default function AuthPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-white">
                    <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Loading sign in page" />
                </div>
            }
        >
            <AuthContent />
        </Suspense>
    );
}
