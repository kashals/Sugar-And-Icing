import { NextResponse } from 'next/server';
import { resolveChatViewer } from '@/lib/auth/resolveChatViewer';
import { isSameOrigin } from '@/lib/security/origin';
import { uuidSchema } from '@/lib/validations';
import { markConversationRead } from '@/lib/services/chatService';

export async function POST(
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

        const result = await markConversationRead({
            conversationId: parsedId.data,
            viewerId: viewer.userId,
            viewerRole: viewer.role,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to mark conversation as read.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data);
    } catch (error) {
        console.error(
            'POST /api/chat/conversations/[id]/read error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to mark conversation as read.' }, { status: 500 });
    }
}
