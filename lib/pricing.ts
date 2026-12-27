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

export const ORDER_STATUS_TRANSITIONS: Record<string, readonly string[]> = {
    pending: ['pending_payment', 'paid', 'cancelled'],
    pending_payment: ['paid', 'cancelled'],
    paid: ['preparing', 'processing', 'cancelled', 'refunded'],
    processing: ['preparing', 'ready_to_pickup', 'out_for_delivery', 'completed', 'delivered', 'cancelled', 'refunded'],
    preparing: ['ready_to_pickup', 'out_for_delivery', 'completed', 'cancelled', 'refunded'],
    ready_to_pickup: ['completed', 'cancelled', 'refunded'],
    out_for_delivery: ['delivered', 'completed', 'cancelled', 'refunded'],
    shipped: ['delivered', 'completed', 'refunded'],
    delivered: ['completed', 'refunded'],
    completed: ['refunded'],
    cancelled: [],
    refunded: [],
};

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
            return 'bg-amber-50 text-amber-800 border-amber-200';
        case 'paid':
            return 'bg-sky-50 text-sky-800 border-sky-200';
        case 'processing':
        case 'preparing':
            return 'bg-indigo-50 text-indigo-800 border-indigo-200';
        case 'ready_to_pickup':
        case 'out_for_delivery':
        case 'shipped':
            return 'bg-purple-50 text-purple-800 border-purple-200';
        case 'delivered':
        case 'completed':
            return 'bg-emerald-50 text-emerald-800 border-emerald-200';
        case 'cancelled':
        case 'refunded':
            return 'bg-neutral-100 text-neutral-700 border-neutral-200';
        default:
            return 'bg-neutral-50 text-neutral-700 border-neutral-200';
    }
}
