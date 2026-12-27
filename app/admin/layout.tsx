import type { ReactNode } from 'react';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminShell } from './_components/AdminShell';

export const metadata = {
    title: 'Admin Portal - Sugar & Icing',
    description: 'Manage products, inventory, orders, customers, analytics, and store settings.',
};

export default async function AdminLayout({ children }: { children: ReactNode }) {
    const session = await requireAdminPage();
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
        >
            {children}
        </AdminShell>
    );
}
