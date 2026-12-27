import type { User } from '@supabase/supabase-js';
import type { UserProfile } from '@/lib/services/authService';
import type { Order } from '@/types';
import InboxTrigger from '../../components/InboxTrigger';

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
        metaFirstName || profile?.first_name || user?.email?.split('@')[0] || 'Guest';

    const activeOrdersCount = orders.filter((o) =>
        ['pending_payment', 'paid', 'processing', 'preparing', 'shipped', 'ready_to_pickup', 'out_for_delivery'].includes(
            o.status
        )
    ).length;

    const memberSince = user?.created_at
        ? new Date(user.created_at).getFullYear()
        : new Date().getFullYear();

    return (
        <div className="max-w-7xl mx-auto px-6 pb-6 relative">
            <div className="flex flex-col md:flex-row items-start justify-between text-left">
                <div className="flex-1 w-full">
                    <h1 className="text-4xl md:text-5xl font-bold text-sai-charcoal mb-2">
                        Hey, {firstName}!
                    </h1>
                    <p className="text-lg md:text-xl text-sai-charcoal/80">
                        Your bakery account and order history.
                    </p>
                    <p className="mt-4 text-sai-charcoal/70 max-w-2xl text-left">
                        Manage saved addresses, upcoming occasion reminders, and recent orders.
                    </p>
                </div>
                <div className="absolute top-0 right-6 md:hidden">
                    <InboxTrigger
                        userId={user?.id}
                        className="w-10 h-10 bg-white rounded-full shadow-sm flex items-center justify-center border border-neutral-100"
                    />
                </div>
            </div>

            <div className="flex gap-3 mt-6 md:mt-4 justify-center md:justify-start">
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-pink-50 border border-pink-200 rounded-full">
                    <span className="text-sm font-medium text-sai-charcoal">Active Orders</span>
                    <span className="text-sm font-bold text-sai-pink-dark">{activeOrdersCount}</span>
                </div>
                <div className="inline-flex items-center gap-2 px-4 py-2 bg-neutral-50 border border-neutral-200 rounded-full">
                    <span className="text-sm font-medium text-sai-charcoal">Member Since {memberSince}</span>
                </div>
            </div>
        </div>
    );
}
