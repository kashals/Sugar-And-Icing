import { createAdminClient } from '@/lib/supabase/admin';
import { CHAT_LIMITS, sanitizePlainText } from '@/lib/input-guards';
import { isValidChatAttachmentPath, signChatAttachmentPaths } from '@/lib/chat-media';
import { isAllowedChatReferenceImageUrl } from '@/lib/validations';
import type { Json } from '@/types/supabase';

export type ChatTopic = 'custom_cake' | 'treat_quote' | 'general';
export type ChatStatus = 'open' | 'closed';
export type OfferStatus = 'pending' | 'accepted' | 'declined' | 'expired' | 'superseded' | 'cancelled';

export interface ChatSpecs {
    size?: string;
    base?: string;
    frosting?: string;
    dietary?: string[];
    cakeMessage?: string;
    designNotes?: string;
    quantity?: number;
    estimatedPrice?: number;
    referenceImageUrl?: string;
}

export interface ChatCustomerSummary {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    avatarUrl: string | null;
}

export interface QuoteOfferDTO {
    id: string;
    conversationId: string;
    title: string;
    description: string;
    quantity: number;
    quotedPrice: number;
    deliveryType: 'pickup' | 'delivery';
    expiresAt: string;
    status: OfferStatus;
    orderId: string | null;
    respondedAt: string | null;
    createdAt: string;
}

export interface ChatAttachmentDTO {
    path: string;
    url: string | null;
}

export interface ChatMessageDTO {
    id: string;
    conversationId: string;
    senderId: string;
    senderRole: 'customer' | 'admin';
    messageType: 'text' | 'quote_request' | 'offer' | 'system';
    body: string;
    attachments: ChatAttachmentDTO[];
    offerId: string | null;
    offer: QuoteOfferDTO | null;
    createdAt: string;
}

export interface ChatConversationSummary {
    id: string;
    customerId: string;
    customer?: ChatCustomerSummary;
    topic: ChatTopic;
    subject: string;
    productId: string | null;
    specs: ChatSpecs;
    status: ChatStatus;
    lastMessageAt: string;
    lastMessagePreview: string;
    lastMessageSenderRole: 'customer' | 'admin' | null;
    lastMessageAttachmentCount: number;
    customerUnreadCount: number;
    adminUnreadCount: number;
    customerLastReadAt: string | null;
    adminLastReadAt: string | null;
    latestOfferStatus: OfferStatus | null;
    createdAt: string;
}

export interface ChatThreadDetail {
    conversation: ChatConversationSummary;
    messages: ChatMessageDTO[];
    firstUnreadMessageId?: string | null;
    unreadCountOnOpen?: number;
}

export interface ServiceResult<T> {
    data?: T;
    error?: string;
    status?: number;
}

function mapOfferRow(row: {
    id: string;
    conversation_id: string;
    title: string;
    description: string;
    quantity: number;
    quoted_price: number;
    delivery_type: string;
    expires_at: string;
    status: string;
    order_id: string | null;
    responded_at: string | null;
    created_at: string;
}): QuoteOfferDTO {
    return {
        id: row.id,
        conversationId: row.conversation_id,
        title: row.title,
        description: row.description,
        quantity: row.quantity,
        quotedPrice: Number(row.quoted_price),
        deliveryType: row.delivery_type === 'delivery' ? 'delivery' : 'pickup',
        expiresAt: row.expires_at,
        status: row.status as OfferStatus,
        orderId: row.order_id,
        respondedAt: row.responded_at,
        createdAt: row.created_at,
    };
}

function buildPreview(text: string, attachmentCount: number): string {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean) return clean.slice(0, 90);
    if (attachmentCount === 1) return 'Sent a photo';
    if (attachmentCount > 1) return `Sent ${attachmentCount} photos`;
    return '';
}

function sanitizeSpecs(raw?: ChatSpecs): ChatSpecs {
    if (!raw) return {};
    const cleaned: ChatSpecs = {};
    if (raw.size) cleaned.size = sanitizePlainText(raw.size, 60);
    if (raw.base) cleaned.base = sanitizePlainText(raw.base, 80);
    if (raw.frosting) cleaned.frosting = sanitizePlainText(raw.frosting, 80);
    if (Array.isArray(raw.dietary) && raw.dietary.length > 0) {
        cleaned.dietary = raw.dietary.map((d) => sanitizePlainText(d, 40)).filter(Boolean).slice(0, 8);
    }
    if (raw.cakeMessage) cleaned.cakeMessage = sanitizePlainText(raw.cakeMessage, 60);
    if (raw.designNotes) {
        cleaned.designNotes = sanitizePlainText(raw.designNotes, 500, { allowNewlines: true });
    }
    if (typeof raw.quantity === 'number' && Number.isFinite(raw.quantity)) {
        cleaned.quantity = Math.min(100, Math.max(1, Math.round(raw.quantity)));
    }
    if (typeof raw.estimatedPrice === 'number' && Number.isFinite(raw.estimatedPrice)) {
        cleaned.estimatedPrice = Math.min(10000, Math.max(0, Math.round(raw.estimatedPrice * 100) / 100));
    }
    if (raw.referenceImageUrl && isAllowedChatReferenceImageUrl(raw.referenceImageUrl)) {
        cleaned.referenceImageUrl = raw.referenceImageUrl;
    }
    return cleaned;
}

