import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSameOrigin } from '@/lib/security/origin';
import { createConversationSchema } from '@/lib/validations';
import {
    createConversation,
    listCustomerConversations,
} from '@/lib/services/chatService';

export async function GET() {
    try {
        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const result = await listCustomerConversations(user.id);
        if (result.error) {
            return NextResponse.json({ error: result.error }, { status: result.status ?? 500 });
        }

        return NextResponse.json(
            { conversations: result.data ?? [] },
            { headers: { 'Cache-Control': 'private, no-store' } }
        );
    } catch (error) {
        console.error('GET /api/chat/conversations error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to load conversations.' }, { status: 500 });
    }
}

export async function POST(request: Request) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = createConversationSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? 'Invalid conversation request.' },
                { status: 400 }
            );
        }

        const result = await createConversation({
            customerId: user.id,
            topic: parsed.data.topic,
            subject: parsed.data.subject,
            productId: parsed.data.productId ?? null,
            specs: parsed.data.specs,
            message: parsed.data.message,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to start conversation.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, { status: 201 });
    } catch (error) {
        console.error('POST /api/chat/conversations error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to start conversation.' }, { status: 500 });
    }
}
