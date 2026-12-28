import { createAdminClient } from '@/lib/supabase/admin';

const AUTO_COMPLETE_THROTTLE_MS = 60_000;
let lastSweepAt = 0;
let inFlightSweep: Promise<number> | null = null;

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
