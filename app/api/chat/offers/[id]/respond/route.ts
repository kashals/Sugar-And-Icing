import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSameOrigin } from '@/lib/security/origin';
import { respondOfferSchema, uuidSchema } from '@/lib/validations';
import { respondToOffer } from '@/lib/services/chatService';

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
            return NextResponse.json({ error: 'Invalid offer identifier.' }, { status: 400 });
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
        const parsed = respondOfferSchema.safeParse(rawBody);
        if (!parsed.success) {
            return NextResponse.json({ error: 'Invalid offer response.' }, { status: 400 });
        }

        const result = await respondToOffer({
            offerId: parsedId.data,
            customerId: user.id,
            action: parsed.data.action,
        });

        if (result.error || !result.data) {
            return NextResponse.json(
                { error: result.error ?? 'Unable to respond to offer.' },
                { status: result.status ?? 500 }
            );
        }

        return NextResponse.json(result.data);
    } catch (error) {
        console.error(
            'POST /api/chat/offers/[id]/respond error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to respond to offer.' }, { status: 500 });
    }
}