export async function expireOverdueOffers(
    admin: ReturnType<typeof createAdminClient>,
    conversationId?: string
): Promise<void> {
    let query = admin
        .from('quote_offers')
        .update({ status: 'expired' })
        .eq('status', 'pending')
        .lte('expires_at', new Date().toISOString());

    if (conversationId) {
        query = query.eq('conversation_id', conversationId);
    }

    const { error } = await query;
    if (error) {
        console.error('Failed to expire overdue offers:', error.message);
    }
}

export async function listCustomerConversations(
    customerId: string
): Promise<ServiceResult<ChatConversationSummary[]>> {
    const admin = createAdminClient();
    const { data: convos, error } = await admin
        .from('chat_conversations')
        .select('*')
        .eq('customer_id', customerId)
        .order('last_message_at', { ascending: false })
        .limit(50);

    if (error) {
        console.error('Failed to list customer conversations:', error.message);
        return { error: 'Unable to load messages.', status: 500 };
    }

    const ids = (convos ?? []).map((c) => c.id);
    const latestOfferMap = new Map<string, OfferStatus>();
    if (ids.length > 0) {
        const { data: offers } = await admin
            .from('quote_offers')
            .select('conversation_id, status, expires_at, created_at')
            .in('conversation_id', ids)
            .order('created_at', { ascending: false });

        for (const offer of offers ?? []) {
            if (latestOfferMap.has(offer.conversation_id)) continue;
            const isExpired =
                offer.status === 'pending' && new Date(offer.expires_at).getTime() <= Date.now();
            latestOfferMap.set(
                offer.conversation_id,
                isExpired ? 'expired' : (offer.status as OfferStatus)
            );
        }
    }

    return {
        data: (convos ?? []).map((c) => ({
            id: c.id,
            customerId: c.customer_id,
            topic: c.topic as ChatTopic,
            subject: c.subject,
            productId: c.product_id,
            specs: (c.specs as ChatSpecs) ?? {},
            status: c.status as ChatStatus,
            lastMessageAt: c.last_message_at,
            lastMessagePreview: c.last_message_preview,
            lastMessageSenderRole:
                c.last_message_sender_role === 'admin' || c.last_message_sender_role === 'customer'
                    ? c.last_message_sender_role
                    : null,
            lastMessageAttachmentCount: c.last_message_attachment_count ?? 0,
            customerUnreadCount: c.customer_unread_count,
            adminUnreadCount: c.admin_unread_count,
            customerLastReadAt: c.customer_last_read_at,
            adminLastReadAt: c.admin_last_read_at,
            latestOfferStatus: latestOfferMap.get(c.id) ?? null,
            createdAt: c.created_at,
        })),
    };
}

export async function listAdminConversations(): Promise<
    ServiceResult<{ conversations: ChatConversationSummary[]; totalUnread: number }>
> {
    const admin = createAdminClient();
    const { data: convos, error } = await admin
        .from('chat_conversations')
        .select('*')
        .order('last_message_at', { ascending: false })
        .limit(100);

    if (error) {
        console.error('Failed to list admin conversations:', error.message);
        return { error: 'Unable to load customer messages.', status: 500 };
    }

    const customerIds = Array.from(new Set((convos ?? []).map((c) => c.customer_id)));
    const convoIds = (convos ?? []).map((c) => c.id);

    const [profilesRes, offersRes] = await Promise.all([
        customerIds.length > 0
            ? admin
                  .from('profiles')
                  .select('id, first_name, last_name, email, phone, avatar_url')
                  .in('id', customerIds)
            : Promise.resolve({ data: null }),
        convoIds.length > 0
            ? admin
                  .from('quote_offers')
                  .select('conversation_id, status, expires_at, created_at')
                  .in('conversation_id', convoIds)
                  .order('created_at', { ascending: false })
            : Promise.resolve({ data: null }),
    ]);

    const profileMap = new Map<string, ChatCustomerSummary>();
    for (const p of profilesRes.data ?? []) {
        const fullName = [p.first_name, p.last_name].filter(Boolean).join(' ').trim();
        profileMap.set(p.id, {
            id: p.id,
            name: fullName || p.email || 'Customer',
            email: p.email,
            phone: p.phone,
            avatarUrl: p.avatar_url,
        });
    }

    const latestOfferMap = new Map<string, OfferStatus>();
    for (const offer of offersRes.data ?? []) {
        if (latestOfferMap.has(offer.conversation_id)) continue;
        const isExpired =
            offer.status === 'pending' && new Date(offer.expires_at).getTime() <= Date.now();
        latestOfferMap.set(
            offer.conversation_id,
            isExpired ? 'expired' : (offer.status as OfferStatus)
        );
    }

    const conversations: ChatConversationSummary[] = (convos ?? []).map((c) => ({
        id: c.id,
        customerId: c.customer_id,
        customer: profileMap.get(c.customer_id),
        topic: c.topic as ChatTopic,
        subject: c.subject,
        productId: c.product_id,
        specs: (c.specs as ChatSpecs) ?? {},
        status: c.status as ChatStatus,
        lastMessageAt: c.last_message_at,
        lastMessagePreview: c.last_message_preview,
        lastMessageSenderRole:
            c.last_message_sender_role === 'admin' || c.last_message_sender_role === 'customer'
                ? c.last_message_sender_role
                : null,
        lastMessageAttachmentCount: c.last_message_attachment_count ?? 0,
        customerUnreadCount: c.customer_unread_count,
        adminUnreadCount: c.admin_unread_count,
        customerLastReadAt: c.customer_last_read_at,
        adminLastReadAt: c.admin_last_read_at,
        latestOfferStatus: latestOfferMap.get(c.id) ?? null,
        createdAt: c.created_at,
    }));

    const totalUnread = conversations.reduce((sum, c) => sum + c.adminUnreadCount, 0);
    return { data: { conversations, totalUnread } };
}

