'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail, Check, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { emailSchema } from '@/lib/validations';

export default function ForgotPasswordPage() {
    const supabase = createClient();
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
            setError(parsedEmail.error.issues[0]?.message ?? 'Please enter a valid email address.');
            return;
        }

        setLoading(true);

        try {
            const { error: resetError } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
                redirectTo: `${window.location.origin}/reset-password`,
            });

            if (resetError) {
                setError('Unable to send reset instructions right now. Please try again later.');
            } else {
                setSent(true);
            }
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center px-4 bg-sai-white">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-8 border border-neutral-200">
                {sent ? (
                    <div className="text-center">
                        <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <Check className="w-8 h-8 text-emerald-700" aria-hidden="true" />
                        </div>
                        <h1 className="text-2xl font-bold text-sai-charcoal mb-2">Check your email</h1>
                        <p className="text-neutral-600 mb-6">
                            If an account exists for <strong>{email}</strong>, we sent a password reset link.
                        </p>
                        <p className="text-sm text-neutral-500 mb-6">
                            Did not receive an email? Check your spam folder or{' '}
                            <button
                                type="button"
                                onClick={() => setSent(false)}
                                className="text-sai-pink-dark hover:underline font-medium"
                            >
                                try again
                            </button>.
                        </p>
                        <Link
                            href="/login"
                            className="inline-flex items-center justify-center min-h-[44px] px-6 py-3 bg-sai-charcoal text-white rounded-xl font-medium hover:bg-black transition-colors"
                        >
                            Back to Sign In
                        </Link>
                    </div>
                ) : (
                    <>
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-2 text-neutral-600 hover:text-sai-charcoal mb-6 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                            Back to sign in
                        </Link>

                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-12 h-12 bg-sai-pink-light rounded-full flex items-center justify-center">
                                <Mail className="w-6 h-6 text-sai-pink-dark" aria-hidden="true" />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-sai-charcoal">Reset Password</h1>
                                <p className="text-neutral-600 text-sm">Enter your email to receive a reset link.</p>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label htmlFor="forgot-email" className="block text-sm font-medium text-neutral-700 mb-1">
                                    Email address
                                </label>
                                <input
                                    id="forgot-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                    autoComplete="email"
                                    placeholder="Enter your email"
                                    className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark outline-none transition-all"
                                />
                            </div>

                            {error && (
                                <div className="p-3 bg-red-50 border border-red-200 rounded-lg" role="alert">
                                    <p className="text-sm text-red-700">{error}</p>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full min-h-[44px] px-4 py-3 bg-sai-charcoal text-white rounded-xl font-medium hover:bg-black transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {loading ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                                        Sending...
                                    </>
                                ) : (
                                    'Send Reset Link'
                                )}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </div>
    );
}
