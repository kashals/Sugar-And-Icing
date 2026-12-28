'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { MessageSquare, RefreshCw, Tag } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatShortChatTime, getInitials } from '@/lib/utils';
import type {
    ChatConversationSummary,
    ChatMessageDTO,
    OfferStatus,
    QuoteOfferDTO,
} from '@/lib/services/chatService';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import {
    ChatThreadView,
    type ExternalChatMessagePayload,
} from '@/app/components/chat/ChatThreadView';
import { ChatPreviewLine } from '@/app/components/chat/ChatPreviewLine';
import { useToast } from '@/app/components/ui/ToastProvider';
import { AdminOfferModal, AdminOfflineOrderModal } from './AdminOfferModal';

type FilterMode = 'all' | 'unread' | 'open' | 'closed';

const OFFER_PILL_STYLES: Partial<Record<OfferStatus, { label: string; className: string }>> = {
    pending: { label: 'Offer sent', className: 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]' },
    accepted: { label: 'Accepted', className: 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]' },
    declined: { label: 'Declined', className: 'bg-subtle text-ink-secondary border-hairline' },
};

interface AdminMessagesClientProps {
    initialConversations: ChatConversationSummary[];
    deliverySlots: string[];
    initialChatId?: string | null;
}

export function AdminMessagesClient({
    initialConversations,
    deliverySlots,
    initialChatId = null,
}: AdminMessagesClientProps) {
    const toast = useToast();
    const [conversations, setConversations] = useState<ChatConversationSummary[]>(initialConversations);
    const [selectedId, setSelectedId] = useState<string | null>(initialChatId);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterMode, setFilterMode] = useState<FilterMode>('all');
    const [refreshing, setRefreshing] = useState(false);
    const [offerModalOpen, setOfferModalOpen] = useState(false);
    const [offlineOffer, setOfflineOffer] = useState<QuoteOfferDTO | null>(null);
    const [threadRefreshSignal, setThreadRefreshSignal] = useState(0);
    const [externalMessage, setExternalMessage] = useState<ExternalChatMessagePayload | null>(null);
    const externalSeqRef = useRef(0);

    const loadConversations = useCallback(async (silent = false) => {
        if (!silent) setRefreshing(true);
        try {
            const res = await fetch('/api/admin/chat/conversations', { cache: 'no-store' });
            const payload = (await res.json()) as {
                conversations?: ChatConversationSummary[];
                error?: string;
            };
            if (res.ok && payload.conversations) {
                setConversations(payload.conversations);
            }
        } catch {
            if (!silent) toast.error('Unable to refresh messages.');
        } finally {
            if (!silent) setRefreshing(false);
        }
    }, [toast]);

    useEffect(() => {
        const supabase = createClient();
        const channel = supabase
            .channel('admin-chat-list')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'chat_conversations' },
                () => {
                    void loadConversations(true);
                }
            )
            .subscribe();

        return () => {
            void supabase.removeChannel(channel);
        };
    }, [loadConversations]);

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
                              adminUnreadCount: 0,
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
        const hadUnread = conversations.some((c) => c.id === id && c.adminUnreadCount > 0);
        setSelectedId(id);
        if (hadUnread) {
            setConversations((prev) =>
                prev.map((c) => (c.id === id ? { ...c, adminUnreadCount: 0 } : c))
            );
            window.dispatchEvent(new Event('chat-unread-updated'));
        }
        window.history.replaceState(null, '', `/admin/messages?chat=${encodeURIComponent(id)}`);
    };

    const handleBackToList = () => {
        setSelectedId(null);
        window.history.replaceState(null, '', '/admin/messages');
    };

    const filtered = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return conversations.filter((c) => {
            if (filterMode === 'unread' && c.adminUnreadCount === 0) return false;
            if (filterMode === 'open' && c.status !== 'open') return false;
            if (filterMode === 'closed' && c.status !== 'closed') return false;
            if (!q) return true;
            return (
                c.subject.toLowerCase().includes(q) ||
                c.lastMessagePreview.toLowerCase().includes(q) ||
                (c.customer?.name ?? '').toLowerCase().includes(q) ||
                (c.customer?.email ?? '').toLowerCase().includes(q)
            );
        });
    }, [conversations, searchQuery, filterMode]);

    const selectedConvo = useMemo(
        () => conversations.find((c) => c.id === selectedId) ?? null,
        [conversations, selectedId]
    );

    const handleToggleStatus = async () => {
        if (!selectedConvo) return;
        const nextStatus = selectedConvo.status === 'open' ? 'closed' : 'open';
        try {
            const res = await fetch(`/api/chat/conversations/${encodeURIComponent(selectedConvo.id)}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: nextStatus }),
            });
            if (!res.ok) {
                toast.error('Unable to update conversation status.');
                return;
            }
            setConversations((prev) =>
                prev.map((c) => (c.id === selectedConvo.id ? { ...c, status: nextStatus } : c))
            );
            toast.info(nextStatus === 'closed' ? 'Conversation closed.' : 'Conversation reopened.');
            setThreadRefreshSignal((n) => n + 1);
        } catch {
            toast.error('Network error while updating status.');
        }
    };

    const handleOfferSent = (result: { message: ChatMessageDTO; preview: string }) => {
        if (!selectedConvo) return;
        externalSeqRef.current += 1;
        setExternalMessage({
            conversationId: selectedConvo.id,
            message: result.message,
            preview: result.preview,
            seq: externalSeqRef.current,
        });
        setConversations((prev) => {
            const updated = prev.map((c) =>
                c.id === selectedConvo.id
                    ? {
                          ...c,
                          status: 'open' as const,
                          latestOfferStatus: 'pending' as const,
                          lastMessagePreview: result.preview,
                          lastMessageAt: result.message.createdAt,
                          lastMessageSenderRole: 'admin' as const,
                          lastMessageAttachmentCount: 0,
                          adminUnreadCount: 0,
                      }
                    : c
            );
            updated.sort(
                (a, b) =>
                    new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime()
            );
            return updated;
        });
    };

    const unreadTotal = useMemo(
        () => conversations.reduce((sum, c) => sum + c.adminUnreadCount, 0),
        [conversations]
    );

    return (
        <>
            <div className="h-full w-full bg-surface grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
                <aside
                    className={`lg:col-span-4 xl:col-span-3 lg:border-r lg:border-hairline flex flex-col min-h-0 h-full ${
                        selectedId ? 'hidden lg:flex' : 'flex'
                    }`}
                >
                    <div className="px-3.5 py-3 border-b border-hairline bg-surface space-y-2.5 shrink-0">
                        <div className="hidden lg:flex items-center justify-between gap-2">
                            <h1 className="font-serif text-xl font-medium text-ink leading-none">
                                Messages
                            </h1>
                            <button
                                type="button"
                                onClick={() => void loadConversations(false)}
                                disabled={refreshing}
                                aria-label="Refresh messages"
                                title="Refresh messages"
                                className="w-9 h-9 inline-flex items-center justify-center rounded-[10px] border border-hairline bg-canvas/60 text-ink-secondary hover:text-ink hover:bg-subtle transition-colors shrink-0 disabled:opacity-50"
                            >
                                <RefreshCw
                                    className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                                    strokeWidth={1.6}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>

                        <div className="flex items-center gap-2 lg:block">
                            <SharedSearchBar
                                searchQuery={searchQuery}
                                setSearchQuery={setSearchQuery}
                                placeholder="Search customer or subject..."
                                className="flex-1 min-w-0 lg:w-full"
                            />
                            <button
                                type="button"
                                onClick={() => void loadConversations(false)}
                                disabled={refreshing}
                                aria-label="Refresh messages"
                                title="Refresh messages"
                                className="lg:hidden w-10 h-10 inline-flex items-center justify-center rounded-[10px] border border-hairline bg-canvas/60 text-ink-secondary hover:text-ink hover:bg-subtle transition-colors shrink-0 disabled:opacity-50"
                            >
                                <RefreshCw
                                    className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`}
                                    strokeWidth={1.6}
                                    aria-hidden="true"
                                />
                            </button>
                        </div>

                        <div className="flex items-center gap-1 overflow-x-auto scrollbar-hide">
                            {(
                                [
                                    { value: 'all', label: 'All' },
                                    { value: 'unread', label: unreadTotal > 0 ? `Unread (${unreadTotal})` : 'Unread' },
                                    { value: 'open', label: 'Open' },
                                    { value: 'closed', label: 'Closed' },
                                ] as Array<{ value: FilterMode; label: string }>
                            ).map((tab) => (
                                <button
                                    key={tab.value}
                                    type="button"
                                    aria-pressed={filterMode === tab.value}
                                    onClick={() => setFilterMode(tab.value)}
                                    className={`px-2.5 h-8 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                                        filterMode === tab.value
                                            ? 'bg-blush text-rose border-blush-border'
                                            : 'border-transparent text-ink-secondary hover:bg-canvas hover:text-ink'
                                    }`}
                                >
                                    {tab.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {filtered.length === 0 ? (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-2">
                            <MessageSquare className="w-7 h-7 text-border-strong" strokeWidth={1.5} aria-hidden="true" />
                            <p className="text-sm font-medium text-ink-secondary">
                                {searchQuery.trim()
                                    ? `No results for "${searchQuery.trim()}".`
                                    : 'No conversations here yet.'}
                            </p>
                        </div>
                    ) : (
                        <ul className="overflow-y-auto flex-1 min-h-0 chat-wallpaper">
                            {filtered.map((convo) => {
                                const isActive = convo.id === selectedId;
                                const customerName = convo.customer?.name ?? 'Customer';
                                const offerPill = convo.latestOfferStatus
                                    ? OFFER_PILL_STYLES[convo.latestOfferStatus]
                                    : null;
                                const hasUnread = convo.adminUnreadCount > 0;
                                const isReadByOther = Boolean(
                                    convo.customerLastReadAt &&
                                        new Date(convo.customerLastReadAt).getTime() >=
                                            new Date(convo.lastMessageAt).getTime()
                                );

                                return (
                                    <li key={convo.id} className="border-b border-hairline">
                                        <button
                                            type="button"
                                            onClick={() => handleSelect(convo.id)}
                                            className={`w-full text-left px-3.5 py-2.5 transition-colors hover:bg-canvas/70 flex items-center gap-3 ${
                                                isActive ? 'bg-blush/50' : 'bg-surface'
                                            }`}
                                        >
                                            <div className="relative w-11 h-11 rounded-full bg-blush text-rose flex items-center justify-center text-xs font-semibold overflow-hidden shrink-0 border border-hairline">
                                                {convo.customer?.avatarUrl ? (
                                                    <Image
                                                        src={convo.customer.avatarUrl}
                                                        alt={customerName}
                                                        fill
                                                        sizes="44px"
                                                        className="object-cover"
                                                    />
                                                ) : (
                                                    getInitials(customerName, undefined, convo.customer?.email ?? undefined)
                                                )}
                                            </div>

                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                        <p className="text-sm font-semibold text-ink truncate shrink-0 max-w-[55%]">
                                                            {customerName}
                                                        </p>
                                                        <span className="text-[11px] text-ink-muted shrink-0" aria-hidden="true">
                                                            ·
                                                        </span>
                                                        <p className="text-xs text-ink-muted truncate min-w-0">
                                                            {convo.subject}
                                                        </p>
                                                        {offerPill && (
                                                            <span
                                                                className={`inline-flex items-center px-1.5 py-0.5 rounded border text-[10px] font-medium shrink-0 leading-none ${offerPill.className}`}
                                                            >
                                                                {offerPill.label}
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
                                                        viewerRole="admin"
                                                        isReadByOther={isReadByOther}
                                                        hasUnread={hasUnread}
                                                    />
                                                    {hasUnread && (
                                                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-rose text-surface text-[11px] font-semibold inline-flex items-center justify-center tabular-nums shrink-0">
                                                            {convo.adminUnreadCount}
                                                        </span>
                                                    )}
                                                </div>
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
                    {selectedId && selectedConvo ? (
                        <ChatThreadView
                            key={selectedId}
                            conversationId={selectedId}
                            viewerRole="admin"
                            refreshSignal={threadRefreshSignal}
                            externalMessage={externalMessage}
                            onBack={handleBackToList}
                            onThreadUpdated={() => void loadConversations(true)}
                            onLocalPreviewUpdate={handleLocalPreviewUpdate}
                            onAdminRecordOffline={(offer) => setOfflineOffer(offer)}
                            onToggleStatus={() => void handleToggleStatus()}
                            headerActions={
                                <button
                                    type="button"
                                    aria-label="Send price offer"
                                    onClick={() => setOfferModalOpen(true)}
                                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover transition-colors whitespace-nowrap"
                                >
                                    <Tag className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                    <span className="hidden sm:inline">Send offer</span>
                                </button>
                            }
                        />
                    ) : (
                        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center chat-wallpaper gap-2">
                            <MessageSquare className="w-7 h-7 text-border-strong" strokeWidth={1.5} aria-hidden="true" />
                            <p className="text-sm font-medium text-ink-secondary">
                                Select a customer conversation to reply or send a price offer
                            </p>
                        </div>
                    )}
                </section>
            </div>

            {selectedConvo && (
                <AdminOfferModal
                    key={selectedConvo.id}
                    isOpen={offerModalOpen}
                    onClose={() => setOfferModalOpen(false)}
                    conversationId={selectedConvo.id}
                    defaultTitle={selectedConvo.subject}
                    onSent={handleOfferSent}
                />
            )}

            <AdminOfflineOrderModal
                key={offlineOffer?.id ?? 'none'}
                offer={offlineOffer}
                deliverySlots={deliverySlots}
                onClose={() => setOfflineOffer(null)}
                onRecorded={() => {
                    setThreadRefreshSignal((n) => n + 1);
                    void loadConversations(true);
                }}
            />
        </>
    );
}
