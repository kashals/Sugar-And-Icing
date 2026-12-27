import { createClient } from '@/lib/supabase/client';
import { emailSchema, nameSchema, passwordSchema, phoneSchema, usernameSchema } from '@/lib/validations';
import { getSiteUrl } from '@/lib/config';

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

export async function signInWithOAuth(provider: 'google' | 'facebook'): Promise<void> {
    const redirectTo = typeof window !== 'undefined'
        ? `${window.location.origin}/auth/callback`
        : undefined;

    const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
    });

    if (error) {
        throw new Error('Unable to initialize social login. Please try again.');
    }
}
