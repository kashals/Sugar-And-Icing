import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export interface AdminProfileSummary {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    avatar_url: string | null;
    role: string;
}

export interface AdminSession {
    userId: string;
    email: string | null;
    profile: AdminProfileSummary;
}

export const getAdminSession = cache(async (): Promise<{ status: 'ok'; session: AdminSession } | { status: 'unauthenticated' } | { status: 'forbidden' }> => {
    if (typeof window !== 'undefined') {
        throw new Error('Admin session check must run on the server.');
    }

    const supabase = await createClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
        return { status: 'unauthenticated' };
    }

    const bannedUntil = (user as { banned_until?: string | null }).banned_until;
    if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
        return { status: 'forbidden' };
    }

    const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('id, first_name, last_name, email, avatar_url, role, deactivated_at')
        .eq('id', user.id)
        .single();

    if (profileError || !profile || profile.role !== 'admin' || profile.deactivated_at) {
        return { status: 'forbidden' };
    }

    return {
        status: 'ok',
        session: {
            userId: user.id,
            email: user.email ?? profile.email ?? null,
            profile: {
                id: profile.id,
                first_name: profile.first_name,
                last_name: profile.last_name,
                email: profile.email ?? user.email ?? null,
                avatar_url: profile.avatar_url,
                role: profile.role,
            },
        },
    };
});

export async function requireAdminPage(): Promise<AdminSession> {
    const result = await getAdminSession();
    if (result.status === 'unauthenticated') {
        redirect('/login?redirect=/admin');
    }
    if (result.status === 'forbidden') {
        redirect('/?error=unauthorized');
    }
    return result.session;
}

export async function requireAdminAction(): Promise<AdminSession> {
    const result = await getAdminSession();
    if (result.status !== 'ok') {
        throw new Error('Unauthorized: Admin access required.');
    }
    return result.session;
}
