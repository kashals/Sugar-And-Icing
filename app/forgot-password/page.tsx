'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Check, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { emailSchema } from '@/lib/validations';
import TurnstileWidget from '@/app/components/TurnstileWidget';
import { buttonClass } from '@/app/components/ui/Button';

export default function ForgotPasswordPage() {
    const supabase = createClient();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
            setError(parsedEmail.error.issues[0]?.message ?? 'Please enter a valid email address.');
            return;
        }

        if (!turnstileToken) {
            setError('Please complete the security verification first.');
            return;
        }

        setLoading(true);

        try {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
                redirectTo: `${window.location.origin}/reset-password`,
                captchaToken: turnstileToken,
            });

            if (resetError) {
                setError('Unable to send reset instructions right now. Please try again later.');
                if (typeof window !== 'undefined' && window.turnstile) {
                    window.turnstile.reset();
                }
                setTurnstileToken(null);
            } else {
                setSent(true);
            }
        } catch {
            setError('Something went wrong. Please try again.');
            if (typeof window !== 'undefined' && window.turnstile) {
                window.turnstile.reset();
            }
            setTurnstileToken(null);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-canvas grid grid-cols-1 lg:grid-cols-12 pb-20 lg:pb-0">
            <div className="lg:col-span-6 flex flex-col justify-between px-5 sm:px-10 lg:px-16 py-6 min-h-screen overflow-x-hidden">
                <div className="flex items-center justify-between gap-4">
                    <Link href="/" className="inline-flex items-center gap-2.5">
                        <Image
                            src="/images/logo/icon-pink.svg"
                            alt=""
                            width={26}
                            height={26}
                            className="object-contain"
                        />
                        <span translate="no" className="font-serif text-[22px] font-medium text-ink">
                            Sugar &amp; Icing
                        </span>
                    </Link>
                    <Link
                        href="/login"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        Back to sign in
                    </Link>
                </div>

                <div className="w-full max-w-[440px] mx-auto my-8 lg:my-auto py-4">
                    {sent ? (
                        <div className="space-y-5">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#EDF7F1] border border-[#C5E5D2] text-[#15633B] text-xs font-medium">
                                <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                Reset link sent
                            </div>
                            <div className="space-y-2">
                                <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-ink">
                                    Check your inbox
                                </h1>
                                <p className="text-sm text-ink-secondary leading-relaxed">
                                    If an account exists for <strong className="font-medium text-ink">{email}</strong>, we sent instructions to choose a new password.
                                </p>
                            </div>
                            <div className="pt-2 space-y-3">
                                <Link
                                    href="/login"
                                    className={buttonClass({ variant: 'dark', size: 'lg', fullWidth: true })}
                                >
                                    Return to sign in
                                </Link>
                                <p className="text-xs text-ink-muted text-center">
                                    Did not receive an email? Check spam or{' '}
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setSent(false);
                                            setTurnstileToken(null);
                                        }}
                                        className="text-rose hover:underline font-medium"
                                    >
                                        send another link
                                    </button>.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="mb-6">
                                <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-ink">
                                    Reset password
                                </h1>
                                <p className="text-sm text-ink-secondary mt-1.5 leading-relaxed">
                                    Enter the email linked to your account and we will send a recovery link.
                                </p>
                            </div>

                            <div>
                                <label htmlFor="forgot-email" className="block text-sm font-medium text-ink mb-1.5">
                                    Email
                                </label>
                                <input
                                    id="forgot-email"
                                    type="email"
                                    spellCheck={false}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    disabled={loading}
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    className="w-full h-11 px-3.5 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors"
                                />
                            </div>

                            <div className="w-full pt-1">
                                <TurnstileWidget
                                    onVerify={(token) => {
                                        setTurnstileToken(token);
                                        setError(null);
                                    }}
                                    onExpire={() => setTurnstileToken(null)}
                                    retry="auto"
                                    theme="light"
                                />
                            </div>

                            {error && (
                                <div className="p-3 bg-[#FDF1F0] border border-[#F0CBC6] rounded-[10px]" role="alert">
                                    <p className="text-sm text-[#9A2C20]">{error}</p>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading || !turnstileToken}
                                className={buttonClass({ variant: 'dark', size: 'lg', fullWidth: true })}
                            >
                                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                                {loading ? 'Sending link' : 'Send reset link'}
                            </button>
                        </form>
                    )}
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
