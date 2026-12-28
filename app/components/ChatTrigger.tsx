'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useCallback, useEffect, useId, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

interface ChatTriggerProps {
    userId?: string;
    className?: string;
}

export default function ChatTrigger({ userId: propUserId, className = '' }: ChatTriggerProps) {
    const pathname = usePathname();
    const instanceId = useId();
    const [resolvedUserId, setResolvedUserId] = useState<string | null>(propUserId ?? null);
    const [unreadCount, setUnreadCount] = useState(0);

    const activeUserId = propUserId !== undefined ? propUserId || null : resolvedUserId;
    const isActive = Boolean(pathname?.startsWith('/messages'));

    useEffect(() => {
        if (propUserId !== undefined) return;
        const supabase = createClient();
        let active = true;

        void supabase.auth.getSession().then(({ data: { session } }) => {
            if (active) setResolvedUserId(session?.user?.id ?? null);
        });

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            if (active) setResolvedUserId(session?.user?.id ?? null);
        });

        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, [propUserId]);

    const fetchUnreadCount = useCallback(async (uid: string | null) => {
        if (!uid) {
            setUnreadCount(0);
            return;
        }
        const supabase = createClient();
        const { data } = await supabase
            .from('chat_conversations')
            .select('customer_unread_count')
            .eq('customer_id', uid)
            .gt('customer_unread_count', 0);

        const total = (data ?? []).reduce(
            (sum, row) => sum + (row.customer_unread_count ?? 0),
            0
        );
        setUnreadCount(total);
    }, []);

    useEffect(() => {
        let active = true;
        const refresh = () => {
            if (active) void fetchUnreadCount(activeUserId);
        };

        refresh();
        window.addEventListener('chat-unread-updated', refresh);
        window.addEventListener('notifications-updated', refresh);

        if (!activeUserId) {
            return () => {
                active = false;
                window.removeEventListener('chat-unread-updated', refresh);
                window.removeEventListener('notifications-updated', refresh);
            };
        }

        const supabase = createClient();
        const channel = supabase
            .channel(`chat-trigger-${activeUserId}-${instanceId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'chat_conversations',
                    filter: `customer_id=eq.${activeUserId}`,
                },
                refresh
            )
            .subscribe();

        return () => {
            active = false;
            window.removeEventListener('chat-unread-updated', refresh);
            window.removeEventListener('notifications-updated', refresh);
            void supabase.removeChannel(channel);
        };
    }, [activeUserId, fetchUnreadCount, instanceId]);

    return (
        <Link
            href="/messages"
            aria-label={unreadCount > 0 ? `Messages (${unreadCount} unread)` : 'Messages'}
            className={cn(
                'relative inline-flex items-center justify-center w-9 h-9 rounded-[10px] transition-colors',
                isActive
                    ? 'bg-blush text-rose'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle',
                className
            )}
        >
            <MessageCircle className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
            {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-rose text-surface text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                </span>
            )}
        </Link>
    );
}
