'use client';

import Link from 'next/link';
import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface InboxTriggerProps {
    userId?: string;
    className?: string;
}

export default function InboxTrigger({ userId, className = '' }: InboxTriggerProps) {
    const [unreadCount, setUnreadCount] = useState(0);

    useEffect(() => {
        if (!userId) return;

        const supabase = createClient();
        let active = true;

        const fetchUnread = async () => {
            const { count } = await supabase
                .from('notifications')
                .select('id', { count: 'exact', head: true })
                .eq('user_id', userId)
                .eq('read', false);
            if (active) setUnreadCount(count ?? 0);
        };

        void fetchUnread();

        const handleNotificationUpdate = () => {
            void fetchUnread();
        };
        window.addEventListener('notifications-updated', handleNotificationUpdate);

        return () => {
            active = false;
            window.removeEventListener('notifications-updated', handleNotificationUpdate);
        };
    }, [userId]);

    const visibleCount = userId ? unreadCount : 0;

    return (
        <Link href="/inbox" className={`relative group p-1 ${className}`} aria-label="Open inbox">
            <Bell className="w-5 h-5 text-sai-charcoal group-hover:text-sai-pink-dark transition-colors" strokeWidth={2} aria-hidden="true" />
            {visibleCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-sai-pink-dark text-white text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center shadow-sm border border-white">
                    {visibleCount > 9 ? '9+' : visibleCount}
                </span>
            )}
        </Link>
    );
}
