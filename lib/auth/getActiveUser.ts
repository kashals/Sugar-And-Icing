import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface ActiveUserContext {
    user: User;
    role: string;
    isAdmin: boolean;
}

export async function getActiveUser(): Promise<ActiveUserContext | null> {
    const supabase = await createClient();
    const {
        data: { user },
        error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) return null;

    const bannedUntil = (user as { banned_until?: string | null }).banned_until;
    if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
        return null;
    }

    const admin = createAdminClient();
    const { data: profile, error: profileError } = await admin
        .from('profiles')
        .select('role, deactivated_at')
        .eq('id', user.id)
        .maybeSingle();

    if (profileError || !profile || profile.deactivated_at) {
        return null;
    }

    const role = (profile.role ?? 'customer').toLowerCase();
    return {
        user,
        role,
        isAdmin: role === 'admin',
    };
}
