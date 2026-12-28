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

    const admin = createAdminClient();
    const { data: profile } = await admin
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

    return {
        userId: user.id,
        role: profile?.role === 'admin' ? 'admin' : 'customer',
    };
});
