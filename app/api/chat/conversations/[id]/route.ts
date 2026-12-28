import { NextResponse } from 'next/server';
import { resolveChatViewer } from '@/lib/auth/resolveChatViewer';
import { isSameOrigin } from '@/lib/security/origin';
import { updateConversationStatusSchema, uuidSchema } from '@/lib/validations';
import {
    getConversationDetail,
    setConversationStatus,
} from '@/lib/services/chatService';

export async function GET(
    _request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        const params = await props.params;
        const parsedId = uuidSchema.safeParse(params.id);
        if (!parsedId.success) {
            return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });
        }

        const viewer = await resolveChatViewer();
        if (!viewer) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const result = await getConversationDetail({
            conversationId: parsedId.data,
            viewerId: viewer.userId,
            viewerRole: viewer.role,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Conversation not found.' },
                { status: result.status ?? 404 }
            );
        }

        return NextResponse.json(result.data, {
            headers: { 'Cache-Control': 'private, no-store' },
        });
    } catch (error) {
        console.error('GET /api/chat/conversations/[id] error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to load conversation.' }, { status: 500 });
    }
}

export async function PATCH(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const params = await props.params;
        const parsedId = uuidSchema.safeParse(params.id);
        if (!parsedId.success) {
            return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });
        }

        const viewer = await resolveChatViewer();
        if (!viewer) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = updateConversationStatusSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid status update.' }, { status: 400 });
        }

        const result = await setConversationStatus({
            conversationId: parsedId.data,
            viewerId: viewer.userId,
            viewerRole: viewer.role,
            status: parsed.data.status,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to update conversation.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, {
            headers: { 'Cache-Control': 'private, no-store' },
        });
    } catch (error) {
        console.error('PATCH /api/chat/conversations/[id] error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to update conversation.' }, { status: 500 });
    }
}
