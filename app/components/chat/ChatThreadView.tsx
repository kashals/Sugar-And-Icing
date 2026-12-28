'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { format } from 'date-fns';
import { AnimatePresence, motion } from 'framer-motion';
import {
    AlertCircle,
    ArrowLeft,
    CheckCheck,
    ChevronDown,
    ChevronLeft,
    ChevronRight,
    ChevronUp,
    Clock,
    ImagePlus,
    Loader2,
    Search,
    Send,
    X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { CHAT_LIMITS } from '@/lib/input-guards';
import { formatCurrency } from '@/lib/utils';
import type {
    ChatMessageDTO,
    ChatStatus,
    ChatThreadDetail,
    QuoteOfferDTO,
} from '@/lib/services/chatService';
import { Modal } from '@/app/components/ui/Modal';
import AlertModal from '@/app/components/AlertModal';
import { useToast } from '@/app/components/ui/ToastProvider';
import { OfferCard } from './OfferCard';
import { ChatInfoDrawer, type ChatMediaItem } from './ChatInfoDrawer';

interface UploadedAttachment {
    path: string;
    signedUrl: string | null;
}

export interface ExternalChatMessagePayload {
    conversationId: string;
    message: ChatMessageDTO;
    preview: string;
    seq: number;
}

interface ChatThreadViewProps {
    conversationId: string;
    viewerRole: 'customer' | 'admin';
    onBack?: () => void;
    onThreadUpdated?: () => void;
    onLocalPreviewUpdate?: (
        conversationId: string,
        preview: string,
        lastMessageAt: string,
        senderRole: 'customer' | 'admin',
        attachmentCount: number
    ) => void;
    externalMessage?: ExternalChatMessagePayload | null;
    headerActions?: ReactNode;
    onAdminRecordOffline?: (offer: QuoteOfferDTO) => void;
    onToggleStatus?: () => void;
    refreshSignal?: number;
}

const TOPIC_LABELS: Record<string, string> = {
    custom_cake: 'Custom cake quote',
    treat_quote: 'Treat quote',
    general: 'General message',
};

const MAX_CACHED_THREADS = 25;
const MAX_TEXTAREA_HEIGHT = 144;
const TYPING_PING_INTERVAL_MS = 2_500;
const TYPING_STALE_MS = 6_000;
const TYPING_CLEAR_MS = 5_000;

function syncTextareaHeight(el: HTMLTextAreaElement | null): void {
    if (!el) return;
    el.style.height = 'auto';
    const nextHeight = Math.min(el.scrollHeight, MAX_TEXTAREA_HEIGHT);
    el.style.height = `${nextHeight}px`;
    el.style.overflowY = el.scrollHeight > MAX_TEXTAREA_HEIGHT ? 'auto' : 'hidden';
}

const threadCache = new Map<string, ChatThreadDetail>();

function getCacheKey(viewerRole: 'customer' | 'admin', conversationId: string): string {
    return `${viewerRole}:${conversationId}`;
}

function setCachedThread(key: string, detail: ChatThreadDetail): void {
    if (threadCache.has(key)) {
        threadCache.delete(key);
    } else if (threadCache.size >= MAX_CACHED_THREADS) {
        const oldestKey = threadCache.keys().next().value;
        if (oldestKey) threadCache.delete(oldestKey);
    }
    threadCache.set(key, detail);
}

function buildLocalPreview(text: string, attachmentCount: number): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean) return clean.slice(0, 90);
    if (attachmentCount > 0) return `+${attachmentCount} media sent`;
    return '';
}