export async function createConversation(input: {
    customerId: string;
    topic: ChatTopic;
    subject: string;
    productId?: string | null;
    specs?: ChatSpecs;
    message: string;
}): Promise<ServiceResult<{ conversationId: string }>> {
    const admin = createAdminClient();

    const { count: openCount, error: countError } = await admin
        .from('chat_conversations')
        .select('id', { count: 'exact', head: true })
        .eq('customer_id', input.customerId)
        .eq('status', 'open');

    if (countError) {
        console.error('Open conversation count failed:', countError.message);
        return { error: 'Unable to start conversation right now.', status: 500 };
    }

    if ((openCount ?? 0) >= CHAT_LIMITS.MAX_OPEN_CONVERSATIONS_PER_CUSTOMER) {
        return {
            error: `You already have ${CHAT_LIMITS.MAX_OPEN_CONVERSATIONS_PER_CUSTOMER} open conversations. Please continue an existing chat or wait for one to close.`,
            status: 429,
        };
    }

    let validProductId: string | null = null;
    if (input.productId) {
        const { data: product } = await admin
            .from('products')
            .select('id')
            .eq('id', input.productId)
            .maybeSingle();
        if (product) validProductId = product.id;
    }

    const cleanSubject = sanitizePlainText(input.subject, CHAT_LIMITS.SUBJECT_MAX);
    const cleanMessage = sanitizePlainText(input.message, CHAT_LIMITS.MESSAGE_MAX, {
        allowNewlines: true,
    });
    const cleanSpecs = sanitizeSpecs(input.specs);
    const preview = buildPreview(cleanMessage, 0);
    const nowIso = new Date().toISOString();

    const { data: convo, error: convoError } = await admin
        .from('chat_conversations')
        .insert({
            customer_id: input.customerId,
            topic: input.topic,
            subject: cleanSubject || 'Quote request',
            product_id: validProductId,
            specs: cleanSpecs as unknown as NonNullable<Json>,
            status: 'open',
            last_message_at: nowIso,
            last_message_preview: preview,
            last_message_sender_role: 'customer',
            last_message_attachment_count: 0,
            customer_unread_count: 0,
            admin_unread_count: 1,
            customer_last_read_at: nowIso,
            updated_at: nowIso,
        })
        .select('id')
        .single();

    if (convoError || !convo) {
        console.error('Conversation insert failed:', convoError?.message);
        return { error: 'Unable to start conversation.', status: 500 };
    }

    const messageType = input.topic === 'general' ? 'text' : 'quote_request';
    const { error: msgError } = await admin.from('chat_messages').insert({
        conversation_id: convo.id,
        sender_id: input.customerId,
        sender_role: 'customer',
        message_type: messageType,
        body: cleanMessage,
        attachments: [],
    });

    if (msgError) {
        await admin.from('chat_conversations').delete().eq('id', convo.id);
        console.error('Initial chat message insert failed:', msgError.message);
        return { error: 'Unable to send your message.', status: 500 };
    }

    return { data: { conversationId: convo.id }, status: 201 };
}

export async function verifyConversationAccess(
    admin: ReturnType<typeof createAdminClient>,
    conversationId: string,
    viewerId: string,
    viewerRole: 'customer' | 'admin'
) {
    const { data: convo, error } = await admin
        .from('chat_conversations')
        .select('*')
        .eq('id', conversationId)
        .maybeSingle();

    if (error || !convo) return null;
    if (viewerRole === 'customer' && convo.customer_id !== viewerId) return null;
    return convo;
}

