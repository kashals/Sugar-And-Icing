export interface PricingProduct {
    id: string;
    name: string;
    product_type: string;
    base_price: number;
    premium_price: number | null;
    customizable?: boolean | null;
}

export interface PricingOption {
    id: string;
    product_type: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
}

export interface NormalizedItemMetadata {
    size?: string;
    base?: string;
    frosting?: string;
    topping?: string;
    dietary: string[];
    notes?: string;
    selectedVariation?: string;
    packSize?: number;
}

function asCleanString(value: unknown): string | undefined {
    if (typeof value !== 'string') return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed.slice(0, 500) : undefined;
}

function asDietaryArray(value: unknown): string[] {
    if (Array.isArray(value)) {
        return Array.from(
            new Set(
                value
                    .filter((item): item is string => typeof item === 'string')
                    .map((item) => item.trim())
                    .filter((item) => item.length > 0 && item.toLowerCase() !== 'none')
            )
        ).sort();
    }
    if (typeof value === 'string') {
        const trimmed = value.trim();
        if (!trimmed || trimmed.toLowerCase() === 'none') return [];
        return Array.from(
            new Set(
                trimmed
                    .split(',')
                    .map((item) => item.trim())
                    .filter((item) => item.length > 0 && item.toLowerCase() !== 'none')
            )
        ).sort();
    }
    return [];
}

export function normalizeItemMetadata(raw?: Record<string, unknown> | null): NormalizedItemMetadata {
    if (!raw || typeof raw !== 'object') {
        return { dietary: [] };
    }

    const size = asCleanString(raw.size ?? raw.Size ?? raw.selectedVariation);
    const base = asCleanString(raw.base ?? raw.Base);
    const frosting = asCleanString(raw.frosting ?? raw.Frosting);
    const topping = asCleanString(raw.topping ?? raw.Topping);
    const notes = asCleanString(raw.notes ?? raw.Notes ?? raw.design_notes);
    const dietary = asDietaryArray(raw.dietary ?? raw.Dietary);
    const selectedVariation = asCleanString(raw.selectedVariation ?? raw.Size ?? raw.size);

    const rawPack = raw.packSize ?? raw.pack_size;
    const packSize = typeof rawPack === 'number' && Number.isFinite(rawPack) && rawPack > 0 ? Math.floor(rawPack) : undefined;

    return {
        ...(size ? { size } : {}),
        ...(base ? { base } : {}),
        ...(frosting ? { frosting } : {}),
        ...(topping ? { topping } : {}),
        dietary,
        ...(notes ? { notes } : {}),
        ...(selectedVariation ? { selectedVariation } : {}),
        ...(packSize ? { packSize } : {}),
    };
}

export function createStableMetadataKey(raw?: Record<string, unknown> | null): string {
    const normalized = normalizeItemMetadata(raw);
    return JSON.stringify({
        size: normalized.size ?? '',
        base: normalized.base ?? '',
        frosting: normalized.frosting ?? '',
        topping: normalized.topping ?? '',
        dietary: normalized.dietary,
        notes: normalized.notes ?? '',
        packSize: normalized.packSize ?? 0,
    });
}

function findMatchingOption(
    options: PricingOption[],
    productType: string,
    category: string,
    name: string | undefined
): PricingOption | undefined {
    if (!name) return undefined;
    const target = name.trim().toLowerCase();
    return options.find(
        (opt) =>
            opt.product_type === productType &&
            opt.option_category === category &&
            opt.option_name.trim().toLowerCase() === target
    );
}

function roundMoney(value: number): number {
    if (!Number.isFinite(value) || value < 0) return 0;
    return Math.round(value * 100) / 100;
}

