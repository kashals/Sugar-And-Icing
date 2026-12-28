import { NextResponse } from 'next/server';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { isSameOrigin } from '@/lib/security/origin';
import { convertOfferOfflineSchema, uuidSchema } from '@/lib/validations';
import { convertOfferToOfflineOrder } from '@/lib/services/chatService';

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
            return NextResponse.json({ error: 'Invalid offer identifier.' }, { status: 400 });
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = convertOfferOfflineSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json(
                { error: parsed.error.issues[0]?.message ?? 'Invalid offline order details.' },
                { status: 400 }
            );
        }

        const result = await convertOfferToOfflineOrder({
            offerId: parsedId.data,
            adminId: auth.session.userId,
            paymentMethod: parsed.data.paymentMethod,
            deliveryDate: parsed.data.deliveryDate,
            deliverySlot: parsed.data.deliverySlot,
            markPaid: parsed.data.markPaid,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to record offline order.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data, { status: 201 });
    } catch (error) {
        console.error(
            'POST /api/admin/chat/offers/[id]/offline-order error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to record offline order.' }, { status: 500 });
    }
}
