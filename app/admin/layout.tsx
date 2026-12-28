import type { ReactNode } from 'react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminShell } from './_components/AdminShell';

export const metadata = {
    title: 'Admin Portal - Sugar & Icing',
    description: 'Manage products, inventory, orders, messages, customers, analytics, and store settings.',
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
    const session = await requireAdminPage();
    const supabase = await createClient();

    const [{ count: pendingOrdersCount }, { data: unreadConvos }] = await Promise.all([
        supabase
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .in('status', ['pending_payment', 'pending', 'paid', 'preparing']),
        supabase
            .from('chat_conversations')
            .select('admin_unread_count')
            .gt('admin_unread_count', 0),
    ]);

    const unreadMessagesCount = (unreadConvos ?? []).reduce(
        (sum, row) => sum + (row.admin_unread_count ?? 0),
        0
    );

    const displayName =
        [session.profile.first_name, session.profile.last_name].filter(Boolean).join(' ').trim() ||
        session.email?.split('@')[0] ||
        'Admin';

    return (
        <AdminShell
            admin={{
                name: displayName,
                email: session.email ?? '',
                avatarUrl: session.profile.avatar_url,
            }}
            pendingOrdersCount={pendingOrdersCount ?? 0}
            unreadMessagesCount={unreadMessagesCount}
        >
            {children}
        </AdminShell>
    );
}
