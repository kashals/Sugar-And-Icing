'use client';

import Link from 'next/link';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { IconBrandFacebookFilled } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { signIn, signInWithOAuth } from '@/lib/auth';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';
import TurnstileWidget from '@/app/components/TurnstileWidget';
import { buttonClass } from '@/app/components/ui/Button';

const LOGIN_ERROR_MESSAGES: Record<string, string> = {
    oauth_cancelled: 'Sign-in was cancelled. You can try again anytime.',
    oauth_failed: 'Unable to sign in with that provider. Please try again or use email.',
    link_expired: 'Your sign-in link has expired. Please try again.',
    deactivated: 'This account has been deactivated. Contact support for help.',
    unauthorized: 'Please sign in with an authorized account.',
    session_expired: 'Your session expired. Please sign in again.',
    'auth-error': 'Unable to complete sign-in. Please try again.',
};

interface SignInFormProps {
    setErrors: (errors: { [key: string]: string }) => void;
    errors: { [key: string]: string };
}

export default function SignInForm({ setErrors, errors }: SignInFormProps) {
    const searchParams = useSearchParams();
    const rawRedirect = searchParams.get('redirect') ?? searchParams.get('next');
    const redirectPath = getSafeRedirectPath(rawRedirect, '/profile');
    const urlError = searchParams.get('error');
    const [loading, setLoading] = useState(false);
    const [oauthLoading, setOauthLoading] = useState<'google' | 'facebook' | null>(null);
    const [signInEmail, setSignInEmail] = useState('');
    const [signInPassword, setSignInPassword] = useState('');
    const [showSignInPassword, setShowSignInPassword] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

    useEffect(() => {
        if (!urlError) return;
        setErrors({
            general:
                LOGIN_ERROR_MESSAGES[urlError] ??
                'Unable to complete sign-in. Please try again.',
        });
    }, [urlError, setErrors]);

    const handleOAuthSignIn = async (provider: 'google' | 'facebook') => {
        setErrors({});
        setOauthLoading(provider);
        try {
            await signInWithOAuth(provider, redirectPath);
        } catch (err) {
            setErrors({
                general:
                    err instanceof Error
                        ? err.message
                        : `Failed to initialize ${provider === 'google' ? 'Google' : 'Facebook'} sign-in.`,
            });
            setOauthLoading(null);
        }
    };

    const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLoading(true);
        setErrors({});

        const formData = new FormData(e.currentTarget);
        const email = String(formData.get('email') ?? signInEmail);
        const password = String(formData.get('password') ?? signInPassword);

        if (!email || !password) {
            setErrors({ general: 'Enter both email and password.' });
            setLoading(false);
            return;
        }

        try {
            const result = await signIn(email, password, turnstileToken ?? undefined);

            if (!result.success) {
                setErrors({ general: result.error ?? 'Failed to sign in.' });
                if (window.turnstile) {
                    window.turnstile.reset();
                }
                setTurnstileToken(null);
                return;
            }

            const supabase = createClient();
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                await useCart.getState().mergeLocalCart(user.id);
            }

            window.location.assign(redirectPath);
        } catch {
            setErrors({ general: 'Unable to sign in right now. Please try again.' });
            if (window.turnstile) {
                window.turnstile.reset();
            }
            setTurnstileToken(null);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSignIn} className="space-y-4">
            <div className="mb-6">
                <h1 className="font-serif text-4xl font-medium tracking-[-0.02em] text-ink">
                    Sign in
                </h1>
                <p className="text-sm text-ink-secondary mt-1.5">
                    Access your orders, saved addresses, and reminders.
                </p>
            </div>

            <div>
                <label htmlFor="signin-email" className="block text-sm font-medium text-ink mb-1.5">
                    Email
                </label>
                <input
                    id="signin-email"
                    name="email"
                    type="email"
                    spellCheck={false}
                    placeholder="you@example.com"
                    value={signInEmail}
                    onChange={(e) => setSignInEmail(e.target.value)}
                    required
                    disabled={loading}
                    autoComplete="email"
                    className="w-full h-11 rounded-[10px] border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors"
                />
            </div>

            <div>
                <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="signin-password" className="block text-sm font-medium text-ink">
                        Password
                    </label>
                    <Link
                        href="/forgot-password"
                        className="text-xs font-medium text-rose hover:text-rose-hover hover:underline"
                    >
                        Forgot password?
                    </Link>
                </div>
                <div className="relative">
                    <input
                        id="signin-password"
                        name="password"
                        type={showSignInPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        value={signInPassword}
                        onChange={(e) => setSignInPassword(e.target.value)}
                        required
                        disabled={loading}
                        autoComplete="current-password"
                        className="w-full h-11 rounded-[10px] border border-border-strong bg-surface pl-3.5 pr-11 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors"
                    />
                    <button
                        type="button"
                        aria-label={showSignInPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowSignInPassword(!showSignInPassword)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                    >
                        {showSignInPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                    </button>
                </div>
            </div>

            <div className="w-full pt-1">
                <TurnstileWidget
                    onVerify={(token) => {
                        setTurnstileToken(token);
                        if (errors.general?.includes('timeout-or-duplicate')) {
                            setErrors({});
                        }
                    }}
                    onExpire={() => setTurnstileToken(null)}
                    retry="auto"
                    theme="light"
                />
            </div>

            {errors.general && (
                <div className="p-3 bg-[#FDF1F0] border border-[#F0CBC6] rounded-[10px] text-sm text-[#9A2C20]" role="alert">
                    {errors.general}
                </div>
            )}

            <button
                type="submit"
                disabled={loading || !turnstileToken}
                className={buttonClass({ variant: 'dark', size: 'lg', fullWidth: true })}
            >
                {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Signing in' : 'Sign in'}
            </button>

            <div className="relative py-2">
                <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-hairline" />
                </div>
                <div className="relative flex justify-center text-xs">
                    <span className="px-3 bg-canvas text-ink-muted font-medium">Or continue with</span>
                </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <button
                    type="button"
                    aria-label="Sign in with Google"
                    disabled={loading || oauthLoading !== null}
                    onClick={() => void handleOAuthSignIn('google')}
                    className={buttonClass({ variant: 'secondary', size: 'md', fullWidth: true })}
                >
                    {oauthLoading === 'google' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                        </svg>
                    )}
                    Google
                </button>
                <button
                    type="button"
                    aria-label="Sign in with Facebook"
                    disabled={loading || oauthLoading !== null}
                    onClick={() => void handleOAuthSignIn('facebook')}
                    className={buttonClass({ variant: 'secondary', size: 'md', fullWidth: true })}
                >
                    {oauthLoading === 'facebook' ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                        <IconBrandFacebookFilled className="w-4 h-4 text-[#1877F2]" aria-hidden="true" />
                    )}
                    Facebook
                </button>
            </div>
        </form>
    );
}