export function calculateProductUnitPrice(
    product: PricingProduct,
    options: PricingOption[],
    rawMetadata: Record<string, unknown> | null | undefined,
    quantity = 1
): number {
    const meta = normalizeItemMetadata(rawMetadata);
    const basePrice = Number(product.base_price) || 0;
    const premiumPrice = product.premium_price !== null && product.premium_price !== undefined
        ? Number(product.premium_price)
        : null;
    const productType = product.product_type;

    let unitPrice = basePrice;

    const isCupcakeSet =
        productType === 'cupcake' ||
        productType === 'cupcake_basic' ||
        productType === 'cupcake_premium';

    if (isCupcakeSet) {
        if (quantity >= 2 && premiumPrice !== null && premiumPrice > 0) {
            unitPrice = premiumPrice / 2;
        } else {
            unitPrice = basePrice;
        }
    } else if (productType === 'brownie') {
        const hasTopping = Boolean(meta.topping && meta.topping.toLowerCase() !== 'none');
        unitPrice = hasTopping && premiumPrice !== null && premiumPrice > 0 ? premiumPrice : basePrice;
    } else {
        const baseOpt = findMatchingOption(options, productType, 'base', meta.base);
        const frostingOpt = findMatchingOption(options, productType, 'frosting', meta.frosting);
        const hasPremiumSelection = Boolean(baseOpt?.is_premium || frostingOpt?.is_premium);
        if (hasPremiumSelection && premiumPrice !== null && premiumPrice > 0) {
            unitPrice = premiumPrice;
        }
    }

    const sizeOpt = findMatchingOption(options, productType, 'size', meta.size);
    if (sizeOpt?.price_modifier) {
        unitPrice += Number(sizeOpt.price_modifier) || 0;
    }

    const baseOpt = findMatchingOption(options, productType, 'base', meta.base);
    if (baseOpt?.price_modifier) {
        unitPrice += Number(baseOpt.price_modifier) || 0;
    }

    const frostingOpt = findMatchingOption(options, productType, 'frosting', meta.frosting);
    if (frostingOpt?.price_modifier) {
        unitPrice += Number(frostingOpt.price_modifier) || 0;
    }

    const toppingOpt = findMatchingOption(options, productType, 'topping', meta.topping);
    if (toppingOpt?.price_modifier) {
        unitPrice += Number(toppingOpt.price_modifier) || 0;
    }

    const dietaryMultiplier = isCupcakeSet ? 6 : 1;
    for (const dietaryName of meta.dietary) {
        const dietaryOpt = findMatchingOption(options, productType, 'dietary', dietaryName);
        if (dietaryOpt?.price_modifier) {
            unitPrice += (Number(dietaryOpt.price_modifier) || 0) * dietaryMultiplier;
        }
    }

    return roundMoney(unitPrice);
}

export function calculateLineTotal(
    product: PricingProduct,
    options: PricingOption[],
    rawMetadata: Record<string, unknown> | null | undefined,
    quantity: number
): { unitPrice: number; lineTotal: number } {
    const safeQty = Math.max(1, Math.min(100, Math.floor(quantity) || 1));
    const unitPrice = calculateProductUnitPrice(product, options, rawMetadata, safeQty);
    return {
        unitPrice,
        lineTotal: roundMoney(unitPrice * safeQty),
    };
}

export function validateItemOptions(
    product: PricingProduct,
    options: PricingOption[],
    rawMetadata: Record<string, unknown> | null | undefined
): string | null {
    const meta = normalizeItemMetadata(rawMetadata);
    const productType = product.product_type;
    const typeOptions = options.filter((opt) => opt.product_type === productType);

    if (typeOptions.length === 0) {
        return null;
    }

    const checkSingle = (category: string, value: string | undefined): string | null => {
        if (!value || value.toLowerCase() === 'none') return null;
        const categoryOpts = typeOptions.filter((opt) => opt.option_category === category);
        if (categoryOpts.length === 0) return null;
        const match = findMatchingOption(options, productType, category, value);
        if (!match) {
            return `Invalid ${category} option selected for ${product.name}.`;
        }
        if (productType === 'cupcake_basic' && match.is_premium) {
            return `Premium ${category} options are not available for ${product.name}.`;
        }
        return null;
    };

    const singleChecks = [
        checkSingle('size', meta.size),
        checkSingle('base', meta.base),
        checkSingle('frosting', meta.frosting),
        checkSingle('topping', meta.topping),
    ];
    for (const err of singleChecks) {
        if (err) return err;
    }

    const dietaryOpts = typeOptions.filter((opt) => opt.option_category === 'dietary');
    if (dietaryOpts.length > 0) {
        for (const dietaryName of meta.dietary) {
            const match = findMatchingOption(options, productType, 'dietary', dietaryName);
            if (!match) {
                return `Invalid dietary option selected for ${product.name}.`;
            }
        }
    }

    return null;
}

