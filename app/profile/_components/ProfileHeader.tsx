import type { User } from '@supabase/supabase-js';
import type { UserProfile } from '@/lib/services/authService';
import type { Order } from '@/types';

interface ProfileHeaderProps {
    user: User | null;
    profile: UserProfile | null;
    orders?: Order[];
}

export default function ProfileHeader({ user, profile, orders = [] }: ProfileHeaderProps) {
    const metaFirstName =
        typeof user?.user_metadata?.first_name === 'string'
            ? user.user_metadata.first_name
            : '';
    const firstName =
        metaFirstName || profile?.first_name || user?.email?.split('@')[0] || 'Account';

    const activeOrdersCount = orders.filter((o) =>
        ['pending_payment', 'paid', 'processing', 'preparing', 'shipped', 'ready_to_pickup', 'out_for_delivery'].includes(
            o.status
        )
    ).length;

    const memberSince = user?.created_at
        ? new Date(user.created_at).getFullYear()
        : new Date().getFullYear();

    return (
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-6 relative">
            <div className="min-w-0">
                <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
                    {firstName}
                </h1>
                <p className="text-sm sm:text-base text-ink-secondary mt-2 max-w-xl">
                    Manage saved delivery addresses, occasion reminders, and recent bakery orders.
                </p>
            </div>

            <div className="flex flex-wrap gap-3 mt-5">
                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-blush border border-blush-border rounded-[10px] text-xs">
                    <span className="font-medium text-ink-secondary">Active orders</span>
                    <span className="font-semibold text-rose tabular-nums">{activeOrdersCount}</span>
                </div>
                <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-surface border border-hairline rounded-[10px] text-xs">
                    <span className="font-medium text-ink-secondary">Member since</span>
                    <span className="font-semibold text-ink tabular-nums">{memberSince}</span>
                </div>
            </div>
        </div>
    );
}
