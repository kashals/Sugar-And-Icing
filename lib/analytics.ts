const GA_ID_PATTERN = /^G-[A-Z0-9]{4,20}$/;

export function getGaMeasurementId(): string | null {
    const raw = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID?.trim();
    if (!raw || !GA_ID_PATTERN.test(raw)) return null;
    return raw;
}

export interface AnalyticsItem {
    item_id: string;
    item_name: string;
    item_category?: string;
    price: number;
    quantity?: number;
}

declare global {
    interface Window {
        dataLayer?: unknown[];
        gtag?: (
            command: 'config' | 'event' | 'js',
            targetOrEvent: string | Date,
            params?: Record<string, unknown>
        ) => void;
    }
}

function enqueueGtag(..._args: unknown[]): void {
    void _args;
    window.dataLayer = window.dataLayer || [];
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
}

function emitEvent(eventName: string, params: Record<string, unknown>): boolean {
    if (typeof window === 'undefined') return false;
    if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, params);
        return true;
    }
    if (getGaMeasurementId()) {
        enqueueGtag('event', eventName, params);
        return true;
    }
    return false;
}

export function trackViewItem(item: AnalyticsItem): void {
    emitEvent('view_item', {
        currency: 'MYR',
        value: Number(item.price) || 0,
        items: [
            {
                item_id: item.item_id,
                item_name: item.item_name,
                ...(item.item_category ? { item_category: item.item_category } : {}),
                price: Number(item.price) || 0,
                quantity: item.quantity ?? 1,
            },
        ],
    });
}

export function trackAddToCart(item: AnalyticsItem): void {
    const quantity = item.quantity ?? 1;
    const price = Number(item.price) || 0;
    emitEvent('add_to_cart', {
        currency: 'MYR',
        value: Math.round(price * quantity * 100) / 100,
        items: [
            {
                item_id: item.item_id,
                item_name: item.item_name,
                ...(item.item_category ? { item_category: item.item_category } : {}),
                price,
                quantity,
            },
        ],
    });
}

export function trackBeginCheckout(items: AnalyticsItem[], value: number): void {
    emitEvent('begin_checkout', {
        currency: 'MYR',
        value: Math.round((Number(value) || 0) * 100) / 100,
        items: items.map((item) => ({
            item_id: item.item_id,
            item_name: item.item_name,
            ...(item.item_category ? { item_category: item.item_category } : {}),
            price: Number(item.price) || 0,
            quantity: item.quantity ?? 1,
        })),
    });
}

export function trackPurchase(transactionId: string, value?: number, items?: AnalyticsItem[]): void {
    if (!transactionId || typeof window === 'undefined') return;
    const key = `ga_purchase_${transactionId}`;
    try {
        if (window.sessionStorage.getItem(key) === '1') return;
    } catch {
        // Ignore storage access errors in private browsing
    }
    const sent = emitEvent('purchase', {
        transaction_id: transactionId,
        currency: 'MYR',
        ...(typeof value === 'number' && Number.isFinite(value)
            ? { value: Math.round(value * 100) / 100 }
            : {}),
        ...(items && items.length > 0
            ? {
                  items: items.map((item) => ({
                      item_id: item.item_id,
                      item_name: item.item_name,
                      ...(item.item_category ? { item_category: item.item_category } : {}),
                      price: Number(item.price) || 0,
                      quantity: item.quantity ?? 1,
                  })),
              }
            : {}),
    });
    if (sent) {
        try {
            window.sessionStorage.setItem(key, '1');
        } catch {
            // Ignore storage access errors in private browsing
        }
    }
}