export const STRIPE_PAYMENT_METHODS = ['stripe', 'card', 'fpx', 'grabpay', 'wallet'] as const;
export const OFFLINE_PAYMENT_METHODS = ['cash', 'bank_transfer', 'duitnow', 'manual'] as const;

export function isStripeBackedOrder(order: {
    stripe_payment_intent_id?: string | null;
    payment_method?: string | null;
}): boolean {
    if (order.stripe_payment_intent_id) return true;
    const method = (order.payment_method ?? '').toLowerCase();
    return (STRIPE_PAYMENT_METHODS as readonly string[]).includes(method);
}

export function isSafeStripeReceiptUrl(url: string | null | undefined): boolean {
    if (!url) return false;
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        return host === 'pay.stripe.com' || host === 'receipt.stripe.com';
    } catch {
        return false;
    }
}

export const AUTO_COMPLETE_AFTER_DAYS = 3;
export const AUTO_COMPLETE_AFTER_MS = AUTO_COMPLETE_AFTER_DAYS * 24 * 60 * 60 * 1000;

export function getAutoCompleteCountdown(
    deliveredAt: string | null | undefined,
    nowMs = Date.now()
): string | null {
    if (!deliveredAt) return null;
    const deliveredMs = new Date(deliveredAt).getTime();
    if (Number.isNaN(deliveredMs)) return null;
    const remainingMs = deliveredMs + AUTO_COMPLETE_AFTER_MS - nowMs;
    if (remainingMs <= 0) return 'Auto-completes soon';

    const totalMinutes = Math.ceil(remainingMs / 60_000);
    const days = Math.floor(totalMinutes / (24 * 60));
    const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    const minutes = totalMinutes % 60;

    if (days > 0) {
        return `Auto-completes in ${days}d ${hours}h`;
    }
    if (hours > 0) {
        return `Auto-completes in ${hours}h ${minutes}m`;
    }
    return `Auto-completes in ${minutes}m`;
}

// Registered customer orders stop at delivered; the customer confirms receipt or auto-completion runs after 3 days.
export const CUSTOMER_ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
    pending: ['paid', 'cancelled'],
    pending_payment: ['paid', 'cancelled'],
    paid: ['preparing', 'processing', 'cancelled', 'refunded'],
    processing: ['preparing', 'ready_to_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'refunded'],
    preparing: ['ready_to_pickup', 'out_for_delivery', 'delivered', 'cancelled', 'refunded'],
    ready_to_pickup: ['delivered', 'cancelled', 'refunded'],
    out_for_delivery: ['delivered', 'cancelled', 'refunded'],
    shipped: ['delivered', 'refunded'],
    delivered: ['refunded'],
    completed: ['refunded'],
    cancelled: [],
    refunded: [],
};

export const STRIPE_CUSTOMER_ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
    pending: ['cancelled'],
    pending_payment: ['cancelled'],
    paid: ['preparing', 'processing'],
    processing: ['preparing', 'ready_to_pickup', 'out_for_delivery', 'delivered'],
    preparing: ['ready_to_pickup', 'out_for_delivery', 'delivered'],
    ready_to_pickup: ['delivered'],
    out_for_delivery: ['delivered'],
    shipped: ['delivered'],
    delivered: [],
    completed: [],
    cancelled: [],
    refunded: [],
};

// Walk-in / guest orders without a user account have no buyer portal, so admins may close them as completed.
export const GUEST_ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
    pending: ['paid', 'cancelled'],
    pending_payment: ['paid', 'cancelled'],
    paid: ['preparing', 'processing', 'cancelled', 'refunded'],
    processing: ['preparing', 'ready_to_pickup', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'refunded'],
    preparing: ['ready_to_pickup', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'refunded'],
    ready_to_pickup: ['delivered', 'completed', 'cancelled', 'refunded'],
    out_for_delivery: ['delivered', 'completed', 'cancelled', 'refunded'],
    shipped: ['delivered', 'completed', 'refunded'],
    delivered: ['completed', 'refunded'],
    completed: ['refunded'],
    cancelled: [],
    refunded: [],
};

