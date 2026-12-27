'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff, Lock, Check, Loader2, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { passwordSchema } from '@/lib/validations';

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
            if (session) {
                setSessionReady(true);
            }
            setCheckingSession(false);
        };

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (!mounted) return;
            if (event === 'PASSWORD_RECOVERY') {
                setSessionReady(true);
                setCheckingSession(false);
            }
        });

        checkSession();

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
                setTimeout(async () => {
                    await supabase.auth.signOut({ scope: 'global' });
                    router.push('/login');
                }, 2000);
            }
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    if (checkingSession) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center px-5 bg-canvas">
                <Loader2 className="w-7 h-7 animate-spin text-rose" aria-label="Verifying reset link" />
            </div>
        );
    }

    if (success) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center px-5 bg-canvas">
                <div className="w-full max-w-md bg-surface rounded-[20px] p-8 border border-hairline text-center space-y-3">
                    <div className="w-12 h-12 bg-[#EDF7F1] rounded-xl flex items-center justify-center mx-auto">
                        <Check className="w-6 h-6 text-[#15633B]" strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <h1 className="text-3xl font-serif font-medium text-ink">Password updated</h1>
                    <p className="text-sm text-ink-secondary">Your password has been reset.</p>
                    <p className="text-xs text-ink-muted">Redirecting to sign in…</p>
                </div>
            </div>
        );
    }

    if (!sessionReady) {
        return (
            <div className="min-h-[80vh] flex items-center justify-center px-5 bg-canvas">
                <div className="w-full max-w-md bg-surface rounded-[20px] p-8 border border-hairline text-center space-y-4">
                    <AlertCircle className="w-10 h-10 text-[#8F5109] mx-auto" strokeWidth={1.6} aria-hidden="true" />
                    <h1 className="text-3xl font-serif font-medium text-ink">Link expired</h1>
                    <p className="text-sm text-ink-secondary leading-relaxed">
                        This password reset link has expired or was already used.
                    </p>
                    <Link
                        href="/forgot-password"
                        className="inline-flex items-center justify-center min-h-[44px] px-6 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors"
                    >
                        Request new link
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-[80vh] flex items-center justify-center px-5 py-16 bg-canvas">
            <div className="w-full max-w-md bg-surface rounded-[20px] p-8 border border-hairline">
                <div className="flex items-center gap-3.5 mb-6">
                    <div className="w-11 h-11 bg-blush rounded-xl flex items-center justify-center shrink-0">
                        <Lock className="w-5 h-5 text-rose" strokeWidth={1.6} aria-hidden="true" />
                    </div>
                    <div>
                        <h1 className="text-3xl font-serif font-medium text-ink">Set new password</h1>
                        <p className="text-ink-secondary text-sm">Minimum 8 characters with a letter and number.</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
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
                                autoComplete="new-password"
                                placeholder="Enter new password"
                                className="w-full h-11 pl-3.5 pr-11 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors"
                            />
                            <button
                                type="button"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink"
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
                                autoComplete="new-password"
                                placeholder="Re-enter new password"
                                className="w-full h-11 pl-3.5 pr-11 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors"
                            />
                            <button
                                type="button"
                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink"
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
                        className="w-full min-h-[46px] px-4 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                Updating…
                            </>
                        ) : (
                            'Update password'
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
