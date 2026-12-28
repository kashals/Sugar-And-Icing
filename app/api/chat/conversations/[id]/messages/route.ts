import { NextResponse } from 'next/server';
import { resolveChatViewer } from '@/lib/auth/resolveChatViewer';
import { isSameOrigin } from '@/lib/security/origin';
import { sendChatMessageSchema, uuidSchema } from '@/lib/validations';
import { sendConversationMessage } from '@/lib/services/chatService';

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

        const [viewer, rawBody] = await Promise.all([
            resolveChatViewer(),
            request.json().catch(() => null) as Promise<unknown>,
        ]);

        if (!viewer) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const parsed = sendChatMessageSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? 'Invalid message.' },
                { status: 400 }
            );
        }

        const result = await sendConversationMessage({
            conversationId: parsedId.data,
            senderId: viewer.userId,
            senderRole: viewer.role,
            body: parsed.data.body,
            attachments: parsed.data.attachments,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to send message.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, { status: 201 });
    } catch (error) {
        console.error(
            'POST /api/chat/conversations/[id]/messages error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to send message.' }, { status: 500 });
    }
}
