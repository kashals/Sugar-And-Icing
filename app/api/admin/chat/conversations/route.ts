import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { listAdminConversations } from '@/lib/services/chatService';

export async function GET() {
    try {
        const auth = await getAdminSession();
        if (auth.status !== 'ok') {
            return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
        }

        const result = await listAdminConversations();
        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to load messages.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, {
            headers: { 'Cache-Control': 'private, no-store' },
        });
    } catch (error) {
        console.error(
            'GET /api/admin/chat/conversations error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to load messages.' }, { status: 500 });
    }
}
