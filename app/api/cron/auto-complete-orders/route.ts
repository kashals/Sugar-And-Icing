import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';

function isAuthorizedCron(request: Request): boolean {
    const secret = process.env.CRON_SECRET;
    if (!secret) return false;
    const authHeader = request.headers.get('authorization') ?? '';
    const expected = `Bearer ${secret}`;
    const authDigest = crypto.createHash('sha256').update(authHeader).digest();
    const expectedDigest = crypto.createHash('sha256').update(expected).digest();
    return crypto.timingSafeEqual(authDigest, expectedDigest);
}

export async function GET(request: Request) {
    if (!isAuthorizedCron(request)) {
        return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
    }

    const completedCount = await autoCompleteOverdueOrders(true);
    return NextResponse.json({ success: true, completedCount });
}
