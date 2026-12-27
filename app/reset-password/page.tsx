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
            <div className="min-h-screen flex items-center justify-center px-4 bg-sai-white">
                <Loader2 className="w-8 h-8 animate-spin text-sai-pink" aria-label="Verifying reset link" />
            </div>
        );
    }

    if (success) {
        return (
            <div className="min-h-screen flex items-center justify-center px-4 bg-sai-white">
                <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-8 border border-neutral-200 text-center">
                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Check className="w-8 h-8 text-emerald-700" aria-hidden="true" />
                    </div>
                    <h1 className="text-2xl font-bold text-sai-charcoal mb-2">Password Reset</h1>
                    <p className="text-neutral-600 mb-2">Your password has been updated.</p>
                    <p className="text-sm text-neutral-500">Redirecting to sign in...</p>
                </div>
            </div>
        );
    }

    if (!sessionReady) {
        return (
            <div className="min-h-screen flex items-center justify-center px-4 bg-sai-white">
                <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-8 border border-neutral-200 text-center">
                    <AlertCircle className="w-12 h-12 text-amber-600 mx-auto mb-4" aria-hidden="true" />
                    <h1 className="text-2xl font-bold text-sai-charcoal mb-2">Invalid or Expired Link</h1>
                    <p className="text-neutral-600 mb-6">
                        This password reset link has expired or was already used.
                    </p>
                    <Link
                        href="/forgot-password"
                        className="inline-flex items-center justify-center min-h-[44px] px-6 py-3 bg-sai-charcoal text-white rounded-xl font-medium hover:bg-black transition-colors"
                    >
                        Request New Link
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen flex items-center justify-center px-4 bg-sai-white">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-sm p-8 border border-neutral-200">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-12 h-12 bg-sai-pink-light rounded-full flex items-center justify-center">
                        <Lock className="w-6 h-6 text-sai-pink-dark" aria-hidden="true" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-sai-charcoal">Set New Password</h1>
                        <p className="text-neutral-600 text-sm">Minimum 8 characters with a letter and number.</p>
                    </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label htmlFor="reset-password" className="block text-sm font-medium text-neutral-700 mb-1">
                            New Password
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
                                className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark outline-none transition-all pr-12"
                            />
                            <button
                                type="button"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-neutral-800"
                            >
                                {showPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="reset-confirm" className="block text-sm font-medium text-neutral-700 mb-1">
                            Confirm Password
                        </label>
                        <div className="relative">
                            <input
                                id="reset-confirm"
                                type={showConfirmPassword ? 'text' : 'password'}
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                required
                                autoComplete="new-password"
                                placeholder="Confirm new password"
                                className="w-full min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark outline-none transition-all pr-12"
                            />
                            <button
                                type="button"
                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-neutral-800"
                            >
                                {showConfirmPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                            </button>
                        </div>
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
                                Updating...
                            </>
                        ) : (
                            'Update Password'
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
