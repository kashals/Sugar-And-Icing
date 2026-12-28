import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
    autoCompleteOverdueOrders,
    expireAbandonedPendingOrders,
} from '@/lib/order-lifecycle';

export const dynamic = 'force-dynamic';

function isAuthorizedCron(request: Request): boolean {
    const secret = process.env.CRON_SECRET?.trim();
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

    try {
        const [completedCount, expiredPendingCount] = await Promise.all([
            autoCompleteOverdueOrders(true),
            expireAbandonedPendingOrders(60),
        ]);
        return NextResponse.json({
            success: true,
            completedCount,
            expiredPendingCount,
        });
    } catch (error) {
        console.error(
            'Cron auto-complete-orders failed:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Cron execution failed.' }, { status: 500 });
    }
}
