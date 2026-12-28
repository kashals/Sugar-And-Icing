import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { isSameOrigin } from '@/lib/security/origin';
import { uuidSchema } from '@/lib/validations';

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
            return NextResponse.json({ error: 'Invalid order identifier.' }, { status: 400 });
        }

        const supabase = await createClient();
        const {
            data: { user },
            error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const admin = createAdminClient();
        const { data: order, error: fetchError } = await admin
            .from('orders')
            .select('id, user_id, status')
            .eq('id', parsedId.data)
            .eq('user_id', user.id)
            .maybeSingle();

        if (fetchError || !order) {
            return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
        }

        const normalizedStatus = order.status.toLowerCase();
        if (normalizedStatus === 'completed') {
            return NextResponse.json({ success: true, alreadyCompleted: true });
        }

        if (normalizedStatus !== 'delivered') {
            return NextResponse.json(
                { error: 'Only delivered orders can be confirmed as received.' },
                { status: 409 }
            );
        }

        const nowIso = new Date().toISOString();
        const { data: updated, error: updateError } = await admin
            .from('orders')
            .update({
                status: 'completed',
                completed_at: nowIso,
                updated_at: nowIso,
            })
            .eq('id', parsedId.data)
            .eq('user_id', user.id)
            .eq('status', 'delivered')
            .select('id')
            .maybeSingle();

        if (updateError) {
            console.error('Buyer confirm receipt failed:', updateError.message);
            return NextResponse.json({ error: 'Unable to confirm order receipt.' }, { status: 500 });
        }

        if (!updated) {
            return NextResponse.json(
                { error: 'Order status changed before confirmation completed.' },
                { status: 409 }
            );
        }

        return NextResponse.json({ success: true, completedAt: nowIso });
    } catch (error) {
        console.error(
            'POST /api/account/orders/[id]/complete error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to confirm order receipt.' }, { status: 500 });
    }
}
