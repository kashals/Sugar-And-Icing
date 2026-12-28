import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { isSameOrigin } from '@/lib/security/origin';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';

export async function POST(request: Request) {
    if (!isSameOrigin(request)) {
        return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
    }

    const supabase = await createClient();
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
        return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
    }

    const completedCount = await autoCompleteOverdueOrders();
    return NextResponse.json({ completedCount });
}