export const ORDER_STATUS_TRANSITIONS = CUSTOMER_ORDER_STATUS_TRANSITIONS;
export const STRIPE_ORDER_STATUS_TRANSITIONS = STRIPE_CUSTOMER_ORDER_STATUS_TRANSITIONS;

export function getAllowedAdminOrderTransitions(
    currentStatus: string,
    isStripeOrder: boolean,
    hasCustomerAccount = true
): readonly string[] {
    const normalized = currentStatus.toLowerCase();
    if (!hasCustomerAccount && !isStripeOrder) {
        return GUEST_ORDER_STATUS_TRANSITIONS[normalized] ?? [];
    }
    return isStripeOrder
        ? (STRIPE_CUSTOMER_ORDER_STATUS_TRANSITIONS[normalized] ?? [])
        : (CUSTOMER_ORDER_STATUS_TRANSITIONS[normalized] ?? []);
}

export function canRefundStripeOrder(order: {
    status: string;
    stripe_payment_intent_id?: string | null;
}): boolean {
    if (!order.stripe_payment_intent_id) return false;
    return (REVENUE_ORDER_STATUSES as readonly string[]).includes(order.status.toLowerCase());
}

export function canSyncStripeOrder(order: {
    status: string;
    stripe_payment_intent_id?: string | null;
}): boolean {
    if (!order.stripe_payment_intent_id) return false;
    const s = order.status.toLowerCase();
    return s === 'pending_payment' || s === 'pending' || (REVENUE_ORDER_STATUSES as readonly string[]).includes(s);
}

export function canDeleteOrderRecord(order: {
    status: string;
    stripe_payment_intent_id?: string | null;
}): boolean {
    return !order.stripe_payment_intent_id && order.status.toLowerCase() === 'cancelled';
}

export const REVENUE_ORDER_STATUSES = [
    'paid',
    'processing',
    'preparing',
    'ready_to_pickup',
    'out_for_delivery',
    'shipped',
    'delivered',
    'completed',
] as const;

export const TERMINAL_ORDER_STATUSES = ['completed', 'cancelled', 'refunded'] as const;

export const ALL_ORDER_STATUSES = [
    'pending',
    'pending_payment',
    'paid',
    'processing',
    'preparing',
    'ready_to_pickup',
    'out_for_delivery',
    'shipped',
    'delivered',
    'completed',
    'cancelled',
    'refunded',
] as const;

export function getOrderStatusLabel(status: string): string {
    const map: Record<string, string> = {
        pending: 'Pending',
        pending_payment: 'To Pay',
        paid: 'Paid',
        processing: 'Processing',
        preparing: 'Preparing',
        ready_to_pickup: 'Ready to Pickup',
        out_for_delivery: 'Out for Delivery',
        shipped: 'Shipped',
        delivered: 'Delivered',
        completed: 'Completed',
        cancelled: 'Cancelled',
        refunded: 'Refunded',
    };
    return map[status.toLowerCase()] ?? status.replace(/_/g, ' ');
}

export function getOrderStatusBadgeClass(status: string): string {
    switch (status.toLowerCase()) {
        case 'pending':
        case 'pending_payment':
            return 'bg-[#FEF6E7] text-[#8F5109] border-[#F4D9A6]';
        case 'paid':
            return 'bg-[#EFF3FA] text-[#2B4B80] border-[#CCD8EE]';
        case 'processing':
        case 'preparing':
            return 'bg-[#FDEFF2] text-[#9E194D] border-[#F8C9D4]';
        case 'ready_to_pickup':
        case 'out_for_delivery':
        case 'shipped':
            return 'bg-[#EFF3FA] text-[#2B4B80] border-[#CCD8EE]';
        case 'delivered':
        case 'completed':
            return 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]';
        case 'cancelled':
        case 'refunded':
            return 'bg-[#F3EFEA] text-[#5C5052] border-[#E4DDD5]';
        default:
            return 'bg-[#F3EFEA] text-[#5C5052] border-[#E4DDD5]';
    }
}
