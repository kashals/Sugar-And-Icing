'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Bell, CheckCheck, ChevronDown, Info, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedPagination from '@/app/components/ui/SharedPagination';
import { buttonClass } from '@/app/components/ui/Button';
import AlertModal from './AlertModal';

interface Notification {
    id: string;
    title: string;
    message: string;
    type: 'order' | 'system' | 'promo';
    read: boolean;
    created_at: string;
}

interface NotificationInboxProps {
    userId: string;
}

const ITEMS_PER_PAGE = 6;
const FILTERS = ['all', 'order', 'promo', 'system'] as const;

function stripEmoji(text: string): string {
    return text.replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '').trim();
}

export default function NotificationInbox({ userId }: NotificationInboxProps) {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');
    const [page, setPage] = useState(1);

    const [confirmation, setConfirmation] = useState<{
        isOpen: boolean;
        title: string;
        description: string;
        variant: 'danger' | 'info';
        confirmLabel: string;
        onConfirm: () => void;
    }>({
        isOpen: false,
        title: '',
        description: '',
        variant: 'danger',
        confirmLabel: 'Confirm',
        onConfirm: () => {},
    });

    const fetchNotifications = useCallback(async () => {
        const supabase = createClient();
        try {
            const { data, error } = await supabase
                .from('notifications')
                .select('id, title, message, type, read, created_at')
                .eq('user_id', userId)
                .order('created_at', { ascending: false });

            if (error) throw error;
            setNotifications((data as Notification[] | null) ?? []);
        } catch (err) {
            console.error('Error fetching notifications:', err instanceof Error ? err.message : 'unknown');
        } finally {
            setLoading(false);
        }
    }, [userId]);

    useEffect(() => {
        void fetchNotifications();
        const handleUpdate = () => {
            void fetchNotifications();
        };
        window.addEventListener('notifications-updated', handleUpdate);
        return () => {
            window.removeEventListener('notifications-updated', handleUpdate);
        };
    }, [fetchNotifications]);

    const unreadCount = notifications.filter((n) => !n.read).length;

    const markAsRead = async (id: string) => {
        const target = notifications.find((n) => n.id === id);
        if (!target || target.read) return;

        const supabase = createClient();
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('id', id)
            .eq('user_id', userId);

        if (!error) {
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
            window.dispatchEvent(new Event('notifications-updated'));
        }
    };

    const markAllAsRead = async () => {
        if (unreadCount === 0) return;
        const supabase = createClient();
        const { error } = await supabase
            .from('notifications')
            .update({ read: true })
            .eq('user_id', userId)
            .eq('read', false);

        if (!error) {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            window.dispatchEvent(new Event('notifications-updated'));
        }
    };

    const deleteNotification = async (id: string) => {
        const supabase = createClient();
        const { error } = await supabase
            .from('notifications')
            .delete()
            .eq('id', id)
            .eq('user_id', userId);

        if (!error) {
            setNotifications((prev) => prev.filter((n) => n.id !== id));
            window.dispatchEvent(new Event('notifications-updated'));
        }
    };

    const deleteAllNotifications = async () => {
        const supabase = createClient();
        const { error } = await supabase
            .from('notifications')
            .delete()
            .eq('user_id', userId);

        if (!error) {
            setNotifications([]);
            window.dispatchEvent(new Event('notifications-updated'));
        }
    };

    const filteredNotifications = notifications.filter((n) => {
        const q = searchQuery.trim().toLowerCase();
        const matchesSearch =
            !q ||
            n.title.toLowerCase().includes(q) ||
            n.message.toLowerCase().includes(q);
        const matchesFilter = filter === 'all' || n.type === filter;
        return matchesSearch && matchesFilter;
    });

    const totalPages = Math.max(1, Math.ceil(filteredNotifications.length / ITEMS_PER_PAGE));
    const safePage = Math.min(page, totalPages);
    const paginatedNotifications = filteredNotifications.slice(
        (safePage - 1) * ITEMS_PER_PAGE,
        safePage * ITEMS_PER_PAGE
    );

    if (loading) {
        return (
            <div className="space-y-4">
                <div className="flex flex-col sm:flex-row gap-3 justify-between">
                    <div className="h-10 w-full sm:w-72 bg-subtle rounded-[10px] animate-pulse" />
                    <div className="h-10 w-36 bg-subtle rounded-[10px] animate-pulse" />
                </div>
                <div className="space-y-3">
                    {[1, 2, 3, 4].map((i) => (
                        <div key={i} className="animate-pulse flex gap-4 p-5 border border-hairline rounded-2xl bg-surface">
                            <div className="w-10 h-10 bg-subtle rounded-[10px] shrink-0" />
                            <div className="flex-1 space-y-2.5">
                                <div className="h-4 bg-subtle rounded w-1/3" />
                                <div className="h-3.5 bg-subtle rounded w-2/3" />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-5">
            <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <SharedSearchBar
                    searchQuery={searchQuery}
                    setSearchQuery={(val) => {
                        setSearchQuery(val);
                        setPage(1);
                    }}
                    placeholder="Search notifications..."
                    className="w-full md:max-w-xs"
                />

                <div className="flex flex-wrap items-center gap-2">
                    {unreadCount > 0 && (
                        <button
                            type="button"
                            onClick={() => void markAllAsRead()}
                            className={buttonClass({ variant: 'secondary', size: 'md' })}
                        >
                            <CheckCheck className="w-4 h-4 text-rose" aria-hidden="true" />
                            Mark all read
                        </button>
                    )}

                    {notifications.length > 0 && (
                        <button
                            type="button"
                            onClick={() =>
                                setConfirmation({
                                    isOpen: true,
                                    title: 'Clear all notifications',
                                    description: 'Delete all notifications from your inbox. This cannot be undone.',
                                    variant: 'danger',
                                    confirmLabel: 'Clear all',
                                    onConfirm: () => void deleteAllNotifications(),
                                })
                            }
                            className={buttonClass({ variant: 'ghost', size: 'md', className: 'hover:text-[#9A2C20] hover:bg-[#FDF1F0]' })}
                        >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            Clear all
                        </button>
                    )}
                </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                    {FILTERS.map((f) => (
                        <button
                            key={f}
                            type="button"
                            onClick={() => {
                                setFilter(f);
                                setPage(1);
                            }}
                            className={buttonClass({
                                variant: filter === f ? 'dark' : 'secondary',
                                size: 'md',
                                className: 'capitalize',
                            })}
                        >
                            {f}
                        </button>
                    ))}
                </div>

                <p className="text-xs font-medium text-ink-muted tabular-nums">
                    {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                </p>
            </div>

            <div className="space-y-3 min-h-[260px]">
                {paginatedNotifications.length === 0 ? (
                    <div className="text-center py-16 px-6 bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)]">
                        <div className="w-12 h-12 bg-subtle rounded-[10px] flex items-center justify-center mx-auto mb-3 border border-hairline">
                            <Bell className="w-5 h-5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                        </div>
                        <p className="text-base font-serif font-medium text-ink">
                            {searchQuery.trim()
                                ? `No results for "${searchQuery.trim()}"`
                                : 'No notifications'}
                        </p>
                        <p className="text-sm text-ink-secondary mt-1">
                            {searchQuery.trim() || filter !== 'all'
                                ? 'Adjust your search or category filter.'
                                : 'Order status changes and occasion reminders appear here.'}
                        </p>
                        {(searchQuery.trim() || filter !== 'all') && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setFilter('all');
                                    setPage(1);
                                }}
                                className={buttonClass({ variant: 'secondary', size: 'sm', className: 'mt-4' })}
                            >
                                Clear search
                            </button>
                        )}
                    </div>
                ) : (
                    paginatedNotifications.map((notification) => (
                        <NotificationCard
                            key={notification.id}
                            notification={notification}
                            onMarkRead={() => void markAsRead(notification.id)}
                            onDelete={() =>
                                setConfirmation({
                                    isOpen: true,
                                    title: 'Delete notification',
                                    description: 'Remove this notification from your inbox. This cannot be undone.',
                                    variant: 'danger',
                                    confirmLabel: 'Delete',
                                    onConfirm: () => void deleteNotification(notification.id),
                                })
                            }
                        />
                    ))
                )}
            </div>

            <SharedPagination
                currentPage={safePage}
                totalPages={totalPages}
                onPageChange={setPage}
            />

            <AlertModal
                isOpen={confirmation.isOpen}
                onClose={() => setConfirmation((prev) => ({ ...prev, isOpen: false }))}
                onConfirm={confirmation.onConfirm}
                title={confirmation.title}
                message={confirmation.description}
                type={confirmation.variant === 'danger' ? 'delete' : 'confirm'}
                confirmText={confirmation.confirmLabel ?? 'Confirm'}
            />
        </div>
    );
}

function NotificationCard({
    notification,
    onMarkRead,
    onDelete,
}: {
    notification: Notification;
    onMarkRead: () => void;
    onDelete: () => void;
}) {
    const [expanded, setExpanded] = useState(false);

    const orderIdMatch =
        notification.message.match(/Order #([A-Za-z0-9-]+)/i) ||
        notification.title.match(/Order #([A-Za-z0-9-]+)/i);
    const orderId = orderIdMatch ? orderIdMatch[1] : null;

    const cleanTitle = stripEmoji(notification.title);
    const cleanMessage = stripEmoji(notification.message);

    const getIcon = (type: string) => {
        if (type === 'order') return <ShoppingBag className="w-5 h-5 text-rose" strokeWidth={1.6} aria-hidden="true" />;
        if (type === 'promo') return <Tag className="w-5 h-5 text-ink" strokeWidth={1.6} aria-hidden="true" />;
        return <Info className="w-5 h-5 text-ink-secondary" strokeWidth={1.6} aria-hidden="true" />;
    };

    const formattedDate = (() => {
        const date = new Date(notification.created_at);
        if (Number.isNaN(date.getTime())) return '';
        return (
            date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) +
            ', ' +
            date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true }).toLowerCase()
        );
    })();

    const handleToggle = () => {
        const next = !expanded;
        setExpanded(next);
        if (next && !notification.read) {
            onMarkRead();
        }
    };

    return (
        <article
            className={`rounded-2xl border shadow-[var(--shadow-card)] overflow-hidden transition-[border-color,box-shadow] duration-200 ${
                notification.read
                    ? 'bg-surface border-hairline'
                    : 'bg-surface border-blush-border'
            }`}
        >
            <button
                type="button"
                onClick={handleToggle}
                aria-expanded={expanded}
                className="w-full text-left p-4 sm:p-5 flex gap-4 items-start hover:bg-canvas/50 transition-colors"
            >
                <div className={`w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0 border ${notification.read ? 'bg-subtle border-hairline' : 'bg-blush border-blush-border'}`}>
                    {getIcon(notification.type)}
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0">
                            {!notification.read && (
                                <span className="w-2 h-2 rounded-full bg-rose shrink-0" aria-hidden="true" />
                            )}
                            <h3 className={`text-sm sm:text-[15px] font-sans truncate ${notification.read ? 'font-medium text-ink-secondary' : 'font-semibold text-ink'}`}>
                                {cleanTitle}
                            </h3>
                        </div>
                        <span className="text-xs text-ink-muted whitespace-nowrap tabular-nums shrink-0">
                            {formattedDate}
                        </span>
                    </div>

                    <p className="text-sm text-ink-secondary mt-1 line-clamp-1">
                        {cleanMessage}
                    </p>

                    <span className="inline-flex items-center gap-1 mt-2 text-xs font-medium text-rose">
                        {expanded ? 'Hide details' : 'View details'}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </span>
                </div>
            </button>

            {expanded && (
                <div className="border-t border-hairline bg-canvas/60 px-5 py-4 sm:pl-[4.75rem] space-y-4">
                    <p className="text-sm text-ink-secondary leading-relaxed max-w-3xl">
                        {cleanMessage}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            {orderId && (
                                <Link
                                    href="/orders"
                                    className={buttonClass({ variant: 'secondary', size: 'sm' })}
                                >
                                    View orders
                                </Link>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={onDelete}
                            className={buttonClass({ variant: 'ghost', size: 'sm', className: 'hover:text-[#9A2C20] hover:bg-[#FDF1F0]' })}
                        >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                        </button>
                    </div>
                </div>
            )}
        </article>
    );
}
