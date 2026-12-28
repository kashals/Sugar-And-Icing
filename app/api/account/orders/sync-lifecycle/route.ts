import { NextResponse } from 'next/server';
import { getActiveUser } from '@/lib/auth/getActiveUser';
import { isSameOrigin } from '@/lib/security/origin';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';

export async function POST(request: Request) {
    if (!isSameOrigin(request)) {
        return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    }

    const active = await getActiveUser();
    if (!active) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    try {
        await autoCompleteOverdueOrders();
        return NextResponse.json({ synced: true });
    } catch (error) {
        console.error(
            'POST /api/account/orders/sync-lifecycle error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to sync order status.' }, { status: 500 });
    }
}
