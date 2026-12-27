'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Check, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { emailSchema } from '@/lib/validations';
import TurnstileWidget from '@/app/components/TurnstileWidget';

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
        <div className="min-h-[80vh] flex items-center justify-center px-5 py-16 bg-canvas">
            <div className="w-full max-w-md bg-surface rounded-[20px] p-8 border border-hairline">
                {sent ? (
                    <div className="text-center space-y-4">
                        <div className="w-12 h-12 bg-[#EDF7F1] rounded-xl flex items-center justify-center mx-auto">
                            <Check className="w-6 h-6 text-[#15633B]" strokeWidth={1.8} aria-hidden="true" />
                        </div>
                        <h1 className="text-3xl font-serif font-medium text-ink">Check your email</h1>
                        <p className="text-sm text-ink-secondary leading-relaxed">
                            If an account exists for <strong className="text-ink">{email}</strong>, we sent a password reset link.
                        </p>
                        <p className="text-xs text-ink-muted">
                            Did not receive an email? Check spam or{' '}
                            <button
                                type="button"
                                onClick={() => setSent(false)}
                                className="text-rose hover:underline font-medium"
                            >
                                try again
                            </button>.
                        </p>
                        <div className="pt-2">
                            <Link
                                href="/login"
                                className="inline-flex items-center justify-center min-h-[44px] px-6 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors"
                            >
                                Back to sign in
                            </Link>
                        </div>
                    </div>
                ) : (
                    <>
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink mb-6 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            Back to sign in
                        </Link>

                        <div className="flex items-center gap-3.5 mb-6">
                            <div className="w-11 h-11 bg-blush rounded-xl flex items-center justify-center shrink-0">
                                <Mail className="w-5 h-5 text-rose" strokeWidth={1.6} aria-hidden="true" />
                            </div>
                            <div>
                                <h1 className="text-3xl font-serif font-medium text-ink">Reset password</h1>
                                <p className="text-ink-secondary text-sm">Enter your email to receive a reset link.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label htmlFor="forgot-email" className="block text-sm font-medium text-ink mb-1.5">
                                    Email address
                                </label>
                                <input
                                    id="forgot-email"
                                    type="email"
                                    spellCheck={false}
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    autoComplete="email"
                                    placeholder="you@example.com"
                                    className="w-full h-11 px-3.5 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors"
                                />
                            </div>

                            <div className="flex justify-center w-full">
                                <TurnstileWidget
                                    onVerify={(token) => {
                                        setTurnstileToken(token);
                                        setError(null);
                                    }}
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
                                className="w-full min-h-[46px] px-4 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                        Sending…
                                    </>
                                ) : (
                                    'Send reset link'
                                )}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
}
