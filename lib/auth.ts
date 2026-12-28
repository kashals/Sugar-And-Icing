import { createClient } from '@/lib/supabase/client';
import { getSafeRedirectPath } from '@/lib/auth/safeRedirect';
import { emailSchema, nameSchema, passwordSchema, phoneSchema, usernameSchema } from '@/lib/validations';
import { getSiteUrl } from '@/lib/config';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';

const supabase = createClient();

export interface AuthUser {
    id: string;
    email: string;
    created_at: string;
}

export async function signUp(
    email: string,
    password: string,
    firstName: string,
    phone: string,
    username?: string,
    captchaToken?: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
            return { success: false, error: parsedEmail.error.issues[0]?.message ?? 'Please enter a valid email address.' };
        }

        const parsedFirstName = nameSchema.safeParse(firstName);
        if (!parsedFirstName.success) {
            return { success: false, error: parsedFirstName.error.issues[0]?.message ?? 'Please enter a valid first name.' };
        }

        const parsedPhone = phoneSchema.safeParse(phone);
        if (!parsedPhone.success) {
            return { success: false, error: parsedPhone.error.issues[0]?.message ?? 'Please enter a valid phone number.' };
        }

        const parsedPassword = passwordSchema.safeParse(password);
        if (!parsedPassword.success) {
            return { success: false, error: parsedPassword.error.issues[0]?.message ?? 'Password does not meet security requirements.' };
        }

        let cleanUsername: string | undefined;
        if (username && username.trim().length > 0) {
            const parsedUsername = usernameSchema.safeParse(username);
            if (!parsedUsername.success) {
                return { success: false, error: parsedUsername.error.issues[0]?.message ?? 'Invalid username.' };
            }
            cleanUsername = parsedUsername.data;

            const { data: existing, error: existingErr } = await supabase
                .from('profiles')
                .select('id')
                .eq('username', cleanUsername)
                .limit(1)
                .maybeSingle();

            if (!existingErr && existing) {
                return { success: false, error: 'This username is already taken. Choose another one.' };
            }
        }

        const { data: signupData, error: signupError } = await supabase.auth.signUp({
            email: parsedEmail.data,
            password: parsedPassword.data,
            options: {
                emailRedirectTo: `${getSiteUrl()}/profile`,
                captchaToken,
                data: {
                    display_name: parsedFirstName.data,
                    first_name: parsedFirstName.data,
                    ...(cleanUsername ? { username: cleanUsername } : {}),
                    phone: parsedPhone.data,
                },
            },
        });

        if (signupError) {
            if (
                signupError.message.includes('already') ||
                signupError.message.includes('User already registered') ||
                signupError.status === 422
            ) {
                return { success: false, error: 'Unable to create account with this email. Try signing in instead.' };
            }
            if (signupError.message.toLowerCase().includes('password')) {
                return { success: false, error: 'Password does not meet security requirements.' };
            }
            return { success: false, error: 'Failed to create account. Please try again.' };
        }

        if (!signupData?.user) {
            return { success: false, error: 'Account creation failed. Please try again.' };
        }

        if (!signupData.user.identities || signupData.user.identities.length === 0) {
            return { success: false, error: 'Unable to create account with this email. Try signing in instead.' };
        }

        return { success: true };
    } catch {
        return { success: false, error: 'An unexpected error occurred. Please try again.' };
    }
}

export async function signIn(
    email: string,
    password: string,
    captchaToken?: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const parsedEmail = emailSchema.safeParse(email);
        if (!parsedEmail.success) {
            return { success: false, error: 'Please enter a valid email address.' };
        }

        const { data, error } = await supabase.auth.signInWithPassword({
            email: parsedEmail.data,
            password,
            options: {
                captchaToken,
            },
        });

        if (error) {
            if (error.message.toLowerCase().includes('banned')) {
                return { success: false, error: 'This account has been deactivated. Contact support for help.' };
            }
            if (error.message.includes('Email not confirmed')) {
                return { success: false, error: 'Please verify your email before signing in.' };
            }
            if (error.message.toLowerCase().includes('rate limit')) {
                return { success: false, error: 'Too many login attempts. Please wait a few minutes and try again.' };
            }
            return { success: false, error: 'Incorrect email or password.' };
        }

        if (!data.user) {
            return { success: false, error: 'Incorrect email or password.' };
        }

        return { success: true };
    } catch {
        return { success: false, error: 'An unexpected error occurred. Please try again.' };
    }
}

export async function signOut(): Promise<void> {
    useCart.getState().clearLocalCart();
    clearChatThreadCache();
    const { error } = await supabase.auth.signOut();
    if (error) {
        throw new Error('Failed to sign out. Please try again.');
    }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;
    return {
        id: user.id,
        email: user.email ?? '',
        created_at: user.created_at,
    };
}

export function onAuthStateChange(callback: (user: AuthUser | null) => void) {
    return supabase.auth.onAuthStateChange((_event, session) => {
        if (session?.user) {
            callback({
                id: session.user.id,
                email: session.user.email ?? '',
                created_at: session.user.created_at,
            });
        } else {
            callback(null);
        }
    });
}

export async function getEnabledOAuthProviders(): Promise<{ google: boolean; facebook: boolean }> {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!supabaseUrl || !anonKey) {
        return { google: true, facebook: true };
    }
    try {
        const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
            headers: { apikey: anonKey },
            cache: 'no-store',
        });
        if (!res.ok) return { google: true, facebook: true };
        const data = (await res.json()) as { external?: Record<string, boolean> };
        return {
            google: Boolean(data.external?.google),
            facebook: Boolean(data.external?.facebook),
        };
    } catch {
        return { google: true, facebook: true };
    }
}

export async function signInWithOAuth(
    provider: 'google' | 'facebook',
    redirectPath = '/profile'
): Promise<void> {
    const enabled = await getEnabledOAuthProviders();
    const providerLabel = provider === 'google' ? 'Google' : 'Facebook';
    if (!enabled[provider]) {
        throw new Error(
            `${providerLabel} sign-in is currently unavailable. Please sign in with email.`
        );
    }

    const safeNext = getSafeRedirectPath(redirectPath, '/profile');

    let redirectTo: string | undefined;
    if (typeof window !== 'undefined') {
        const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
        document.cookie = `sai_oauth_next=${encodeURIComponent(safeNext)}; Path=/; Max-Age=600; SameSite=Lax${secureFlag}`;
        redirectTo = `${window.location.origin}/auth/callback`;
    }

    const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
    });

    if (error) {
        if (typeof window !== 'undefined') {
            const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
            document.cookie = `sai_oauth_next=; Path=/; Max-Age=0; SameSite=Lax${secureFlag}`;
        }
        throw new Error(`Unable to start ${providerLabel} sign-in. Please try again.`);
    }
}