function getDayKey(isoString: string): string {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function formatDateSeparator(isoString: string): string {
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diffDays = Math.round((startOfToday - startOfDate) / 86_400_000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    return format(date, date.getFullYear() === now.getFullYear() ? 'MMM d' : 'MMM d, yyyy');
}

function renderHighlightedText(text: string, query: string): ReactNode {
    const trimmed = query.trim();
    if (!trimmed) return text;
    const lowerText = text.toLowerCase();
    const lowerQuery = trimmed.toLowerCase();
    const parts: ReactNode[] = [];
    let cursor = 0;
    let matchIdx = lowerText.indexOf(lowerQuery, cursor);

    while (matchIdx !== -1) {
        if (matchIdx > cursor) {
            parts.push(text.slice(cursor, matchIdx));
        }
        parts.push(
            <mark
                key={matchIdx}
                className="rounded-sm px-0.5 bg-rose/20 text-rose font-medium"
            >
                {text.slice(matchIdx, matchIdx + trimmed.length)}
            </mark>
        );
        cursor = matchIdx + trimmed.length;
        matchIdx = lowerText.indexOf(lowerQuery, cursor);
    }

    if (cursor < text.length) {
        parts.push(text.slice(cursor));
    }
    return parts.length > 0 ? parts : text;
}

interface RealtimeMessageRow {
    id?: string;
    conversation_id?: string;
    sender_id?: string;
    sender_role?: string;
    message_type?: string;
    body?: string;
    attachments?: unknown;
    offer_id?: string | null;
    created_at?: string;
}

interface RealtimeConversationRow {
    status?: string;
    customer_last_read_at?: string | null;
    admin_last_read_at?: string | null;
}

interface RealtimeTypingRow {
    customer_typing_at?: string | null;
    admin_typing_at?: string | null;
}

function ReceiptIcon({
    isPending,
    isRead,
    onImage = false,
}: {
    isPending: boolean;
    isRead: boolean;
    onImage?: boolean;
}) {
    if (isPending) {
        return <Clock className="w-3 h-3 opacity-75 shrink-0" strokeWidth={2} aria-label="Sending" />;
    }
    if (isRead) {
        return (
            <CheckCheck
                className={`w-3.5 h-3.5 shrink-0 ${onImage ? 'text-bubblegum' : 'text-rose'}`}
                strokeWidth={2}
                aria-label="Read"
            />
        );
    }
    return (
        <CheckCheck
            className={`w-3.5 h-3.5 shrink-0 ${onImage ? 'text-surface/75' : 'text-ink-muted/80'}`}
            strokeWidth={2}
            aria-label="Sent"
        />
    );
}

export function ChatThreadView({
    conversationId,
    viewerRole,
    onBack,
    onThreadUpdated,
    onLocalPreviewUpdate,
    externalMessage = null,
    headerActions,
    onAdminRecordOffline,
    onToggleStatus,
    refreshSignal = 0,
}: ChatThreadViewProps) {
    const router = useRouter();
    const toast = useToast();
    const cacheKey = getCacheKey(viewerRole, conversationId);
    const otherRole: 'customer' | 'admin' = viewerRole === 'admin' ? 'customer' : 'admin';

    const [thread, setThread] = useState<ChatThreadDetail | null>(
        () => threadCache.get(cacheKey) ?? null
    );
    const [loading, setLoading] = useState<boolean>(() => !threadCache.has(cacheKey));
    const [error, setError] = useState<string | null>(null);

    const [draft, setDraft] = useState('');
    const [attachments, setAttachments] = useState<UploadedAttachment[]>([]);
    const [uploading, setUploading] = useState(false);
    const [sending, setSending] = useState(false);
    const [offerBusyId, setOfferBusyId] = useState<string | null>(null);
    const [declineTarget, setDeclineTarget] = useState<QuoteOfferDTO | null>(null);
    const [cancelTarget, setCancelTarget] = useState<QuoteOfferDTO | null>(null);
    const [lightboxState, setLightboxState] = useState<{
        items: ChatMediaItem[];
        index: number;
    } | null>(null);
    const [infoOpen, setInfoOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeMatchIdx, setActiveMatchIdx] = useState(0);
    const [unreadDivider, setUnreadDivider] = useState<{
        messageId: string;
        count: number;
    } | null>(null);
    const [otherTyping, setOtherTyping] = useState(false);
    const [showScrollToBottom, setShowScrollToBottom] = useState(false);
    const [newIncomingCount, setNewIncomingCount] = useState(0);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);
    const isNearBottomRef = useRef(true);
    const messageRefs = useRef<Map<string, HTMLDivElement>>(new Map());
    const unreadDividerRef = useRef<HTMLDivElement>(null);
    const hasAppliedInitialUnreadRef = useRef(false);
    const hasScrolledToUnreadRef = useRef(false);
    const bottomRef = useRef<HTMLDivElement>(null);
    const onThreadUpdatedRef = useRef(onThreadUpdated);
    const onLocalPreviewUpdateRef = useRef(onLocalPreviewUpdate);
    const activeCacheKeyRef = useRef(cacheKey);
    const lastExternalSeqRef = useRef(0);
    const hasUnreadResetRef = useRef(false);
    const markReadInFlightRef = useRef(false);

    useEffect(() => {
        const supabase = createClient();
        const {
            data: { subscription },
        } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_OUT') {
                threadCache.clear();
            }
        });
        return () => {
            subscription.unsubscribe();
        };
    }, []);
    const lastReadPingMsRef = useRef(0);
    const lastTypingSentAtRef = useRef(0);
    const isTypingSentRef = useRef(false);
    const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const otherTypingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        onThreadUpdatedRef.current = onThreadUpdated;
    }, [onThreadUpdated]);

    useEffect(() => {
        onLocalPreviewUpdateRef.current = onLocalPreviewUpdate;
    }, [onLocalPreviewUpdate]);

    useEffect(() => {
        activeCacheKeyRef.current = cacheKey;
        hasUnreadResetRef.current = false;
    }, [cacheKey]);

    const updateThreadState = useCallback(
        (updater: (prev: ChatThreadDetail) => ChatThreadDetail) => {
            setThread((prev) => {
                if (!prev) return prev;
                const next = updater(prev);
                setCachedThread(activeCacheKeyRef.current, next);
                return next;
            });
        },
        []
    );

    const sendTypingPing = useCallback(
        (isTyping: boolean) => {
            if (isTyping) {
                const now = Date.now();
                if (isTypingSentRef.current && now - lastTypingSentAtRef.current < TYPING_PING_INTERVAL_MS) {
                    return;
                }
                isTypingSentRef.current = true;
                lastTypingSentAtRef.current = now;
            } else {
                if (!isTypingSentRef.current) return;
                isTypingSentRef.current = false;
                lastTypingSentAtRef.current = 0;
            }

            void fetch(`/api/chat/conversations/${encodeURIComponent(conversationId)}/typing`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ isTyping }),
                keepalive: !isTyping,
            }).catch(() => {});
        },
        [conversationId]
    );

    const markRead = useCallback(
        async (force = false) => {
            if (document.visibilityState !== 'visible') return;
            const now = Date.now();
            if (markReadInFlightRef.current) return;
            if (!force && now - lastReadPingMsRef.current < 1_000) return;
            markReadInFlightRef.current = true;
            lastReadPingMsRef.current = now;
            try {
                const res = await fetch(
                    `/api/chat/conversations/${encodeURIComponent(conversationId)}/read`,
                    { method: 'POST' }
                );
                if (res.ok) {
                    window.dispatchEvent(new Event('notifications-updated'));
                    window.dispatchEvent(new Event('chat-unread-updated'));
                }
            } catch {
                // Non-fatal: unread state reconciles on next load
            } finally {
                markReadInFlightRef.current = false;
            }
        },
        [conversationId]
    );

    const loadThread = useCallback(
        async (silent = false) => {
            const reqKey = getCacheKey(viewerRole, conversationId);
            const hasCache = threadCache.has(reqKey);
            if (!silent && !hasCache) {
                setLoading(true);
                setError(null);
            }
            try {
                const res = await fetch(`/api/chat/conversations/${encodeURIComponent(conversationId)}`, {
                    cache: 'no-store',
                });
                const data = (await res.json()) as ChatThreadDetail & { error?: string };
                if (activeCacheKeyRef.current !== reqKey) return;
                if (!res.ok) {
                    if (res.status === 401 || res.status === 403 || res.status === 404) {
                        threadCache.delete(reqKey);
                        setThread(null);
                        setError(data.error ?? 'Unable to load conversation.');
                        return;
                    }
                    if (!hasCache) {
                        setError(data.error ?? 'Unable to load conversation.');
                    }
                    return;
                }
                const cacheableThread: ChatThreadDetail = {
                    conversation: data.conversation,
                    messages: data.messages,
                };
                setCachedThread(reqKey, cacheableThread);
                setThread(cacheableThread);
                setError(null);
                if (!hasAppliedInitialUnreadRef.current) {
                    hasAppliedInitialUnreadRef.current = true;
                    if (data.firstUnreadMessageId && (data.unreadCountOnOpen ?? 0) > 0) {
                        setUnreadDivider({
                            messageId: data.firstUnreadMessageId,
                            count: data.unreadCountOnOpen!,
                        });
                    }
                }
                if (!hasUnreadResetRef.current) {
                    hasUnreadResetRef.current = true;
                    window.dispatchEvent(new Event('notifications-updated'));
                    window.dispatchEvent(new Event('chat-unread-updated'));
                }
            } catch {
                if (activeCacheKeyRef.current === reqKey && !silent && !hasCache) {
                    setError('Network error while loading conversation.');
                }
            } finally {
                if (activeCacheKeyRef.current === reqKey) {
                    setLoading(false);
                }
            }
        },
        [conversationId, viewerRole]
    );

    useEffect(() => {
        void loadThread(threadCache.has(getCacheKey(viewerRole, conversationId)));
    }, [loadThread, viewerRole, conversationId]);

    useEffect(() => {
        if (refreshSignal > 0) {
            void loadThread(true);
        }
    }, [refreshSignal, loadThread]);

    useEffect(() => {
        const handleVisibility = () => {
            if (document.visibilityState === 'visible') {
                void markRead(false);
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => {
            document.removeEventListener('visibilitychange', handleVisibility);
        };
    }, [markRead]);

    useEffect(() => {
        return () => {
            if (typingStopTimerRef.current) clearTimeout(typingStopTimerRef.current);
            if (otherTypingTimerRef.current) clearTimeout(otherTypingTimerRef.current);
            sendTypingPing(false);
        };
    }, [sendTypingPing]);

    useEffect(() => {
        if (
            !externalMessage ||
            externalMessage.conversationId !== conversationId ||
            externalMessage.seq === lastExternalSeqRef.current
        ) {
            return;
        }
        lastExternalSeqRef.current = externalMessage.seq;

        updateThreadState((prev) => {
            const nextMessages = prev.messages.map((m) =>
                m.offer && m.offer.status === 'pending' && m.offer.id !== externalMessage.message.offerId
                    ? { ...m, offer: { ...m.offer, status: 'superseded' as const } }
                    : m
            );
            const exists = nextMessages.some((m) => m.id === externalMessage.message.id);
            return {
                conversation: {
                    ...prev.conversation,
                    status: 'open',
                    lastMessageAt: externalMessage.message.createdAt,
                    lastMessagePreview: externalMessage.preview,
                    lastMessageSenderRole: 'admin',
                    lastMessageAttachmentCount: 0,
                    latestOfferStatus:
                        externalMessage.message.offer?.status ?? prev.conversation.latestOfferStatus,
                },
                messages: exists ? nextMessages : [...nextMessages, externalMessage.message],
            };
        });

        onLocalPreviewUpdateRef.current?.(
            conversationId,
            externalMessage.preview,
            externalMessage.message.createdAt,
            'admin',
            0
        );
    }, [externalMessage, conversationId, updateThreadState]);

    useEffect(() => {
        const supabase = createClient();
        const channel = supabase
            .channel(`chat-thread-${conversationId}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'chat_messages',
                    filter: `conversation_id=eq.${conversationId}`,
                },
                (payload) => {
                    const row = payload.new as RealtimeMessageRow | null;
                    if (!row || !row.id || !row.created_at) {
                        void loadThread(true);
                        return;
                    }

                    const attCount = Array.isArray(row.attachments) ? row.attachments.length : 0;
                    const isSimpleMessage =
                        (row.message_type === 'text' || row.message_type === 'system') &&
                        attCount === 0 &&
                        !row.offer_id;

                    if (!isSimpleMessage) {
                        void loadThread(true);
                        if (row.sender_role === otherRole) {
                            setOtherTyping(false);
                            if (!isNearBottomRef.current) {
                                setNewIncomingCount((c) => c + 1);
                            }
                            void markRead(false);
                        }
                        return;
                    }

                    const senderRole: 'customer' | 'admin' =
                        row.sender_role === 'admin' ? 'admin' : 'customer';

                    const incoming: ChatMessageDTO = {
                        id: row.id,
                        conversationId,
                        senderId: row.sender_id ?? '',
                        senderRole,
                        messageType: row.message_type === 'system' ? 'system' : 'text',
                        body: typeof row.body === 'string' ? row.body : '',
                        attachments: [],
                        offerId: null,
                        offer: null,
                        createdAt: row.created_at,
                    };

                    const preview = buildLocalPreview(incoming.body, attCount);
                    updateThreadState((prev) => {
                        if (prev.messages.some((m) => m.id === incoming.id)) {
                            return prev;
                        }
                        return {
                            conversation: {
                                ...prev.conversation,
                                lastMessageAt: incoming.createdAt,
                                lastMessagePreview: preview || prev.conversation.lastMessagePreview,
                                lastMessageSenderRole: senderRole,
                                lastMessageAttachmentCount: attCount,
                            },
                            messages: [...prev.messages, incoming],
                        };
                    });

                    if (senderRole === otherRole) {
                        setOtherTyping(false);
                        if (!isNearBottomRef.current) {
                            setNewIncomingCount((c) => c + 1);
                        }
                        if (otherTypingTimerRef.current) {
                            clearTimeout(otherTypingTimerRef.current);
                            otherTypingTimerRef.current = null;
                        }
                        void markRead(false);
                    }

                    if (preview) {
                        onLocalPreviewUpdateRef.current?.(
                            conversationId,
                            preview,
                            incoming.createdAt,
                            senderRole,
                            attCount
                        );
                    }
                }
            )
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'chat_conversations',
                    filter: `id=eq.${conversationId}`,
                },
                (payload) => {
                    const row = payload.new as RealtimeConversationRow | null;
                    if (!row) return;
                    updateThreadState((prev) => ({
                        ...prev,
                        conversation: {
                            ...prev.conversation,
                            status:
                                row.status === 'open' || row.status === 'closed'
                                    ? (row.status as ChatStatus)
                                    : prev.conversation.status,
                            customerLastReadAt:
                                row.customer_last_read_at !== undefined
                                    ? row.customer_last_read_at
                                    : prev.conversation.customerLastReadAt,
                            adminLastReadAt:
                                row.admin_last_read_at !== undefined
                                    ? row.admin_last_read_at
                                    : prev.conversation.adminLastReadAt,
                        },
                    }));
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'chat_typing_status',
                    filter: `conversation_id=eq.${conversationId}`,
                },
                (payload) => {
                    const row = payload.new as RealtimeTypingRow | null;
                    if (!row) return;
                    const typingAt =
                        viewerRole === 'admin' ? row.customer_typing_at : row.admin_typing_at;

                    if (otherTypingTimerRef.current) {
                        clearTimeout(otherTypingTimerRef.current);
                        otherTypingTimerRef.current = null;
                    }

                    if (!typingAt) {
                        setOtherTyping(false);
                        return;
                    }

                    const ageMs = Date.now() - new Date(typingAt).getTime();
                    if (Number.isNaN(ageMs) || ageMs > TYPING_STALE_MS) {
                        setOtherTyping(false);
                        return;
                    }

                    setOtherTyping(true);
                    otherTypingTimerRef.current = setTimeout(() => {
                        setOtherTyping(false);
                    }, TYPING_CLEAR_MS);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'quote_offers',
                    filter: `conversation_id=eq.${conversationId}`,
                },
                () => {
                    void loadThread(true);
                }
            )
            .subscribe();

        return () => {
            void supabase.removeChannel(channel);
        };
    }, [conversationId, viewerRole, otherRole, loadThread, updateThreadState, markRead]);

    useEffect(() => {
        if (unreadDivider && !hasScrolledToUnreadRef.current) {
            if (unreadDividerRef.current) {
                unreadDividerRef.current.scrollIntoView({ behavior: 'auto', block: 'center' });
                hasScrolledToUnreadRef.current = true;
            }
            return;
        }
        if ((thread?.messages.length || otherTyping) && isNearBottomRef.current) {
            bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
        }
    }, [thread?.messages.length, otherTyping, unreadDivider]);

    const handleMessagesScroll = () => {
        const el = scrollContainerRef.current;
        if (!el) return;
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        const nearBottom = distanceFromBottom <= 140;
        isNearBottomRef.current = nearBottom;
        setShowScrollToBottom(distanceFromBottom > 180);
        if (nearBottom) {
            setNewIncomingCount(0);
        }
    };

    const scrollToBottom = () => {
        isNearBottomRef.current = true;
        setNewIncomingCount(0);
        setShowScrollToBottom(false);
        bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    };

    useEffect(() => {
        syncTextareaHeight(textareaRef.current);
    }, [draft, loading, thread?.conversation.status]);

    const allMedia = useMemo<ChatMediaItem[]>(() => {
        if (!thread) return [];
        const seen = new Set<string>();
        const list: ChatMediaItem[] = [];

        for (let i = thread.messages.length - 1; i >= 0; i -= 1) {
            const msg = thread.messages[i];
            for (let j = msg.attachments.length - 1; j >= 0; j -= 1) {
                const url = msg.attachments[j]?.url;
                if (url && !seen.has(url)) {
                    seen.add(url);
                    list.push({
                        url,
                        label: `Photo from ${format(new Date(msg.createdAt), 'MMM d, h:mm a')}`,
                    });
                }
            }
        }

        const refUrl = thread.conversation.specs.referenceImageUrl;
        if (refUrl && !seen.has(refUrl)) {
            seen.add(refUrl);
            list.push({ url: refUrl, label: 'Reference photo' });
        }

        return list;
    }, [thread]);

    useEffect(() => {
        if (!lightboxState || lightboxState.items.length <= 1) return;
        const len = lightboxState.items.length;
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') {
                setLightboxState((prev) =>
                    prev ? { ...prev, index: (prev.index - 1 + len) % len } : null
                );
            } else if (e.key === 'ArrowRight') {
                setLightboxState((prev) =>
                    prev ? { ...prev, index: (prev.index + 1) % len } : null
                );
            }
        };
        window.addEventListener('keydown', handleKey);
        return () => window.removeEventListener('keydown', handleKey);
    }, [lightboxState]);

    const searchMatches = useMemo<string[]>(() => {
        const q = searchQuery.trim().toLowerCase();
        if (!q || !thread) return [];
        return thread.messages
            .filter((msg) => {
                if (msg.body.toLowerCase().includes(q)) return true;
                if (msg.offer?.title.toLowerCase().includes(q)) return true;
                if (msg.offer?.description.toLowerCase().includes(q)) return true;
                return false;
            })
            .map((msg) => msg.id);
    }, [searchQuery, thread]);

    const safeMatchIdx =
        searchMatches.length > 0 ? Math.min(activeMatchIdx, searchMatches.length - 1) : 0;
    const activeMatchId = searchMatches[safeMatchIdx] ?? null;

    useEffect(() => {
        if (!searchOpen || !activeMatchId) return;
        const el = messageRefs.current.get(activeMatchId);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, [searchOpen, activeMatchId]);

    const handleToggleSearch = () => {
        if (searchOpen) {
            setSearchOpen(false);
            setSearchQuery('');
            setActiveMatchIdx(0);
        } else {
            setSearchOpen(true);
            setTimeout(() => searchInputRef.current?.focus(), 0);
        }
    };

    const handleStepMatch = (delta: number) => {
        if (searchMatches.length === 0) return;
        setActiveMatchIdx(
            (prev) => (prev + delta + searchMatches.length) % searchMatches.length
        );
    };

    const handleDraftChange = (nextValue: string) => {
        const sliced = nextValue.slice(0, CHAT_LIMITS.MESSAGE_MAX);
        setDraft(sliced);

        if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
        }

        if (sliced.trim().length > 0) {
            sendTypingPing(true);
            typingStopTimerRef.current = setTimeout(() => {
                sendTypingPing(false);
            }, 3_500);
        } else {
            sendTypingPing(false);
        }
    };

    const handleFileUpload = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        const remaining = CHAT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE - attachments.length;
        if (remaining <= 0) {
            toast.info(`Maximum ${CHAT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} photos per message.`);
            return;
        }

        const toUpload = Array.from(files).slice(0, remaining);
        setUploading(true);

        for (const file of toUpload) {
            if (file.size > CHAT_LIMITS.MAX_ATTACHMENT_BYTES) {
                toast.error(`"${file.name}" is larger than 5 MB.`);
                continue;
            }
            const formData = new FormData();
            formData.append('file', file);
            try {
                const res = await fetch(
                    `/api/chat/conversations/${encodeURIComponent(conversationId)}/upload`,
                    {
                        method: 'POST',
                        body: formData,
                    }
                );
                const payload = (await res.json()) as {
                    path?: string;
                    signedUrl?: string | null;
                    error?: string;
                };
                if (!res.ok || !payload.path) {
                    toast.error(payload.error ?? 'Photo upload failed.');
                    continue;
                }
                setAttachments((prev) => [
                    ...prev,
                    { path: payload.path!, signedUrl: payload.signedUrl ?? null },
                ]);
            } catch {
                toast.error('Unable to upload photo right now.');
            }
        }

        setUploading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleSend = async () => {
        const trimmed = draft.trim();
        const pendingAttachments = [...attachments];
        if ((!trimmed && pendingAttachments.length === 0) || sending || uploading) return;

        if (typingStopTimerRef.current) {
            clearTimeout(typingStopTimerRef.current);
            typingStopTimerRef.current = null;
        }
        isTypingSentRef.current = false;
        lastTypingSentAtRef.current = 0;

        const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const nowIso = new Date().toISOString();
        const attCount = pendingAttachments.length;
        const localPreview = buildLocalPreview(trimmed, attCount);

        const optimisticMessage: ChatMessageDTO = {
            id: tempId,
            conversationId,
            senderId: 'self',
            senderRole: viewerRole,
            messageType: 'text',
            body: trimmed,
            attachments: pendingAttachments.map((a) => ({
                path: a.path,
                url: a.signedUrl,
            })),
            offerId: null,
            offer: null,
            createdAt: nowIso,
        };

        setDraft('');
        setAttachments([]);
        setUnreadDivider(null);
        isNearBottomRef.current = true;
        setNewIncomingCount(0);
        setSending(true);

        updateThreadState((prev) => ({
            conversation: {
                ...prev.conversation,
                lastMessageAt: nowIso,
                lastMessagePreview: localPreview,
                lastMessageSenderRole: viewerRole,
                lastMessageAttachmentCount: attCount,
            },
            messages: [...prev.messages, optimisticMessage],
        }));
        onLocalPreviewUpdateRef.current?.(conversationId, localPreview, nowIso, viewerRole, attCount);

        try {
            const res = await fetch(
                `/api/chat/conversations/${encodeURIComponent(conversationId)}/messages`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        body: trimmed,
                        attachments: pendingAttachments.map((a) => a.path),
                    }),
                }
            );
            const payload = (await res.json()) as {
                message?: ChatMessageDTO;
                preview?: string;
                error?: string;
            };
            if (!res.ok || !payload.message) {
                updateThreadState((prev) => ({
                    ...prev,
                    messages: prev.messages.filter((m) => m.id !== tempId),
                }));
                setDraft(trimmed);
                setAttachments(pendingAttachments);
                toast.error(payload.error ?? 'Unable to send message.');
                return;
            }

            const serverMessage = payload.message;
            const serverPreview = payload.preview ?? localPreview;

            updateThreadState((prev) => {
                const withoutTemp = prev.messages.filter((m) => m.id !== tempId);
                const alreadyExists = withoutTemp.some((m) => m.id === serverMessage.id);
                return {
                    conversation: {
                        ...prev.conversation,
                        lastMessageAt: serverMessage.createdAt,
                        lastMessagePreview: serverPreview,
                        lastMessageSenderRole: viewerRole,
                        lastMessageAttachmentCount: serverMessage.attachments.length,
                    },
                    messages: alreadyExists ? withoutTemp : [...withoutTemp, serverMessage],
                };
            });
            onLocalPreviewUpdateRef.current?.(
                conversationId,
                serverPreview,
                serverMessage.createdAt,
                viewerRole,
                serverMessage.attachments.length
            );
        } catch {
            updateThreadState((prev) => ({
                ...prev,
                messages: prev.messages.filter((m) => m.id !== tempId),
            }));
            setDraft(trimmed);
            setAttachments(pendingAttachments);
            toast.error('Network error while sending message.');
        } finally {
            setSending(false);
        }
    };

    const handleAcceptOffer = async (offer: QuoteOfferDTO) => {
        setOfferBusyId(offer.id);
        try {
            const res = await fetch(`/api/chat/offers/${encodeURIComponent(offer.id)}/respond`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'accept' }),
            });
            const payload = (await res.json()) as { orderId?: string; error?: string };
            if (!res.ok || !payload.orderId) {
                toast.error(payload.error ?? 'Unable to accept offer.');
                await loadThread(true);
                return;
            }
            toast.success('Offer accepted. Taking you to checkout.');
            router.push(`/checkout?orderId=${encodeURIComponent(payload.orderId)}`);
        } catch {
            toast.error('Network error while accepting offer.');
        } finally {
            setOfferBusyId(null);
        }
    };

    const confirmDeclineOffer = async (): Promise<boolean> => {
        if (!declineTarget) return true;
        setOfferBusyId(declineTarget.id);
        try {
            const res = await fetch(
                `/api/chat/offers/${encodeURIComponent(declineTarget.id)}/respond`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'decline' }),
                }
            );
            const payload = (await res.json()) as { error?: string };
            if (!res.ok) {
                toast.error(payload.error ?? 'Unable to decline offer.');
            } else {
                toast.info('Offer declined.');
                await loadThread(true);
                onThreadUpdatedRef.current?.();
            }
        } catch {
            toast.error('Network error while declining offer.');
        } finally {
            setOfferBusyId(null);
            setDeclineTarget(null);
        }
        return true;
    };

    const confirmCancelOffer = async (): Promise<boolean> => {
        if (!cancelTarget) return true;
        setOfferBusyId(cancelTarget.id);
        try {
            const res = await fetch(
                `/api/admin/chat/conversations/${encodeURIComponent(conversationId)}/offers?offerId=${encodeURIComponent(cancelTarget.id)}`,
                { method: 'DELETE' }
            );
            const payload = (await res.json()) as { error?: string };
            if (!res.ok) {
                toast.error(payload.error ?? 'Unable to withdraw offer.');
            } else {
                toast.info('Offer withdrawn.');
                await loadThread(true);
                onThreadUpdatedRef.current?.();
            }
        } catch {
            toast.error('Network error while withdrawing offer.');
        } finally {
            setOfferBusyId(null);
            setCancelTarget(null);
        }
        return true;
    };

    if (loading) {
        return (
            <div className="flex-1 flex flex-col h-full bg-surface min-h-0">
                <div className="px-4 py-3 border-b border-hairline flex items-center gap-3 shrink-0">
                    <div className="w-8 h-8 rounded-lg bg-subtle animate-pulse" />
                    <div className="space-y-1.5 flex-1">
                        <div className="h-4 w-1/3 bg-subtle rounded animate-pulse" />
                        <div className="h-3 w-1/5 bg-subtle rounded animate-pulse" />
                    </div>
                </div>
                <div className="flex-1 p-5 space-y-4">
                    <div className="h-14 w-2/3 bg-canvas rounded-2xl animate-pulse" />
                    <div className="h-10 w-1/2 ml-auto bg-subtle rounded-2xl animate-pulse" />
                    <div className="h-24 w-3/4 bg-canvas rounded-2xl animate-pulse" />
                </div>
            </div>
        );
    }

    if (error || !thread) {
        return (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-surface gap-3 min-h-0">
                <AlertCircle className="w-7 h-7 text-[#9A2C20]" strokeWidth={1.6} aria-hidden="true" />
                <p className="text-sm font-medium text-ink">{error ?? 'Conversation unavailable.'}</p>
                <div className="flex items-center gap-2">
                    {onBack && (
                        <button
                            type="button"
                            onClick={onBack}
                            className="min-h-[40px] px-4 rounded-[10px] border border-border-strong text-xs font-medium text-ink hover:bg-subtle transition-colors"
                        >
                            Back
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => void loadThread(false)}
                        className="min-h-[40px] px-4 rounded-[10px] bg-rose text-surface text-xs font-medium hover:bg-rose-hover transition-colors"
                    >
                        Try again
                    </button>
                </div>
            </div>
        );
    }

    const { conversation, messages } = thread;
    const isClosed = conversation.status === 'closed';
    const specs = conversation.specs;
    const otherLastReadAt =
        viewerRole === 'admin' ? conversation.customerLastReadAt : conversation.adminLastReadAt;
    const otherLastReadMs = otherLastReadAt ? new Date(otherLastReadAt).getTime() : 0;

    const messageGroups: Array<{
        dayKey: string;
        label: string;
        items: ChatMessageDTO[];
    }> = [];
    for (const msg of messages) {
        const dayKey = getDayKey(msg.createdAt);
        const lastGroup = messageGroups[messageGroups.length - 1];
        if (!lastGroup || lastGroup.dayKey !== dayKey) {
            messageGroups.push({
                dayKey,
                label: formatDateSeparator(msg.createdAt),
                items: [msg],
            });
        } else {
            lastGroup.items.push(msg);
        }
    }

    const hasSpecs = Boolean(
        specs.size ||
            specs.base ||
            specs.frosting ||
            (specs.dietary && specs.dietary.length > 0) ||
            specs.cakeMessage ||
            specs.designNotes ||
            specs.referenceImageUrl
    );

    return (
        <div className="flex flex-col h-full bg-surface min-h-0">
            <div className="px-4 py-3 border-b border-hairline bg-surface flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {onBack && (
                        <button
                            type="button"
                            onClick={onBack}
                            aria-label="Back to conversations"
                            className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle transition-colors lg:hidden shrink-0"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setInfoOpen(true)}
                        aria-label="Open chat details and shared media"
                        title="View quote details and shared media"
                        className="min-w-0 flex-1 max-w-full flex items-center justify-between gap-2 px-2 py-1 -mx-1 rounded-xl hover:bg-subtle/70 transition-colors text-left"
                    >
                        <div className="min-w-0">
                            <div className="flex items-center gap-2 min-w-0">
                                <h2 className="font-serif text-lg leading-snug font-medium text-ink truncate">
                                    {conversation.subject}
                                </h2>
                                {isClosed && (
                                    <span className="px-2 py-0.5 rounded-md bg-subtle border border-hairline text-[11px] font-medium text-ink-muted shrink-0">
                                        Closed
                                    </span>
                                )}
                            </div>
                            <p className={`text-xs truncate ${otherTyping ? 'text-rose font-medium' : 'text-ink-muted'}`}>
                                {otherTyping
                                    ? 'typing...'
                                    : `${
                                          viewerRole === 'admin' && conversation.customer
                                              ? `${conversation.customer.name} · `
                                              : ''
                                      }${TOPIC_LABELS[conversation.topic] ?? 'Message'}`}
                            </p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                </div>

                {headerActions && <div className="flex items-center gap-2 shrink-0">{headerActions}</div>}
            </div>

            {searchOpen && (
                <div className="px-3 sm:px-4 py-2 border-b border-hairline bg-canvas/80 flex items-center gap-2 shrink-0">
                    <div className="relative flex-1 min-w-0">
                        <Search
                            className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                            aria-hidden="true"
                        />
                        <input
                            ref={searchInputRef}
                            type="text"
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setActiveMatchIdx(0);
                            }}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleStepMatch(e.shiftKey ? -1 : 1);
                                } else if (e.key === 'Escape') {
                                    handleToggleSearch();
                                }
                            }}
                            placeholder="Search messages..."
                            aria-label="Search messages in this conversation"
                            className="w-full h-9 pl-8 pr-3 rounded-[10px] border border-border-strong bg-surface text-xs text-ink placeholder:text-ink-muted focus:border-ink focus-visible:outline-none"
                        />
                    </div>
                    {searchQuery.trim() && (
                        <span className="text-[11px] font-medium text-ink-muted tabular-nums shrink-0 whitespace-nowrap">
                            {searchMatches.length > 0
                                ? `${safeMatchIdx + 1} / ${searchMatches.length}`
                                : '0 matches'}
                        </span>
                    )}
                    <button
                        type="button"
                        disabled={searchMatches.length === 0}
                        onClick={() => handleStepMatch(-1)}
                        aria-label="Previous match"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-40 shrink-0"
                    >
                        <ChevronUp className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        disabled={searchMatches.length === 0}
                        onClick={() => handleStepMatch(1)}
                        aria-label="Next match"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg border border-hairline bg-surface text-ink-secondary hover:text-ink hover:bg-subtle disabled:opacity-40 shrink-0"
                    >
                        <ChevronDown className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleSearch}
                        aria-label="Close search"
                        className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-secondary hover:text-ink hover:bg-subtle shrink-0"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                </div>
            )}

            <div className="flex-1 min-h-0 flex flex-col chat-wallpaper">
            <div className="relative flex-1 min-h-0 flex flex-col">
            <div
                ref={scrollContainerRef}
                onScroll={handleMessagesScroll}
                className="flex-1 overflow-y-auto px-3 sm:px-6 pt-4 pb-2 min-h-0"
            >
                {hasSpecs && (
                    <div className="mb-3 rounded-2xl border border-hairline bg-surface p-3.5 flex items-start gap-3">
                        {specs.referenceImageUrl && (
                            <button
                                type="button"
                                onClick={() =>
                                    setLightboxState({
                                        items: [{ url: specs.referenceImageUrl!, label: 'Reference photo' }],
                                        index: 0,
                                    })
                                }
                                className="relative w-16 h-16 rounded-xl overflow-hidden border border-hairline bg-subtle shrink-0"
                                aria-label="View reference photo"
                            >
                                <Image
                                    src={specs.referenceImageUrl}
                                    alt={conversation.subject}
                                    fill
                                    sizes="64px"
                                    className="object-cover"
                                    unoptimized
                                />
                            </button>
                        )}
                        <div className="min-w-0 flex-1 space-y-1">
                            <p className="text-[11px] font-semibold text-ink-muted">
                                Quote details
                            </p>
                            <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-secondary">
                                {specs.size && <span>Size: <strong className="font-medium text-ink">{specs.size}</strong></span>}
                                {specs.base && <span>Flavor: <strong className="font-medium text-ink">{specs.base}</strong></span>}
                                {specs.frosting && <span>Frosting: <strong className="font-medium text-ink">{specs.frosting}</strong></span>}
                                {typeof specs.quantity === 'number' && (
                                    <span className="tabular-nums">Qty: <strong className="font-medium text-ink">{specs.quantity}</strong></span>
                                )}
                                {typeof specs.estimatedPrice === 'number' && specs.estimatedPrice > 0 && (
                                    <span className="tabular-nums">Est: <strong className="font-medium text-ink">{formatCurrency(specs.estimatedPrice)}</strong></span>
                                )}
                            </div>
                            {specs.dietary && specs.dietary.length > 0 && (
                                <p className="text-xs text-ink-muted">
                                    Dietary: {specs.dietary.join(', ')}
                                </p>
                            )}
                            {specs.cakeMessage && (
                                <p className="text-xs text-ink-secondary">
                                    Message on cake: &ldquo;{specs.cakeMessage}&rdquo;
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {messages.length === 0 ? (
                    <div className="py-12 text-center text-sm text-ink-muted">
                        No messages yet. Write a message below.
                    </div>
                ) : (
                    messageGroups.map((group) => (
                        <div key={group.dayKey} className="relative">
                            <div className="sticky top-2 z-10 flex justify-center my-2.5 pointer-events-none">
                                <span className="px-3 py-1 rounded-full bg-surface/92 backdrop-blur-sm border border-hairline text-[11px] font-medium text-ink-muted shadow-[0_1px_4px_rgba(35,26,27,0.08)]">
                                    {group.label}
                                </span>
                            </div>

                            {group.items.map((msg, itemIndex) => {
                                const prevMsg = itemIndex > 0 ? group.items[itemIndex - 1] : null;
                                const sameSenderAsPrev =
                                    prevMsg !== null &&
                                    prevMsg.messageType !== 'system' &&
                                    msg.messageType !== 'system' &&
                                    prevMsg.senderRole === msg.senderRole;

                                const isMine = msg.senderRole === viewerRole;
                                const isPending = msg.id.startsWith('temp-');
                                const msgMs = new Date(msg.createdAt).getTime();
                                const isRead =
                                    !isPending && otherLastReadMs > 0 && otherLastReadMs >= msgMs;
                                const timeLabel = format(new Date(msg.createdAt), 'h:mm a');
                                const hasAttachments = msg.attachments.length > 0;
                                const isImageOnly = hasAttachments && !msg.body;
                                const unreadBanner =
                                    unreadDivider && unreadDivider.messageId === msg.id ? (
                                        <div
                                            ref={unreadDividerRef}
                                            role="status"
                                            className="flex items-center gap-2.5 my-3"
                                        >
                                            <span className="h-px bg-blush-border flex-1" aria-hidden="true" />
                                            <span className="px-3 py-1 rounded-full bg-blush border border-blush-border text-[11px] font-medium text-rose shadow-[var(--shadow-soft)] whitespace-nowrap">
                                                {unreadDivider.count === 1
                                                    ? '1 unread message'
                                                    : `${unreadDivider.count} unread messages`}
                                            </span>
                                            <span className="h-px bg-blush-border flex-1" aria-hidden="true" />
                                        </div>
                                    ) : null;

                                if (msg.messageType === 'system') {
                                    return (
                                        <div key={msg.id}>
                                            {unreadBanner}
                                            <div className="flex justify-center my-2">
                                                <span className="px-3 py-1 rounded-full bg-surface border border-hairline text-[11px] text-ink-muted text-center max-w-[90%]">
                                                    {msg.body}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                }

                                if (msg.messageType === 'offer' && msg.offer) {
                                    const isActiveMatch = msg.id === activeMatchId;
                                    return (
                                        <div key={msg.id}>
                                            {unreadBanner}
                                            <div
                                                ref={(node) => {
                                                    if (node) messageRefs.current.set(msg.id, node);
                                                    else messageRefs.current.delete(msg.id);
                                                }}
                                                className={`flex flex-col gap-1 ${
                                                    sameSenderAsPrev ? 'mt-1' : 'mt-3'
                                                } ${isMine ? 'items-end' : 'items-start'}`}
                                            >
                                                <div className={`rounded-2xl ${isActiveMatch ? 'ring-2 ring-rose/60 ring-offset-2 ring-offset-canvas' : ''}`}>
                                                    <OfferCard
                                                        offer={msg.offer}
                                                        viewerRole={viewerRole}
                                                        busy={offerBusyId === msg.offer.id}
                                                        onAccept={(o) => void handleAcceptOffer(o)}
                                                        onDecline={(o) => setDeclineTarget(o)}
                                                        onCancel={(o) => setCancelTarget(o)}
                                                        onRecordOffline={(o) => onAdminRecordOffline?.(o)}
                                                    />
                                                </div>
                                                <span className="inline-flex items-center gap-1 px-1 text-[10px] leading-none text-ink-muted tabular-nums">
                                                    {timeLabel}
                                                    {isMine && (
                                                        <ReceiptIcon
                                                            isPending={isPending}
                                                            isRead={isRead}
                                                        />
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    );
                                }

                                const isActiveMatch = msg.id === activeMatchId;
                                const attCount = msg.attachments.length;
                                const imageFrameBorder = isMine
                                    ? 'border border-blush-border'
                                    : 'border border-hairline';
                                const messagePhotos: ChatMediaItem[] = msg.attachments
                                    .filter((a): a is { path: string; url: string } => Boolean(a.url))
                                    .map((a) => ({
                                        url: a.url,
                                        label: `Photo from ${format(new Date(msg.createdAt), 'MMM d, h:mm a')}`,
                                    }));

                                return (
                                    <div key={msg.id}>
                                        {unreadBanner}
                                        <div
                                            ref={(node) => {
                                            if (node) messageRefs.current.set(msg.id, node);
                                            else messageRefs.current.delete(msg.id);
                                        }}
                                        className={`flex flex-col ${
                                            sameSenderAsPrev ? 'mt-1' : 'mt-3'
                                        } ${isMine ? 'items-end' : 'items-start'}`}
                                    >
                                        <div
                                            className={`relative max-w-[85%] sm:max-w-[70%] rounded-2xl transition-opacity shadow-[0_1px_2px_rgba(35,26,27,0.04)] ${
                                                isImageOnly ? 'p-1.5' : hasAttachments ? 'p-1.5 pb-2' : 'px-3 py-2'
                                            } ${
                                                isMine
                                                    ? `bg-blush border border-blush-border text-ink rounded-br-sm ${isPending ? 'opacity-80' : 'opacity-100'}`
                                                    : 'bg-surface border border-hairline text-ink rounded-bl-sm'
                                            } ${isActiveMatch ? 'ring-2 ring-rose/60 ring-offset-2 ring-offset-canvas' : ''}`}
                                        >
                                            {hasAttachments && (
                                                <div
                                                    className={`relative ${
                                                        attCount === 1
                                                            ? 'w-[230px] sm:w-[270px]'
                                                            : 'w-[250px] sm:w-[290px] grid grid-cols-2 gap-1'
                                                    } ${msg.body ? 'mb-2' : ''}`}
                                                >
                                                    {msg.attachments.map((att, attIdx) => {
                                                        const isThreeHero = attCount === 3 && attIdx === 0;
                                                        const tileAspect =
                                                            attCount === 1
                                                                ? 'w-full aspect-[4/3]'
                                                                : isThreeHero
                                                                  ? 'col-span-2 aspect-[16/10]'
                                                                  : 'aspect-square';
                                                        const photoIndex = att.url
                                                            ? messagePhotos.findIndex((p) => p.url === att.url)
                                                            : -1;

                                                        return att.url ? (
                                                            <button
                                                                key={att.path}
                                                                type="button"
                                                                onClick={() => {
                                                                    if (photoIndex >= 0) {
                                                                        setLightboxState({
                                                                            items: messagePhotos,
                                                                            index: photoIndex,
                                                                        });
                                                                    }
                                                                }}
                                                                className={`relative ${tileAspect} rounded-xl overflow-hidden bg-surface ${imageFrameBorder}`}
                                                                aria-label="Open attached photo"
                                                            >
                                                                <Image
                                                                    src={att.url}
                                                                    alt="Attached reference photo"
                                                                    fill
                                                                    sizes="290px"
                                                                    className="object-cover"
                                                                    unoptimized
                                                                />
                                                            </button>
                                                        ) : (
                                                            <div
                                                                key={att.path}
                                                                className={`${tileAspect} rounded-xl bg-subtle ${imageFrameBorder} flex items-center justify-center text-[11px] text-ink-muted`}
                                                            >
                                                                Photo unavailable
                                                            </div>
                                                        );
                                                    })}

                                                    {isImageOnly && (
                                                        <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-espresso/70 text-surface text-[10px] leading-none tabular-nums pointer-events-none">
                                                            {timeLabel}
                                                            {isMine && (
                                                                <ReceiptIcon
                                                                    isPending={isPending}
                                                                    isRead={isRead}
                                                                    onImage
                                                                />
                                                            )}
                                                        </span>
                                                    )}
                                                </div>
                                            )}

                                            {msg.body && (
                                                <div
                                                    className={`text-sm leading-relaxed whitespace-pre-wrap break-words [overflow-wrap:anywhere] after:content-[''] after:block after:clear-both ${
                                                        hasAttachments ? 'px-1.5' : ''
                                                    }`}
                                                >
                                                    <span>
                                                        {renderHighlightedText(
                                                            msg.body,
                                                            searchOpen ? searchQuery : ''
                                                        )}
                                                    </span>
                                                    <span className="float-right ml-2.5 mt-1.5 inline-flex items-center gap-1 text-[10px] leading-none tabular-nums select-none text-ink-muted">
                                                        {timeLabel}
                                                        {isMine && (
                                                            <ReceiptIcon
                                                                isPending={isPending}
                                                                isRead={isRead}
                                                            />
                                                        )}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    ))
                )}

                {otherTyping && (
                    <div className="flex items-start mt-2.5" aria-live="polite" aria-label="Typing">
                        <div className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-surface border border-hairline">
                            <span className="w-1.5 h-1.5 rounded-full bg-ink-muted motion-safe:animate-bounce [animation-delay:-0.2s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-ink-muted motion-safe:animate-bounce [animation-delay:-0.1s]" />
                            <span className="w-1.5 h-1.5 rounded-full bg-ink-muted motion-safe:animate-bounce" />
                        </div>
                    </div>
                )}

                <div ref={bottomRef} />
            </div>

            <AnimatePresence>
                {showScrollToBottom && (
                    <motion.button
                        key="scroll-to-bottom"
                        type="button"
                        onClick={scrollToBottom}
                        aria-label={
                            newIncomingCount > 0
                                ? `Scroll to latest (${newIncomingCount} new)`
                                : 'Scroll to latest messages'
                        }
                        initial={{ opacity: 0, y: 8, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.9 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                        className="absolute right-3.5 bottom-3 sm:right-5 sm:bottom-4 z-20 w-10 h-10 rounded-full bg-surface/95 backdrop-blur-sm border border-hairline text-ink-secondary hover:text-rose hover:border-blush-border shadow-[0_4px_14px_-4px_rgba(35,26,27,0.18)] inline-flex items-center justify-center transition-colors"
                    >
                        <ChevronDown className="w-5 h-5" strokeWidth={1.9} aria-hidden="true" />
                        {newIncomingCount > 0 && (
                            <span className="absolute -top-1.5 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose text-surface text-[10px] font-semibold inline-flex items-center justify-center tabular-nums">
                                {newIncomingCount > 9 ? '9+' : newIncomingCount}
                            </span>
                        )}
                    </motion.button>
                )}
            </AnimatePresence>
            </div>

            {isClosed ? (
                <div className="mx-3 mb-[max(0.75rem,env(safe-area-inset-bottom))] px-4 py-2.5 rounded-2xl border border-hairline bg-surface/92 backdrop-blur-sm text-center text-xs text-ink-muted shrink-0 shadow-[var(--shadow-soft)]">
                    This conversation is closed.
                    {viewerRole === 'customer' ? ' Start a new message if you need anything else.' : ' Reopen it from Chat details to reply.'}
                </div>
            ) : (
                <div className="px-3 pt-1.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-4 space-y-2 shrink-0">
                    {attachments.length > 0 && (
                        <div className="inline-flex max-w-full items-center gap-2 p-2 rounded-2xl bg-surface/95 backdrop-blur-sm border border-hairline shadow-[var(--shadow-soft)] overflow-x-auto scrollbar-hide">
                            {attachments.map((att) => (
                                <div
                                    key={att.path}
                                    className="relative w-14 h-14 rounded-xl overflow-hidden border border-hairline bg-canvas shrink-0"
                                >
                                    {att.signedUrl && (
                                        <Image
                                            src={att.signedUrl}
                                            alt="Selected attachment"
                                            fill
                                            sizes="56px"
                                            className="object-cover"
                                            unoptimized
                                        />
                                    )}
                                    <button
                                        type="button"
                                        aria-label="Remove photo"
                                        onClick={() =>
                                            setAttachments((prev) =>
                                                prev.filter((item) => item.path !== att.path)
                                            )
                                        }
                                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-surface/95 border border-hairline text-ink flex items-center justify-center shadow-sm"
                                    >
                                        <X className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="flex items-end gap-2">
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp,image/avif"
                            multiple
                            className="hidden"
                            onChange={(e) => void handleFileUpload(e.target.files)}
                        />

                        <div className="flex-1 min-h-[46px] flex items-end gap-1 rounded-[24px] bg-surface border border-hairline shadow-[0_2px_10px_-3px_rgba(35,26,27,0.10)] pl-4 pr-1 py-1 focus-within:border-rose/45 focus-within:ring-2 focus-within:ring-rose/25 transition-colors">
                            <textarea
                                ref={textareaRef}
                                rows={1}
                                maxLength={CHAT_LIMITS.MESSAGE_MAX}
                                value={draft}
                                onChange={(e) => handleDraftChange(e.target.value)}
                                onBlur={() => {
                                    if (typingStopTimerRef.current) {
                                        clearTimeout(typingStopTimerRef.current);
                                        typingStopTimerRef.current = null;
                                    }
                                    sendTypingPing(false);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                        e.preventDefault();
                                        void handleSend();
                                    }
                                }}
                                placeholder="Write a message..."
                                aria-label="Message"
                                className="flex-1 min-h-[36px] py-2 bg-transparent border-0 focus:outline-none text-sm leading-5 text-ink placeholder:text-ink-muted resize-none overflow-y-hidden"
                            />

                            <button
                                type="button"
                                disabled={
                                    uploading ||
                                    attachments.length >= CHAT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE
                                }
                                aria-label="Attach photo"
                                title="Attach up to 3 photos"
                                onClick={() => fileInputRef.current?.click()}
                                className="w-9 h-9 rounded-full inline-flex items-center justify-center text-ink-muted hover:text-rose hover:bg-blush/60 disabled:opacity-40 transition-colors shrink-0"
                            >
                                {uploading ? (
                                    <Loader2 className="w-[18px] h-[18px] animate-spin" aria-hidden="true" />
                                ) : (
                                    <ImagePlus className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
                                )}
                            </button>
                        </div>

                        <button
                            type="button"
                            disabled={
                                sending ||
                                uploading ||
                                (!draft.trim() && attachments.length === 0)
                            }
                            aria-label="Send message"
                            onClick={() => void handleSend()}
                            className="w-[46px] h-[46px] rounded-full bg-rose text-surface hover:bg-rose-hover disabled:opacity-45 shadow-[0_3px_10px_-2px_rgba(148,46,84,0.35)] inline-flex items-center justify-center transition-colors shrink-0"
                        >
                            {sending ? (
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Send className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>
            )}
            </div>

            <AlertModal
                isOpen={Boolean(declineTarget)}
                onClose={() => setDeclineTarget(null)}
                title="Decline this offer?"
                message={`Decline the RM ${declineTarget?.quotedPrice.toFixed(2) ?? '0.00'} quote for ${declineTarget?.title ?? 'this item'}? You can keep chatting for a revised quote.`}
                type="confirm"
                confirmText="Decline offer"
                onConfirm={confirmDeclineOffer}
            />

            <AlertModal
                isOpen={Boolean(cancelTarget)}
                onClose={() => setCancelTarget(null)}
                title="Withdraw offer?"
                message={`Withdraw the pending quote for ${cancelTarget?.title ?? 'this item'}? The customer will see that it was withdrawn.`}
                type="delete"
                confirmText="Withdraw"
                onConfirm={confirmCancelOffer}
            />

            <ChatInfoDrawer
                isOpen={infoOpen}
                onClose={() => setInfoOpen(false)}
                conversation={conversation}
                messages={messages}
                media={allMedia}
                viewerRole={viewerRole}
                onOpenMedia={(index) => {
                    setInfoOpen(false);
                    setLightboxState({ items: allMedia, index });
                }}
                onStartSearch={() => {
                    setSearchOpen(true);
                    setTimeout(() => searchInputRef.current?.focus(), 0);
                }}
                onToggleStatus={onToggleStatus}
            />

            <Modal
                isOpen={Boolean(lightboxState && lightboxState.items[lightboxState.index])}
                onClose={() => setLightboxState(null)}
                size="xl"
                ariaLabel="Photo preview"
            >
                <div className="relative bg-canvas flex flex-col items-center justify-center p-3 sm:p-5 max-h-[85vh]">
                    {lightboxState && lightboxState.items.length > 1 && (
                        <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-surface border border-hairline text-ink text-xs font-medium tabular-nums shadow-[var(--shadow-soft)]">
                            {lightboxState.index + 1} / {lightboxState.items.length}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={() => setLightboxState(null)}
                        aria-label="Close photo preview"
                        className="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-surface border border-hairline text-ink flex items-center justify-center hover:bg-subtle transition-colors shadow-[var(--shadow-soft)]"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                    </button>

                    {lightboxState && lightboxState.items.length > 1 && (
                        <>
                            <button
                                type="button"
                                onClick={() =>
                                    setLightboxState((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  index:
                                                      (prev.index - 1 + prev.items.length) %
                                                      prev.items.length,
                                              }
                                            : null
                                    )
                                }
                                aria-label="Previous photo"
                                className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-surface border border-hairline text-ink flex items-center justify-center hover:bg-subtle transition-colors shadow-[var(--shadow-soft)]"
                            >
                                <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                            </button>
                            <button
                                type="button"
                                onClick={() =>
                                    setLightboxState((prev) =>
                                        prev
                                            ? {
                                                  ...prev,
                                                  index: (prev.index + 1) % prev.items.length,
                                              }
                                            : null
                                    )
                                }
                                aria-label="Next photo"
                                className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-surface border border-hairline text-ink flex items-center justify-center hover:bg-subtle transition-colors shadow-[var(--shadow-soft)]"
                            >
                                <ChevronRight className="w-5 h-5" aria-hidden="true" />
                            </button>
                        </>
                    )}

                    {lightboxState && lightboxState.items[lightboxState.index] && (
                        <div className="relative w-full h-[65vh] sm:h-[72vh]">
                            <Image
                                src={lightboxState.items[lightboxState.index].url}
                                alt={lightboxState.items[lightboxState.index].label}
                                fill
                                sizes="90vw"
                                className="object-contain"
                                unoptimized
                            />
                        </div>
                    )}
                </div>
            </Modal>
        </div>
    );
}
