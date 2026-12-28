import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { isSameOrigin } from '@/lib/security/origin';
import { createQuoteOfferSchema, uuidSchema } from '@/lib/validations';
import { cancelAdminOffer, createAdminOffer } from '@/lib/services/chatService';

export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const auth = await getAdminSession();
        if (auth.status !== 'ok') {
            return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
        }

        const params = await props.params;
        const parsedId = uuidSchema.safeParse(params.id);
        if (!parsedId.success) {
            return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = createQuoteOfferSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? 'Invalid offer details.' },
                { status: 400 }
            );
        }

        const result = await createAdminOffer({
            conversationId: parsedId.data,
            adminId: auth.session.userId,
            title: parsed.data.title,
            description: parsed.data.description,
            quantity: parsed.data.quantity,
            quotedPrice: parsed.data.quotedPrice,
            deliveryType: parsed.data.deliveryType,
            expiresInHours: parsed.data.expiresInHours,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to send price offer.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, { status: 201 });
    } catch (error) {
        console.error(
            'POST /api/admin/chat/conversations/[id]/offers error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to send price offer.' }, { status: 500 });
    }
}

export async function DELETE(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const auth = await getAdminSession();
        if (auth.status !== 'ok') {
            return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
        }

        const params = await props.params;
        const parsedConvoId = uuidSchema.safeParse(params.id);
        const url = new URL(request.url);
        const parsedOfferId = uuidSchema.safeParse(url.searchParams.get('offerId'));

        if (!parsedConvoId.success || !parsedOfferId.success) {
            return NextResponse.json({ error: 'Invalid offer identifier.' }, { status: 400 });
        }

        const result = await cancelAdminOffer({
            conversationId: parsedConvoId.data,
            offerId: parsedOfferId.data,
            adminId: auth.session.userId,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to cancel offer.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data);
    } catch (error) {
        console.error(
            'DELETE /api/admin/chat/conversations/[id]/offers error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to cancel offer.' }, { status: 500 });
    }
}
