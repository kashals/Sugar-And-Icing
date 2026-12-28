'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Eye, EyeOff, Check, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { passwordSchema } from '@/lib/validations';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';
import { buttonClass } from '@/app/components/ui/Button';

function isRecoverySession(accessToken: string | undefined): boolean {
    if (!accessToken) return false;
    try {
        const payloadPart = accessToken.split('.')[1];
        if (!payloadPart) return false;
        const normalized = payloadPart.replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(atob(normalized)) as {
            amr?: Array<{ method?: string }>;
        };
        return Array.isArray(decoded.amr) && decoded.amr.some((entry) => entry?.method === 'recovery');
    } catch {
        return false;
    }
}

export default function ResetPasswordPage() {
    const supabase = createClient();
    const router = useRouter();
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [checkingSession, setCheckingSession] = useState(true);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [sessionReady, setSessionReady] = useState(false);

    useEffect(() => {
        let mounted = true;
        const checkSession = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!mounted) return;
            if (session && isRecoverySession(session.access_token)) {
                setSessionReady(true);
            }
            setCheckingSession(false);
        };

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (!mounted) return;
            if (event === 'PASSWORD_RECOVERY' || (session && isRecoverySession(session.access_token))) {
                setSessionReady(true);
                setCheckingSession(false);
            }
        });

        void checkSession();

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, [supabase]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const parsed = passwordSchema.safeParse(password);
        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? 'Invalid password.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);

        try {
            const { error: updateError } = await supabase.auth.updateUser({ password });

            if (updateError) {
                setError('Unable to update password. Request a new reset link and try again.');
            } else {
                setSuccess(true);
                useCart.getState().clearLocalCart();
                clearChatThreadCache();
                await supabase.auth.signOut({ scope: 'global' });
                setTimeout(() => {
                    router.push('/login');
                }, 2000);
            }
        } catch {
            setError('Something went wrong. Please try again.');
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
                    {checkingSession ? (
                        <div className="flex items-center gap-3 text-sm text-ink-secondary">
                            <Loader2 className="w-5 h-5 animate-spin text-rose" aria-label="Verifying reset link" />
                            <span>Verifying reset link</span>
                        </div>
                    ) : success ? (
                        <div className="space-y-4">
                            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#EDF7F1] border border-[#C5E5D2] text-[#15633B] text-xs font-medium">
                                <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                Password updated
                            </div>
                            <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-ink">
                                Password reset complete
                            </h1>
                            <p className="text-sm text-ink-secondary leading-relaxed">
                                Your password has been updated. Redirecting you to sign in.
                            </p>
                        </div>
                    ) : !sessionReady ? (
                        <div className="space-y-5">
                            <div className="space-y-2">
                                <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-ink">
                                    Link expired
                                </h1>
                                <p className="text-sm text-ink-secondary leading-relaxed">
                                    This password reset link has expired or was already used. Request a fresh link to continue.
                                </p>
                            </div>
                            <Link
                                href="/forgot-password"
                                className={buttonClass({ variant: 'dark', size: 'lg', fullWidth: true })}
                            >
                                Request new link
                            </Link>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="mb-6">
                                <h1 className="font-serif text-4xl font-semibold tracking-[-0.02em] text-ink">
                                    Set new password
                                </h1>
                                <p className="text-sm text-ink-secondary mt-1.5 leading-relaxed">
                                    Use at least 8 characters with both letters and numbers.
                                </p>
                            </div>

                            <div>
                                <label htmlFor="reset-password" className="block text-sm font-medium text-ink mb-1.5">
                                    New password
                                </label>
                                <div className="relative">
                                    <input
                                        id="reset-password"
                                        type={showPassword ? 'text' : 'password'}
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        required
                                        disabled={loading}
                                        autoComplete="new-password"
                                        placeholder="Enter new password"
                                        className="w-full h-11 pl-3.5 pr-11 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors"
                                    />
                                    <button
                                        type="button"
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        onClick={() => setShowPassword(!showPassword)}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                                    >
                                        {showPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label htmlFor="reset-confirm" className="block text-sm font-medium text-ink mb-1.5">
                                    Confirm password
                                </label>
                                <div className="relative">
                                    <input
                                        id="reset-confirm"
                                        type={showConfirmPassword ? 'text' : 'password'}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        required
                                        disabled={loading}
                                        autoComplete="new-password"
                                        placeholder="Re-enter new password"
                                        className="w-full h-11 pl-3.5 pr-11 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors"
                                    />
                                    <button
                                        type="button"
                                        aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                                    >
                                        {showConfirmPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <div className="p-3 bg-[#FDF1F0] border border-[#F0CBC6] rounded-[10px]" role="alert">
                                    <p className="text-sm text-[#9A2C20]">{error}</p>
                                </div>
                            )}

                            <button
                                type="submit"
                                disabled={loading}
                                className={buttonClass({ variant: 'dark', size: 'lg', fullWidth: true })}
                            >
                                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                                {loading ? 'Updating password' : 'Update password'}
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
