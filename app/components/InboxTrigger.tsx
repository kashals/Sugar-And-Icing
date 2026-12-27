'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, CheckCheck, Info, ShoppingBag, Tag } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface NotificationPreview {
    id: string;
    title: string;
    message: string;
    type: string;
    read: boolean;
    created_at: string;
}

interface InboxTriggerProps {
    userId?: string;
    className?: string;
}

function stripEmoji(text: string): string {
    return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
}

function formatShortDate(dateString: string): string {
    const date = new Date(dateString);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function InboxTrigger({ userId: propUserId, className = '' }: InboxTriggerProps) {
    const router = useRouter();
    const [resolvedUserId, setResolvedUserId] = useState<string | null>(propUserId ?? null);
    const [unreadCount, setUnreadCount] = useState(0);
    const [items, setItems] = useState<NotificationPreview[]>([]);
    const [open, setOpen] = useState(false);
    const [loadingList, setLoadingList] = useState(false);
    const [markingAll, setMarkingAll] = useState(false);

    const activeUserId = propUserId !== undefined ? propUserId || null : resolvedUserId;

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

    const fetchSummary = useCallback(async (uid: string | null) => {
        if (!uid) {
            setUnreadCount(0);
            setItems([]);
            return;
        }
        const supabase = createClient();
        const { count } = await supabase
            .from('notifications')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', uid)
            .eq('read', false);
        setUnreadCount(count ?? 0);
    }, []);

    const fetchLatest = useCallback(async (uid: string | null) => {
        if (!uid) {
            setItems([]);
            return;
        }
        setLoadingList(true);
        const supabase = createClient();
        const { data } = await supabase
            .from('notifications')
            .select('id, title, message, type, read, created_at')
            .eq('user_id', uid)
            .order('created_at', { ascending: false })
            .limit(5);
        setItems((data as NotificationPreview[] | null) ?? []);
        setLoadingList(false);
    }, []);

    useEffect(() => {
        let active = true;
        const load = async () => {
            if (!active) return;
            await fetchSummary(activeUserId);
            if (open) {
                await fetchLatest(activeUserId);
            }
        };
        void load();

        const handleNotificationUpdate = () => {
            void fetchSummary(activeUserId);
            if (open) {
                void fetchLatest(activeUserId);
            }
        };
        window.addEventListener('notifications-updated', handleNotificationUpdate);

        return () => {
            active = false;
            window.removeEventListener('notifications-updated', handleNotificationUpdate);
        };
    }, [activeUserId, open, fetchSummary, fetchLatest]);

    const handleOpenChange = (nextOpen: boolean) => {
        setOpen(nextOpen);
        if (nextOpen && activeUserId) {
            void fetchLatest(activeUserId);
        }
    };

    const handleMarkAllRead = async () => {
        if (!activeUserId || unreadCount === 0) return;
        setMarkingAll(true);
        const supabase = createClient();
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('user_id', activeUserId)
            .eq('read', false);
        setMarkingAll(false);

        if (!error) {
            setUnreadCount(0);
            setItems((prev) => prev.map((n) => ({ ...n, read: true })));
            window.dispatchEvent(new Event('notifications-updated'));
        }
    };

    const handleItemClick = async (item: NotificationPreview) => {
        setOpen(false);
        if (!item.read && activeUserId) {
            const supabase = createClient();
            const { error } = await supabase
                .from('notifications')
                .update({ read: true })
                .eq('id', item.id)
                .eq('user_id', activeUserId);
            if (!error) {
                setUnreadCount((prev) => Math.max(0, prev - 1));
                setItems((prev) => prev.map((n) => (n.id === item.id ? { ...n, read: true } : n)));
                window.dispatchEvent(new Event('notifications-updated'));
            }
        }
        router.push('/inbox');
    };

    const renderIcon = (type: string) => {
        if (type === 'order') return <ShoppingBag className="w-4 h-4 text-rose" strokeWidth={1.7} aria-hidden="true" />;
        if (type === 'promo') return <Tag className="w-4 h-4 text-ink" strokeWidth={1.7} aria-hidden="true" />;
        return <Info className="w-4 h-4 text-ink-secondary" strokeWidth={1.7} aria-hidden="true" />;
    };

    return (
        <DropdownMenu modal={false} open={open} onOpenChange={handleOpenChange}>
            <DropdownMenuTrigger asChild>
                <button
                    type="button"
                    aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'}
                    className={cn(
                        'relative inline-flex items-center justify-center w-9 h-9 rounded-[10px] text-ink-secondary hover:text-ink hover:bg-subtle transition-colors',
                        open && 'bg-blush text-rose',
                        className
                    )}
                >
                    <Bell className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
                    {unreadCount > 0 && (
                        <span className="absolute -top-0.5 -right-0.5 bg-rose text-surface text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                            {unreadCount > 9 ? '9+' : unreadCount}
                        </span>
                    )}
                </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="w-[340px] max-w-[calc(100vw-1.5rem)] p-0 rounded-2xl bg-surface border border-hairline shadow-[var(--shadow-large)] overflow-hidden z-50 origin-top-right"
            >
                <div className="px-4 py-3 border-b border-hairline flex items-center justify-between gap-2 bg-surface">
                    <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-ink">Notifications</span>
                        {unreadCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded-md bg-blush text-rose text-[11px] font-semibold tabular-nums">
                                {unreadCount}
                            </span>
                        )}
                    </div>
                    {activeUserId && unreadCount > 0 && (
                        <button
                            type="button"
                            disabled={markingAll}
                            onClick={() => void handleMarkAllRead()}
                            className="inline-flex items-center gap-1 text-xs font-medium text-rose hover:text-rose-hover disabled:opacity-50"
                        >
                            <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            Mark all read
                        </button>
                    )}
                </div>

                {!activeUserId ? (
                    <div className="p-5 text-center space-y-3">
                        <p className="text-sm text-ink-secondary leading-relaxed">
                            Sign in to receive order status updates and occasion reminders.
                        </p>
                        <Link
                            href="/login?next=/inbox"
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center justify-center h-9 px-4 rounded-[10px] bg-ink text-canvas text-xs font-medium hover:bg-rose transition-colors"
                        >
                            Sign in
                        </Link>
                    </div>
                ) : loadingList ? (
                    <div className="p-4 space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="flex gap-3 animate-pulse">
                                <div className="w-8 h-8 rounded-[10px] bg-subtle shrink-0" />
                                <div className="flex-1 space-y-1.5">
                                    <div className="h-3.5 w-2/3 bg-subtle rounded" />
                                    <div className="h-3 w-full bg-subtle rounded" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : items.length === 0 ? (
                    <div className="p-6 text-center space-y-1">
                        <p className="text-sm font-medium text-ink">No notifications yet</p>
                        <p className="text-xs text-ink-muted">Order updates and occasion reminders appear here.</p>
                    </div>
                ) : (
                    <ul className="divide-y divide-hairline max-h-[320px] overflow-y-auto">
                        {items.map((item) => (
                            <li key={item.id}>
                                <button
                                    type="button"
                                    onClick={() => void handleItemClick(item)}
                                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors hover:bg-canvas ${
                                        item.read ? 'bg-surface' : 'bg-blush/35'
                                    }`}
                                >
                                    <div className="w-8 h-8 rounded-[10px] bg-subtle flex items-center justify-center shrink-0 mt-0.5 border border-hairline">
                                        {renderIcon(item.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className={`text-xs leading-snug truncate ${item.read ? 'font-medium text-ink-secondary' : 'font-semibold text-ink'}`}>
                                                {stripEmoji(item.title)}
                                            </p>
                                            <span className="text-[11px] text-ink-muted shrink-0 tabular-nums">
                                                {formatShortDate(item.created_at)}
                                            </span>
                                        </div>
                                        <p className="text-xs text-ink-secondary line-clamp-2 mt-0.5 leading-relaxed">
                                            {stripEmoji(item.message)}
                                        </p>
                                    </div>
                                    {!item.read && (
                                        <span className="w-2 h-2 rounded-full bg-rose shrink-0 mt-2" aria-hidden="true" />
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}

                {activeUserId && (
                    <div className="px-4 py-2.5 border-t border-hairline bg-canvas/70 flex justify-center">
                        <Link
                            href="/inbox"
                            onClick={() => setOpen(false)}
                            className="text-xs font-medium text-rose hover:text-rose-hover hover:underline"
                        >
                            Open full inbox
                        </Link>
                    </div>
                )}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