export async function getConversationDetail(input: {
    conversationId: string;
    viewerId: string;
    viewerRole: 'customer' | 'admin';
}): Promise<ServiceResult<ChatThreadDetail>> {
    const admin = createAdminClient();
    const [convoRes, messagesRes, offersRes] = await Promise.all([
        admin
            .from('chat_conversations')
            .select('*')
            .eq('id', input.conversationId)
            .maybeSingle(),
        admin
            .from('chat_messages')
            .select('*')
            .eq('conversation_id', input.conversationId)
            .order('created_at', { ascending: true })
            .limit(200),
        admin
            .from('quote_offers')
            .select('*')
            .eq('conversation_id', input.conversationId)
            .order('created_at', { ascending: false }),
    ]);

    const convo = convoRes.data;
    if (
        convoRes.error ||
        !convo ||
        (input.viewerRole === 'customer' && convo.customer_id !== input.viewerId)
    ) {
        return { error: 'Conversation not found.', status: 404 };
    }

    if (messagesRes.error || offersRes.error) {
        console.error('Failed loading conversation detail:', messagesRes.error?.message ?? offersRes.error?.message);
        return { error: 'Unable to load conversation.', status: 500 };
    }

    const nowMs = Date.now();
    const expiredIds: string[] = [];
    const offerMap = new Map<string, QuoteOfferDTO>();
    let latestOffer: OfferStatus | null = null;

    for (const row of offersRes.data ?? []) {
        const isExpired =
            row.status === 'pending' && new Date(row.expires_at).getTime() <= nowMs;
        if (isExpired) expiredIds.push(row.id);
        const mapped = mapOfferRow(isExpired ? { ...row, status: 'expired' } : row);
        offerMap.set(row.id, mapped);
        if (latestOffer === null) {
            latestOffer = mapped.status;
        }
    }

    const viewerUnread =
        input.viewerRole === 'customer' ? convo.customer_unread_count : convo.admin_unread_count;
    const viewerLastReadAt =
        input.viewerRole === 'customer' ? convo.customer_last_read_at : convo.admin_last_read_at;
    const needsMarkRead =
        viewerUnread > 0 ||
        !viewerLastReadAt ||
        new Date(viewerLastReadAt).getTime() < new Date(convo.last_message_at).getTime();
    const effectiveViewerReadAt = needsMarkRead ? new Date(nowMs).toISOString() : viewerLastReadAt;

    const allPaths: string[] = [];
    for (const msg of messagesRes.data ?? []) {
        if (Array.isArray(msg.attachments)) {
            for (const entry of msg.attachments) {
                if (typeof entry === 'string') allPaths.push(entry);
            }
        }
    }

    const [signedMap, customerRes, expireRes] = await Promise.all([
        allPaths.length > 0 ? signChatAttachmentPaths(admin, allPaths) : Promise.resolve({} as Record<string, string>),
        input.viewerRole === 'admin'
            ? admin
                  .from('profiles')
                  .select('id, first_name, last_name, email, phone, avatar_url')
                  .eq('id', convo.customer_id)
                  .maybeSingle()
            : Promise.resolve({ data: null }),
        expiredIds.length > 0
            ? admin
                  .from('quote_offers')
                  .update({ status: 'expired' })
                  .in('id', expiredIds)
                  .eq('status', 'pending')
            : Promise.resolve({ error: null }),
    ]);

    if (expireRes.error) {
        console.error('Failed to expire overdue offers:', expireRes.error.message);
    }

    const messages: ChatMessageDTO[] = (messagesRes.data ?? []).map((msg) => {
        const attachmentPaths = Array.isArray(msg.attachments)
            ? msg.attachments.filter((a): a is string => typeof a === 'string')
            : [];
        return {
            id: msg.id,
            conversationId: msg.conversation_id,
            senderId: msg.sender_id,
            senderRole: msg.sender_role === 'admin' ? 'admin' : 'customer',
            messageType: msg.message_type as ChatMessageDTO['messageType'],
            body: msg.body,
            attachments: attachmentPaths.map((p) => ({
                path: p,
                url: signedMap[p] ?? null,
            })),
            offerId: msg.offer_id,
            offer: msg.offer_id ? (offerMap.get(msg.offer_id) ?? null) : null,
            createdAt: msg.created_at,
        };
    });

    const customerProfile = customerRes.data
        ? {
              id: customerRes.data.id,
              name:
                  [customerRes.data.first_name, customerRes.data.last_name]
                      .filter(Boolean)
                      .join(' ')
                      .trim() ||
                  customerRes.data.email ||
                  'Customer',
              email: customerRes.data.email,
              phone: customerRes.data.phone,
              avatarUrl: customerRes.data.avatar_url,
          }
        : undefined;

    let firstUnreadMessageId: string | null = null;
    let unreadCountOnOpen = 0;

    if (viewerUnread > 0) {
        const otherMessages = messages.filter((m) => m.senderRole !== input.viewerRole);
        const lastReadMs = viewerLastReadAt ? new Date(viewerLastReadAt).getTime() : 0;
        const newerMessages =
            lastReadMs > 0
                ? otherMessages.filter((m) => new Date(m.createdAt).getTime() > lastReadMs)
                : [];
        const unreadSlice =
            newerMessages.length > 0
                ? newerMessages
                : otherMessages.slice(-Math.min(viewerUnread, otherMessages.length));

        firstUnreadMessageId = unreadSlice[0]?.id ?? null;
        unreadCountOnOpen = unreadSlice.length;
    }

    return {
        data: {
            conversation: {
                id: convo.id,
                customerId: convo.customer_id,
                customer: customerProfile,
                topic: convo.topic as ChatTopic,
                subject: convo.subject,
                productId: convo.product_id,
                specs: (convo.specs as ChatSpecs) ?? {},
                status: convo.status as ChatStatus,
                lastMessageAt: convo.last_message_at,
                lastMessagePreview: convo.last_message_preview,
                lastMessageSenderRole:
                    convo.last_message_sender_role === 'admin' ||
                    convo.last_message_sender_role === 'customer'
                        ? convo.last_message_sender_role
                        : null,
                lastMessageAttachmentCount: convo.last_message_attachment_count ?? 0,
                customerUnreadCount: input.viewerRole === 'customer' ? 0 : convo.customer_unread_count,
                adminUnreadCount: input.viewerRole === 'admin' ? 0 : convo.admin_unread_count,
                customerLastReadAt:
                    input.viewerRole === 'customer'
                        ? effectiveViewerReadAt
                        : convo.customer_last_read_at,
                adminLastReadAt:
                    input.viewerRole === 'admin'
                        ? effectiveViewerReadAt
                        : convo.admin_last_read_at,
                latestOfferStatus: latestOffer,
                createdAt: convo.created_at,
            },
            messages,
            firstUnreadMessageId,
            unreadCountOnOpen,
        },
    };
}

