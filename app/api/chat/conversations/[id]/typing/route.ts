import { NextResponse } from 'next/server';
import { z } from 'zod';
import { resolveChatViewer } from '@/lib/auth/resolveChatViewer';
import { isSameOrigin } from '@/lib/security/origin';
import { uuidSchema } from '@/lib/validations';
import { setConversationTyping } from '@/lib/services/chatService';

const typingSchema = z.object({
    isTyping: z.boolean(),
});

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

        const parsed = typingSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid typing payload.' }, { status: 400 });
        }

        const result = await setConversationTyping({
            conversationId: parsedId.data,
            viewerId: viewer.userId,
            viewerRole: viewer.role,
            isTyping: parsed.data.isTyping,
        });

        if (result.error) {
            return NextResponse.json({ error: result.error }, { status: result.status ?? 500 });
        }

        return NextResponse.json({ ok: true });
    } catch (error) {
        console.error(
            'POST /api/chat/conversations/[id]/typing error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to update typing status.' }, { status: 500 });
    }
}
