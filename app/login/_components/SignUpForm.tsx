'use client';

import { Eye, EyeOff, ChevronDown, Loader2 } from 'lucide-react';
import { IconBrandFacebookFilled } from '@tabler/icons-react';
import { useState } from 'react';
import { signUp, signInWithOAuth } from '@/lib/auth';
import { emailSchema, nameSchema, passwordSchema, usernameSchema } from '@/lib/validations';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import TurnstileWidget from '@/app/components/TurnstileWidget';
import { buttonClass } from '@/app/components/ui/Button';

interface SignUpFormProps {
    setErrors: (errors: { [key: string]: string }) => void;
    errors: { [key: string]: string };
    onSuccess: (email: string) => void;
}

export default function SignUpForm({ setErrors, errors, onSuccess }: SignUpFormProps) {
    const [loading, setLoading] = useState(false);
    const [oauthLoading, setOauthLoading] = useState<'google' | 'facebook' | null>(null);
    const [signUpEmail, setSignUpEmail] = useState('');
    const [signUpPassword, setSignUpPassword] = useState('');
    const [signUpConfirmPassword, setSignUpConfirmPassword] = useState('');
    const [signUpFirstName, setSignUpFirstName] = useState('');
    const [signUpUsername, setSignUpUsername] = useState('');
    const [signUpPhone, setSignUpPhone] = useState('');
    const [countryCode, setCountryCode] = useState('+60');
    const [showSignUpPassword, setShowSignUpPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

    const calculatePasswordStrength = (password: string) => {
        if (!password) return { level: 'empty', label: '', color: '#E4DDD5', bars: 0 };

        let score = 0;
        if (password.length >= 8) score += 1;
        if (password.length >= 12) score += 1;
        if (/[A-Z]/.test(password)) score += 1;
        if (/[a-z]/.test(password)) score += 1;
        if (/[0-9]/.test(password)) score += 1;
        if (/[^A-Za-z0-9]/.test(password)) score += 1;

        if (score <= 2) return { level: 'weak', label: 'Weak', color: '#B42318', bars: 1 };
        if (score <= 4) return { level: 'medium', label: 'Fair', color: '#B56B09', bars: 2 };
        return { level: 'strong', label: 'Strong', color: '#15633B', bars: 4 };
    };

    const passwordStrength = calculatePasswordStrength(signUpPassword);

    const handleSignUp = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrors({});

        const newErrors: { [key: string]: string } = {};

        const firstNameCheck = nameSchema.safeParse(signUpFirstName);
        if (!firstNameCheck.success) newErrors.firstName = firstNameCheck.error.issues[0]?.message ?? 'Invalid first name.';

        if (!signUpPhone.trim() || signUpPhone.length < 9) {
            newErrors.phone = 'Phone number must be at least 9 digits.';
        }

        const emailCheck = emailSchema.safeParse(signUpEmail);
        if (!emailCheck.success) newErrors.email = emailCheck.error.issues[0]?.message ?? 'Invalid email.';

        const passwordCheck = passwordSchema.safeParse(signUpPassword);
        if (!passwordCheck.success) newErrors.password = passwordCheck.error.issues[0]?.message ?? 'Invalid password.';

        if (signUpPassword !== signUpConfirmPassword) {
            newErrors.confirmPassword = 'Passwords do not match.';
        }

        const usernameCheck = usernameSchema.safeParse(signUpUsername);
        if (!usernameCheck.success) {
            newErrors.username = usernameCheck.error.issues[0]?.message ?? 'Invalid username.';
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        setLoading(true);

        try {
            const fullPhone = `${countryCode}${signUpPhone}`;
            const result = await signUp(
                signUpEmail,
                signUpPassword,
                signUpFirstName,
                fullPhone,
                signUpUsername.trim().toLowerCase(),
                turnstileToken ?? undefined
            );

            if (!result.success) {
                setErrors({ general: result.error ?? 'Failed to sign up.' });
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

            onSuccess(signUpEmail);
        } catch {
            setErrors({ general: 'Failed to create account. Please try again.' });
            if (window.turnstile) {
                window.turnstile.reset();
            }
            setTurnstileToken(null);
        } finally {
            setLoading(false);
        }
    };

    const inputClass =
        'w-full h-10 rounded-[10px] border border-border-strong bg-surface px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors';

    return (
        <form onSubmit={handleSignUp} className="space-y-2.5">
            <div className="mb-3.5">
                <h1 className="font-serif text-4xl font-medium tracking-[-0.02em] text-ink">
                    Create account
                </h1>
                <p className="text-sm text-ink-secondary mt-1.5">
                    Save delivery addresses, track orders, and store cake reminders.
                </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                    <label htmlFor="signup-username" className="block text-sm font-medium text-ink mb-1">
                        Username
                    </label>
                    <input
                        id="signup-username"
                        type="text"
                        spellCheck={false}
                        placeholder="Choose a username"
                        value={signUpUsername}
                        onChange={(e) => setSignUpUsername(e.target.value)}
                        required
                        disabled={loading}
                        autoComplete="username"
                        className={inputClass}
                    />
                    {errors.username && <p className="text-xs text-[#9A2C20] mt-1">{errors.username}</p>}
                </div>

                <div>
                    <label htmlFor="signup-firstname" className="block text-sm font-medium text-ink mb-1">
                        First name
                    </label>
                    <input
                        id="signup-firstname"
                        type="text"
                        placeholder="Your first name"
                        value={signUpFirstName}
                        onChange={(e) => setSignUpFirstName(e.target.value)}
                        required
                        disabled={loading}
                        autoComplete="given-name"
                        className={inputClass}
                    />
                    {errors.firstName && <p className="text-xs text-[#9A2C20] mt-1">{errors.firstName}</p>}
                </div>
            </div>

            <div>
                <label htmlFor="signup-phone" className="block text-sm font-medium text-ink mb-1">
                    Phone number
                </label>
                <div className="flex gap-2">
                    <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                aria-label="Select country code"
                                className="h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink inline-flex items-center gap-1.5 shrink-0 hover:bg-subtle transition-colors tabular-nums"
                            >
                                <span>{countryCode === '+60' ? 'MY +60' : 'IN +91'}</span>
                                <ChevronDown className="w-3.5 h-3.5 text-ink-muted" aria-hidden="true" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent className="bg-surface border border-hairline rounded-xl p-1">
                            <DropdownMenuItem onSelect={() => setCountryCode('+60')} className="cursor-pointer rounded-lg text-sm">
                                MY +60 (Malaysia)
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => setCountryCode('+91')} className="cursor-pointer rounded-lg text-sm">
                                IN +91 (India)
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <input
                        id="signup-phone"
                        type="tel"
                        inputMode="numeric"
                        placeholder="123456789"
                        value={signUpPhone}
                        onChange={(e) => setSignUpPhone(e.target.value.replace(/\D/g, ''))}
                        required
                        disabled={loading}
                        autoComplete="tel-national"
                        className={inputClass}
                    />
                </div>
                {errors.phone && <p className="text-xs text-[#9A2C20] mt-1">{errors.phone}</p>}
            </div>

            <div>
                <label htmlFor="signup-email" className="block text-sm font-medium text-ink mb-1">
                    Email
                </label>
                <input
                    id="signup-email"
                    type="email"
                    spellCheck={false}
                    placeholder="you@example.com"
                    value={signUpEmail}
                    onChange={(e) => setSignUpEmail(e.target.value)}
                    required
                    disabled={loading}
                    autoComplete="email"
                    className={inputClass}
                />
                {errors.email && <p className="text-xs text-[#9A2C20] mt-1">{errors.email}</p>}
            </div>

            <div>
                <label htmlFor="signup-password" className="block text-sm font-medium text-ink mb-1">
                    Password
                </label>
                <div className="relative">
                    <input
                        id="signup-password"
                        type={showSignUpPassword ? 'text' : 'password'}
                        placeholder="Min 8 chars, letter and number"
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        required
                        minLength={8}
                        disabled={loading}
                        autoComplete="new-password"
                        className={`${inputClass} pr-11`}
                    />
                    <button
                        type="button"
                        aria-label={showSignUpPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowSignUpPassword(!showSignUpPassword)}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                    >
                        {showSignUpPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                    </button>
                </div>
                {signUpPassword && (
                    <div className="flex items-center gap-2 mt-2">
                        <div className="flex-1 grid grid-cols-4 gap-1 h-1.5">
                            {[1, 2, 3, 4].map((bar) => (
                                <span
                                    key={bar}
                                    className="rounded-full transition-colors"
                                    style={{
                                        backgroundColor:
                                            bar <= passwordStrength.bars ? passwordStrength.color : '#EAE4DE',
                                    }}
                                />
                            ))}
                        </div>
                        <span className="text-xs font-medium min-w-[44px] text-right" style={{ color: passwordStrength.color }}>
                            {passwordStrength.label}
                        </span>
                    </div>
                )}
                {errors.password && <p className="text-xs text-[#9A2C20] mt-1">{errors.password}</p>}
            </div>

            <div>
                <label htmlFor="signup-confirm-password" className="block text-sm font-medium text-ink mb-1">
                    Confirm password
                </label>
                <div className="relative">
                    <input
                        id="signup-confirm-password"
                        type={showConfirmPassword ? 'text' : 'password'}
                        placeholder="Re-enter your password"
                        value={signUpConfirmPassword}
                        onChange={(e) => setSignUpConfirmPassword(e.target.value)}
                        required
                        disabled={loading}
                        autoComplete="new-password"
                        className={`${inputClass} pr-11`}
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
                {errors.confirmPassword && <p className="text-xs text-[#9A2C20] mt-1">{errors.confirmPassword}</p>}
            </div>

            <div className="w-full pt-1">
                <TurnstileWidget
                    onVerify={(token) => {
                        setTurnstileToken(token);
                        if (errors.general?.includes('timeout-or-duplicate')) {
                            const nextErrors = { ...errors };
                            delete nextErrors.general;
                            setErrors(nextErrors);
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
                {loading ? 'Creating account' : 'Create account'}
            </button>

            <div className="relative py-1">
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
                    aria-label="Sign up with Google"
                    disabled={loading || oauthLoading !== null}
                    onClick={async () => {
                        setErrors({});
                        setOauthLoading('google');
                        try {
                            await signInWithOAuth('google');
                        } catch (err) {
                            setErrors({
                                general:
                                    err instanceof Error
                                        ? err.message
                                        : 'Failed to initialize Google sign-in.',
                            });
                            setOauthLoading(null);
                        }
                    }}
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
                    aria-label="Sign up with Facebook"
                    disabled={loading || oauthLoading !== null}
                    onClick={async () => {
                        setErrors({});
                        setOauthLoading('facebook');
                        try {
                            await signInWithOAuth('facebook');
                        } catch (err) {
                            setErrors({
                                general:
                                    err instanceof Error
                                        ? err.message
                                        : 'Failed to initialize Facebook sign-in.',
                            });
                            setOauthLoading(null);
                        }
                    }}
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