export async function sendConversationMessage(input: {
    conversationId: string;
    senderId: string;
    senderRole: 'customer' | 'admin';
    body: string;
    attachments: string[];
}): Promise<ServiceResult<{ message: ChatMessageDTO; preview: string }>> {
    const validAttachments = input.attachments.filter((p) =>
        isValidChatAttachmentPath(p, input.conversationId)
    );
    if (validAttachments.length !== input.attachments.length) {
        return { error: 'One or more photo attachments are invalid.', status: 400 };
    }

    const cleanBody = sanitizePlainText(input.body, CHAT_LIMITS.MESSAGE_MAX, {
        allowNewlines: true,
    });
    if (!cleanBody && validAttachments.length === 0) {
        return { error: 'Type a message or attach a photo before sending.', status: 400 };
    }

    const admin = createAdminClient();
    const { data, error } = await admin.rpc('send_chat_message', {
        p_conversation_id: input.conversationId,
        p_sender_id: input.senderId,
        p_sender_role: input.senderRole,
        p_body: cleanBody,
        p_attachments: validAttachments as unknown as Json,
        p_max_per_minute: CHAT_LIMITS.MAX_MESSAGES_PER_MINUTE,
    });

    const row = Array.isArray(data) ? data[0] : undefined;
    if (error || !row) {
        const msg = error?.message ?? '';
        if (msg.includes('Conversation not found')) {
            return { error: 'Conversation not found.', status: 404 };
        }
        if (msg.includes('Conversation is closed')) {
            return { error: 'This conversation is closed.', status: 409 };
        }
        if (msg.includes('Rate limit exceeded')) {
            return { error: 'You are sending messages too quickly. Please wait a moment.', status: 429 };
        }
        if (msg.includes('Empty message')) {
            return { error: 'Type a message or attach a photo before sending.', status: 400 };
        }
        console.error('send_chat_message RPC failed:', msg);
        return { error: 'Unable to send message.', status: 500 };
    }

    const signedMap =
        validAttachments.length > 0
            ? await signChatAttachmentPaths(admin, validAttachments)
            : ({} as Record<string, string>);

    const message: ChatMessageDTO = {
        id: row.message_id,
        conversationId: input.conversationId,
        senderId: input.senderId,
        senderRole: input.senderRole,
        messageType: 'text',
        body: cleanBody,
        attachments: validAttachments.map((path) => ({
            path,
            url: signedMap[path] ?? null,
        })),
        offerId: null,
        offer: null,
        createdAt: row.created_at,
    };

    return { data: { message, preview: row.preview }, status: 201 };
}

export async function createAdminOffer(input: {
    conversationId: string;
    adminId: string;
    title: string;
    description: string;
    quantity: number;
    quotedPrice: number;
    deliveryType: 'pickup' | 'delivery';
    expiresInHours: number;
}): Promise<ServiceResult<{ offerId: string; message: ChatMessageDTO; preview: string }>> {
    const cleanTitle = sanitizePlainText(input.title, CHAT_LIMITS.OFFER_TITLE_MAX);
    const cleanDescription = sanitizePlainText(input.description, CHAT_LIMITS.OFFER_DESCRIPTION_MAX, {
        allowNewlines: true,
    });
    const expiresAt = new Date(Date.now() + input.expiresInHours * 3600_000).toISOString();
    const roundedPrice = Math.round(input.quotedPrice * 100) / 100;

    const admin = createAdminClient();
    const { data, error } = await admin.rpc('create_quote_offer', {
        p_conversation_id: input.conversationId,
        p_admin_id: input.adminId,
        p_title: cleanTitle,
        p_description: cleanDescription,
        p_quantity: input.quantity,
        p_quoted_price: roundedPrice,
        p_delivery_type: input.deliveryType,
        p_expires_at: expiresAt,
    });

    const row = Array.isArray(data) ? data[0] : undefined;
    if (error || !row) {
        const msg = error?.message ?? '';
        if (msg.includes('Conversation not found')) {
            return { error: 'Conversation not found.', status: 404 };
        }
        if (msg.includes('Invalid')) {
            return { error: 'Invalid offer details.', status: 400 };
        }
        console.error('create_quote_offer RPC failed:', msg);
        return { error: 'Unable to send price offer.', status: 500 };
    }

    const offer: QuoteOfferDTO = {
        id: row.offer_id,
        conversationId: input.conversationId,
        title: cleanTitle,
        description: cleanDescription,
        quantity: input.quantity,
        quotedPrice: roundedPrice,
        deliveryType: input.deliveryType,
        expiresAt,
        status: 'pending',
        orderId: null,
        respondedAt: null,
        createdAt: row.created_at,
    };

    const message: ChatMessageDTO = {
        id: row.message_id,
        conversationId: input.conversationId,
        senderId: input.adminId,
        senderRole: 'admin',
        messageType: 'offer',
        body: cleanTitle,
        attachments: [],
        offerId: row.offer_id,
        offer,
        createdAt: row.created_at,
    };

    return {
        data: {
            offerId: row.offer_id,
            message,
            preview: `Price offer: RM ${roundedPrice.toFixed(2)}`,
        },
        status: 201,
    };
}

