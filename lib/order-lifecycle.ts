import { stripe } from '@/lib/stripe';
import { createAdminClient } from '@/lib/supabase/admin';

const AUTO_COMPLETE_THROTTLE_MS = 60_000;
let lastSweepAt = 0;
let inFlightSweep: Promise<number> | null = null;

export async function expireAbandonedPendingOrders(olderThanMinutes = 60): Promise<number> {
    const admin = createAdminClient();
    const { data, error } = await admin.rpc('expire_abandoned_pending_orders', {
        p_older_than_minutes: olderThanMinutes,
    });

    if (error) {
        console.error('expire_abandoned_pending_orders RPC failed:', error.message);
        throw new Error('Failed to expire abandoned pending orders.');
    }

    const expiredRows = Array.isArray(data) ? data : [];
    for (const row of expiredRows) {
        const piId = row.stripe_payment_intent_id;
        if (!piId) continue;
        try {
            const intent = await stripe.paymentIntents.retrieve(piId);
            if (
                intent.status === 'requires_payment_method' ||
                intent.status === 'requires_confirmation' ||
                intent.status === 'requires_action'
            ) {
                await stripe.paymentIntents.cancel(piId, {
                    cancellation_reason: 'abandoned',
                });
            }
        } catch (err) {
            console.warn(
                'Failed to cancel expired PaymentIntent:',
                piId,
                err instanceof Error ? err.message : 'unknown'
            );
        }
    }

    return expiredRows.length;
}

export async function autoCompleteOverdueOrders(force = false): Promise<number> {
    const now = Date.now();
    if (!force && now - lastSweepAt < AUTO_COMPLETE_THROTTLE_MS) {
        return 0;
    }
    if (inFlightSweep) {
        return inFlightSweep;
    }

    inFlightSweep = (async () => {
        try {
            const admin = createAdminClient();
            const { data, error } = await admin.rpc('auto_complete_delivered_orders');
            lastSweepAt = Date.now();
            if (error) {
                console.warn('Auto-complete delivered orders check failed:', error.message);
                if (force) {
                    throw new Error('Auto-complete RPC failed.');
                }
                return 0;
            }
            return typeof data === 'number' ? data : 0;
        } catch (err) {
            console.warn(
                'Auto-complete delivered orders threw:',
                err instanceof Error ? err.message : 'unknown'
            );
            if (force) {
                throw err;
            }
            return 0;
        } finally {
            inFlightSweep = null;
        }
    })();

    return inFlightSweep;
}
