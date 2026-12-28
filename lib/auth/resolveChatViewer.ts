import { cache } from 'react';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export interface ChatViewer {
    userId: string;
    role: 'customer' | 'admin';
}

export const resolveChatViewer = cache(async (): Promise<ChatViewer | null> => {
    const supabase = await createClient();
    const {
        data: { user },
        error,
    } = await supabase.auth.getUser();

    if (error || !user) {
        return null;
    }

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

    return {
        userId: user.id,
        role: profile.role === 'admin' ? 'admin' : 'customer',
    };
});