export async function cancelAdminOffer(input: {
    conversationId: string;
    offerId: string;
    adminId: string;
}): Promise<ServiceResult<{ cancelled: boolean }>> {
    const admin = createAdminClient();
    const { data: updated, error } = await admin
        .from('quote_offers')
        .update({ status: 'cancelled', responded_at: new Date().toISOString() })
        .eq('id', input.offerId)
        .eq('conversation_id', input.conversationId)
        .eq('status', 'pending')
        .is('order_id', null)
        .select('id, title')
        .maybeSingle();

    if (error) {
        console.error('Failed to cancel quote offer:', error.message);
        return { error: 'Unable to cancel offer.', status: 500 };
    }
    if (!updated) {
        return { error: 'Offer is no longer pending.', status: 409 };
    }

    const nowIso = new Date().toISOString();
    await admin.from('chat_messages').insert({
        conversation_id: input.conversationId,
        sender_id: input.adminId,
        sender_role: 'admin',
        message_type: 'system',
        body: `Offer for ${updated.title} was withdrawn.`,
        offer_id: updated.id,
        attachments: [],
    });

    await admin
        .from('chat_conversations')
        .update({
            last_message_at: nowIso,
            last_message_preview: 'Offer withdrawn',
            last_message_sender_role: 'admin',
            last_message_attachment_count: 0,
            admin_last_read_at: nowIso,
            admin_unread_count: 0,
            updated_at: nowIso,
        })
        .eq('id', input.conversationId);

    return { data: { cancelled: true } };
}

export async function respondToOffer(input: {
    offerId: string;
    customerId: string;
    action: 'accept' | 'decline';
}): Promise<ServiceResult<{ orderId?: string; status: string }>> {
    const admin = createAdminClient();

    if (input.action === 'accept') {
        const { data: orderId, error } = await admin.rpc('accept_quote_offer', {
            p_offer_id: input.offerId,
            p_customer_id: input.customerId,
        });

        if (error || !orderId) {
            const msg = error?.message ?? 'Unable to accept offer.';
            if (msg.includes('Not authorized')) return { error: 'Offer not found.', status: 404 };
            if (msg.includes('expired')) return { error: 'This offer has expired.', status: 409 };
            if (msg.includes('no longer pending')) {
                return { error: 'This offer is no longer available.', status: 409 };
            }
            if (msg.includes('Too many unpaid orders')) {
                return {
                    error: 'You have too many unpaid orders. Please complete or cancel an existing pending order first.',
                    status: 409,
                };
            }
            console.error('accept_quote_offer failed:', msg);
            return { error: 'Unable to accept this offer right now.', status: 500 };
        }

        return { data: { orderId, status: 'accepted' } };
    }

    const { data: offer } = await admin
        .from('quote_offers')
        .select('id, conversation_id, title, status')
        .eq('id', input.offerId)
        .maybeSingle();

    if (!offer) {
        return { error: 'Offer not found.', status: 404 };
    }

    const convo = await verifyConversationAccess(
        admin,
        offer.conversation_id,
        input.customerId,
        'customer'
    );
    if (!convo) {
        return { error: 'Offer not found.', status: 404 };
    }

    const declineNowIso = new Date().toISOString();
    const { data: declined, error: declineError } = await admin
        .from('quote_offers')
        .update({ status: 'declined', responded_at: declineNowIso })
        .eq('id', offer.id)
        .eq('status', 'pending')
        .gt('expires_at', declineNowIso)
        .is('order_id', null)
        .select('id')
        .maybeSingle();

    if (declineError) {
        console.error('Failed to decline offer:', declineError.message);
        return { error: 'Unable to decline offer.', status: 500 };
    }
    if (!declined) {
        return { error: 'Offer is no longer pending.', status: 409 };
    }

    const nowIso = new Date().toISOString();
    await admin.from('chat_messages').insert({
        conversation_id: convo.id,
        sender_id: input.customerId,
        sender_role: 'customer',
        message_type: 'system',
        body: `Declined offer for ${offer.title}.`,
        offer_id: offer.id,
        attachments: [],
    });

    await admin
        .from('chat_conversations')
        .update({
            last_message_at: nowIso,
            last_message_preview: 'Declined offer',
            last_message_sender_role: 'customer',
            last_message_attachment_count: 0,
            customer_last_read_at: nowIso,
            customer_unread_count: 0,
            admin_unread_count: convo.admin_unread_count + 1,
            updated_at: nowIso,
        })
        .eq('id', convo.id);

    return { data: { status: 'declined' } };
}

