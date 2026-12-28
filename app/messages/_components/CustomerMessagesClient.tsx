'use client';

import { useCallback, useEffect, useState } from 'react';
import { MessageSquare, Plus, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatShortChatTime } from '@/lib/utils';
import type { ChatConversationSummary, OfferStatus } from '@/lib/services/chatService';
import { ChatThreadView } from '@/app/components/chat/ChatThreadView';
import { ChatPreviewLine } from '@/app/components/chat/ChatPreviewLine';
import { StartQuoteModal } from '@/app/components/chat/StartQuoteModal';

const OFFER_TAG_LABELS: Partial<Record<OfferStatus, { label: string; className: string }>> = {
    pending: { label: 'Offer waiting', className: 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]' },
    accepted: { label: 'Accepted', className: 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]' },
    declined: { label: 'Declined', className: 'bg-subtle text-ink-secondary border-hairline' },
};

interface CustomerMessagesClientProps {
    userId: string;
    initialChatId?: string | null;
}

export function CustomerMessagesClient({
    userId,
    initialChatId = null,
}: CustomerMessagesClientProps) {
    const [conversations, setConversations] = useState<ChatConversationSummary[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(initialChatId);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [newModalOpen, setNewModalOpen] = useState(false);

    const loadConversations = useCallback(async (silent = false) => {
        if (!silent) {
            setLoading(true);
            setError(null);
        }
        try {
            const res = await fetch('/api/chat/conversations', { cache: 'no-store' });
            const payload = (await res.json()) as {
                conversations?: ChatConversationSummary[];
                error?: string;
            };
            if (!res.ok) {
                if (!silent) setError(payload.error ?? 'Unable to load messages.');
                return;
            }
            setConversations(payload.conversations ?? []);
            setError(null);
        } catch {
            if (!silent) setError('Network error while loading messages.');
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        void loadConversations(false);
    }, [loadConversations]);

    useEffect(() => {
        const supabase = createClient();
        const channel = supabase
            .channel(`customer-convos-${userId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'chat_conversations',
                    filter: `customer_id=eq.${userId}`,
                },
                () => {
                    void loadConversations(true);
                }
            )
            .subscribe();

        return () => {
            void supabase.removeChannel(channel);
        };
    }, [userId, loadConversations]);

    const handleLocalPreviewUpdate = useCallback(
        (
            conversationId: string,
            preview: string,
            lastMessageAt: string,
            senderRole: 'customer' | 'admin',
            attachmentCount: number
        ) => {
            setConversations((prev) => {
                const updated = prev.map((c) =>
                    c.id === conversationId
                        ? {
                              ...c,
                              lastMessagePreview: preview,
                              lastMessageAt,
                              lastMessageSenderRole: senderRole,
                              lastMessageAttachmentCount: attachmentCount,
                              customerUnreadCount: 0,
                          }
                        : c
                );
                updated.sort(
                    (a, b) =>
                        new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
                );
                return updated;
            });
        },
        []
    );

    const handleSelect = (id: string) => {
        const hadUnread = conversations.some((c) => c.id === id && c.customerUnreadCount > 0);
        setSelectedId(id);
        if (hadUnread) {
            setConversations((prev) =>
                prev.map((c) => (c.id === id ? { ...c, customerUnreadCount: 0 } : c))
            );
            window.dispatchEvent(new Event('chat-unread-updated'));
        }
        window.history.replaceState(null, '', `/messages?chat=${encodeURIComponent(id)}`);
    };

    const handleBackToList = () => {
        setSelectedId(null);
        window.history.replaceState(null, '', '/messages');
    };

    const handleCreated = (conversationId: string) => {
        void loadConversations(true);
        handleSelect(conversationId);
    };

    return (
        <div className="flex-1 min-h-0 w-full bg-surface grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
            <aside
                className={`lg:col-span-4 xl:col-span-3 lg:border-r lg:border-hairline flex flex-col min-h-0 h-full ${
                    selectedId ? 'hidden lg:flex' : 'flex'
                }`}
            >
                <div className="px-4 py-3 border-b border-hairline flex items-center justify-between gap-2 bg-surface shrink-0">
                    <span className="text-xs font-semibold text-ink-secondary">
                        Conversations
                    </span>
                    <button
                        type="button"
                        onClick={() => setNewModalOpen(true)}
                        className="inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-rose text-surface text-xs font-medium hover:bg-rose-hover transition-colors"
                    >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        New
                    </button>
                </div>

                {loading ? (
                    <div className="p-4 space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="space-y-1.5 animate-pulse">
                                <div className="h-4 w-2/3 bg-subtle rounded" />
                                <div className="h-3 w-full bg-subtle rounded" />
                            </div>
                        ))}
                    </div>
                ) : error ? (
                    <div className="p-6 text-center space-y-3">
                        <p className="text-sm text-[#9A2C20]">{error}</p>
                        <button
                            type="button"
                            onClick={() => void loadConversations(false)}
                            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-border-strong text-xs font-medium text-ink hover:bg-subtle"
                        >
                            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                            Retry
                        </button>
                    </div>
                ) : conversations.length === 0 ? (
                    <div className="flex-1 p-6 flex flex-col items-center justify-center text-center space-y-3">
                        <div className="w-11 h-11 rounded-xl bg-canvas border border-hairline flex items-center justify-center text-ink-muted">
                            <MessageSquare className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
                        </div>
                        <div className="space-y-1">
                            <p className="text-sm font-medium text-ink">No messages yet</p>
                            <p className="text-xs text-ink-muted max-w-[220px]">
                                Ask about custom cakes, bulk orders, or delivery dates.
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setNewModalOpen(true)}
                            className="min-h-[40px] px-4 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover transition-colors"
                        >
                            Start a conversation
                        </button>
                    </div>
                ) : (
                    <ul className="overflow-y-auto flex-1 min-h-0 chat-wallpaper">
                        {conversations.map((convo) => {
                            const isActive = convo.id === selectedId;
                            const offerTag = convo.latestOfferStatus
                                ? OFFER_TAG_LABELS[convo.latestOfferStatus]
                                : null;
                            const hasUnread = convo.customerUnreadCount > 0;
                            const isReadByOther = Boolean(
                                convo.adminLastReadAt &&
                                    new Date(convo.adminLastReadAt).getTime() >=
                                        new Date(convo.lastMessageAt).getTime()
                            );

                            return (
                                <li key={convo.id} className="border-b border-hairline">
                                    <button
                                        type="button"
                                        onClick={() => handleSelect(convo.id)}
                                        className={`w-full text-left px-3.5 py-2.5 transition-colors hover:bg-canvas/70 space-y-0.5 ${
                                            isActive ? 'bg-blush/50' : 'bg-surface'
                                        }`}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-1.5 min-w-0">
                                                <p
                                                    className={`text-sm leading-snug truncate ${
                                                        hasUnread
                                                            ? 'font-semibold text-ink'
                                                            : 'font-medium text-ink'
                                                    }`}
                                                >
                                                    {convo.subject}
                                                </p>
                                                {offerTag && (
                                                    <span
                                                        className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0 leading-none ${offerTag.className}`}
                                                    >
                                                        {offerTag.label}
                                                    </span>
                                                )}
                                                {convo.status === 'closed' && (
                                                    <span className="text-[10px] font-medium text-ink-muted shrink-0">
                                                        Closed
                                                    </span>
                                                )}
                                            </div>
                                            <span
                                                className={`text-[11px] shrink-0 tabular-nums ${
                                                    hasUnread
                                                        ? 'text-rose font-medium'
                                                        : 'text-ink-muted'
                                                }`}
                                            >
                                                {formatShortChatTime(convo.lastMessageAt)}
                                            </span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2">
                                            <ChatPreviewLine
                                                preview={convo.lastMessagePreview}
                                                attachmentCount={convo.lastMessageAttachmentCount}
                                                lastSenderRole={convo.lastMessageSenderRole}
                                                viewerRole="customer"
                                                isReadByOther={isReadByOther}
                                                hasUnread={hasUnread}
                                            />
                                            {hasUnread && (
                                                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose text-surface text-[11px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
                                                    {convo.customerUnreadCount}
                                                </span>
                                            )}
                                        </div>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </aside>

            <section
                className={`lg:col-span-8 xl:col-span-9 min-h-0 flex flex-col ${
                    selectedId
                        ? 'fixed inset-0 z-[60] bg-surface h-[100dvh] lg:static lg:inset-auto lg:z-auto lg:h-full'
                        : 'hidden lg:flex lg:h-full'
                }`}
            >
                {selectedId ? (
                    <ChatThreadView
                        key={selectedId}
                        conversationId={selectedId}
                        viewerRole="customer"
                        onBack={handleBackToList}
                        onThreadUpdated={() => void loadConversations(true)}
                        onLocalPreviewUpdate={handleLocalPreviewUpdate}
                    />
                ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center chat-wallpaper gap-2">
                        <MessageSquare className="w-7 h-7 text-border-strong" strokeWidth={1.5} aria-hidden="true" />
                        <p className="text-sm font-medium text-ink-secondary">
                            Select a conversation to read messages and offers
                        </p>
                        <button
                            type="button"
                            onClick={() => setNewModalOpen(true)}
                            className="mt-1 text-xs font-medium text-rose hover:underline"
                        >
                            Or start a new message
                        </button>
                    </div>
                )}
            </section>

            <StartQuoteModal
                isOpen={newModalOpen}
                onClose={() => setNewModalOpen(false)}
                topic="general"
                onCreated={handleCreated}
            />
        </div>
    );
}