export async function convertOfferToOfflineOrder(input: {
    offerId: string;
    adminId: string;
    paymentMethod: 'cash' | 'duitnow' | 'bank_transfer';
    deliveryDate: string;
    deliverySlot: string;
    markPaid: boolean;
}): Promise<ServiceResult<{ orderId: string }>> {
    const admin = createAdminClient();
    const { data: offer } = await admin
        .from('quote_offers')
        .select('*')
        .eq('id', input.offerId)
        .maybeSingle();

    if (!offer) return { error: 'Offer not found.', status: 404 };
    if (offer.status !== 'pending' && offer.status !== 'accepted') {
        return { error: 'Only pending or accepted offers can be converted to an offline order.', status: 409 };
    }
    if (offer.status === 'pending' && new Date(offer.expires_at).getTime() <= Date.now()) {
        await admin
            .from('quote_offers')
            .update({ status: 'expired' })
            .eq('id', offer.id)
            .eq('status', 'pending');
        return { error: 'This offer has expired. Send a new offer first.', status: 409 };
    }

    const { data: convo } = await admin
        .from('chat_conversations')
        .select('id, customer_id, product_id, customer_unread_count')
        .eq('id', offer.conversation_id)
        .maybeSingle();

    if (!convo) return { error: 'Conversation not found.', status: 404 };

    const parsedDate = new Date(input.deliveryDate);
    if (Number.isNaN(parsedDate.getTime())) {
        return { error: 'Select a valid pickup or delivery date.', status: 400 };
    }

    const cleanDeliverySlot = sanitizePlainText(input.deliverySlot, 64);

    if (offer.order_id) {
        const { data: existingOrder } = await admin
            .from('orders')
            .select('id, status, stripe_payment_intent_id')
            .eq('id', offer.order_id)
            .maybeSingle();

        if (existingOrder?.stripe_payment_intent_id) {
            return { error: 'This order already has an online Stripe payment session.', status: 409 };
        }
        if (existingOrder) {
            if (existingOrder.status !== 'pending_payment') {
                return {
                    error: 'This order can no longer be converted because its status has already changed.',
                    status: 409,
                };
            }
            const { data: updatedOrder, error: updateError } = await admin
                .from('orders')
                .update({
                    payment_method: input.paymentMethod,
                    status: input.markPaid ? 'paid' : 'pending_payment',
                    delivery_date: parsedDate.toISOString(),
                    delivery_slot: cleanDeliverySlot,
                    updated_at: new Date().toISOString(),
                })
                .eq('id', existingOrder.id)
                .eq('status', 'pending_payment')
                .is('stripe_payment_intent_id', null)
                .select('id')
                .maybeSingle();

            if (updateError) {
                console.error('Offline quote order update failed:', updateError.message);
                return { error: 'Unable to update offline order.', status: 500 };
            }
            if (!updatedOrder) {
                return {
                    error: 'Order status or payment method changed concurrently. Refresh and try again.',
                    status: 409,
                };
            }

            if (input.markPaid) {
                const { error: soldErr } = await admin.rpc('increment_times_sold_atomic', {
                    p_order_id: updatedOrder.id,
                });
                if (soldErr) {
                    console.error('increment_times_sold_atomic failed on offline order:', soldErr.message);
                }
            }

            const existingMethodLabel =
                input.paymentMethod === 'duitnow'
                    ? 'DuitNow'
                    : input.paymentMethod === 'bank_transfer'
                      ? 'Bank transfer'
                      : 'Cash';
            await admin.from('chat_messages').insert({
                conversation_id: convo.id,
                sender_id: input.adminId,
                sender_role: 'admin',
                message_type: 'system',
                body: `Offline order #${updatedOrder.id.slice(0, 8).toUpperCase()} updated (${existingMethodLabel}, ${input.markPaid ? 'Paid' : 'To Pay'}).`,
                offer_id: offer.id,
                attachments: [],
            });

            return { data: { orderId: updatedOrder.id } };
        }
    }

    const { data: profile } = await admin
        .from('profiles')
        .select('first_name, last_name, email, phone')
        .eq('id', convo.customer_id)
        .maybeSingle();

    const snapshot = {
        first_name: profile?.first_name ?? 'Customer',
        last_name: profile?.last_name ?? '',
        phone: profile?.phone ?? null,
        email: profile?.email ?? null,
    };

    const { data: order, error: orderError } = await admin
        .from('orders')
        .insert({
            user_id: convo.customer_id,
            total_amount: Number(offer.quoted_price),
            status: input.markPaid ? 'paid' : 'pending_payment',
            delivery_type: offer.delivery_type,
            delivery_date: parsedDate.toISOString(),
            delivery_slot: cleanDeliverySlot,
            delivery_address_snapshot: snapshot as unknown as Json,
            payment_method: input.paymentMethod,
            quote_offer_id: offer.id,
        })
        .select('id')
        .single();

    if (orderError || !order) {
        console.error('Offline quote order creation failed:', orderError?.message);
        return { error: 'Unable to create offline order.', status: 500 };
    }

    const unitPrice = Math.round((Number(offer.quoted_price) / offer.quantity) * 100) / 100;
    const { error: itemError } = await admin.from('order_items').insert({
        order_id: order.id,
        product_id: convo.product_id,
        product_name: offer.title,
        quantity: offer.quantity,
        price_at_purchase: unitPrice,
        metadata: {
            quote_offer_id: offer.id,
            notes: offer.description,
            quoted_total: Number(offer.quoted_price),
        } as unknown as Json,
    });

    if (itemError) {
        console.error('Offline quote order item creation failed:', itemError.message);
        await admin.from('orders').delete().eq('id', order.id);
        return { error: 'Unable to create offline order items.', status: 500 };
    }

    const nowIso = new Date().toISOString();
    const { data: linkedOffer, error: linkOfferError } = await admin
        .from('quote_offers')
        .update({
            status: 'accepted',
            order_id: order.id,
            responded_at: nowIso,
        })
        .eq('id', offer.id)
        .eq('status', offer.status)
        .is('order_id', null)
        .select('id')
        .maybeSingle();

    if (linkOfferError || !linkedOffer) {
        await admin.from('order_items').delete().eq('order_id', order.id);
        await admin.from('orders').delete().eq('id', order.id);
        return { error: 'Offer status changed while saving order. Please refresh.', status: 409 };
    }

    if (input.markPaid) {
        const { error: soldErr } = await admin.rpc('increment_times_sold_atomic', {
            p_order_id: order.id,
        });
        if (soldErr) {
            console.error('increment_times_sold_atomic failed on new offline order:', soldErr.message);
        }
    }

    const methodLabel =
        input.paymentMethod === 'duitnow'
            ? 'DuitNow'
            : input.paymentMethod === 'bank_transfer'
              ? 'Bank transfer'
              : 'Cash';

    await admin.from('chat_messages').insert({
        conversation_id: convo.id,
        sender_id: input.adminId,
        sender_role: 'admin',
        message_type: 'system',
        body: `Offline order #${order.id.slice(0, 8).toUpperCase()} recorded (${methodLabel}, ${input.markPaid ? 'Paid' : 'To Pay'}).`,
        offer_id: offer.id,
        attachments: [],
    });

    await admin
        .from('chat_conversations')
        .update({
            last_message_at: nowIso,
            last_message_preview: `Offline order created (${methodLabel})`,
            last_message_sender_role: 'admin',
            last_message_attachment_count: 0,
            admin_last_read_at: nowIso,
            admin_unread_count: 0,
            customer_unread_count: convo.customer_unread_count + 1,
            updated_at: nowIso,
        })
        .eq('id', convo.id);

    return { data: { orderId: order.id }, status: 201 };
}

export async function setConversationStatus(input: {
    conversationId: string;
    viewerId: string;
    viewerRole: 'customer' | 'admin';
    status: ChatStatus;
}): Promise<ServiceResult<{ status: ChatStatus }>> {
    const admin = createAdminClient();
    const convo = await verifyConversationAccess(
        admin,
        input.conversationId,
        input.viewerId,
        input.viewerRole
    );
    if (!convo) return { error: 'Conversation not found.', status: 404 };

    if (input.viewerRole === 'customer' && input.status === 'open') {
        return { error: 'Only the bakery can reopen a closed conversation.', status: 403 };
    }

    const { error } = await admin
        .from('chat_conversations')
        .update({ status: input.status, updated_at: new Date().toISOString() })
        .eq('id', convo.id);

    if (error) {
        console.error('Failed to update conversation status:', error.message);
        return { error: 'Unable to update conversation.', status: 500 };
    }

    return { data: { status: input.status } };
}

export async function markConversationRead(input: {
    conversationId: string;
    viewerId: string;
    viewerRole: 'customer' | 'admin';
}): Promise<ServiceResult<{ readAt: string }>> {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('mark_chat_read', {
        p_conversation_id: input.conversationId,
        p_viewer_id: input.viewerId,
        p_viewer_role: input.viewerRole,
    });

    if (error || !data) {
        const msg = error?.message ?? '';
        if (msg.includes('Conversation not found')) {
            return { error: 'Conversation not found.', status: 404 };
        }
        console.error('mark_chat_read RPC failed:', msg);
        return { error: 'Unable to mark conversation as read.', status: 500 };
    }

    return { data: { readAt: data } };
}

export async function setConversationTyping(input: {
    conversationId: string;
    viewerId: string;
    viewerRole: 'customer' | 'admin';
    isTyping: boolean;
}): Promise<ServiceResult<{ ok: true }>> {
    const admin = createAdminClient();
    const { error } = await admin.rpc('set_chat_typing', {
        p_conversation_id: input.conversationId,
        p_viewer_id: input.viewerId,
        p_viewer_role: input.viewerRole,
        p_is_typing: input.isTyping,
    });

    if (error) {
        const msg = error.message ?? '';
        if (msg.includes('Conversation not found')) {
            return { error: 'Conversation not found.', status: 404 };
        }
        console.error('set_chat_typing RPC failed:', msg);
        return { error: 'Unable to update typing status.', status: 500 };
    }

    return { data: { ok: true } };
}
