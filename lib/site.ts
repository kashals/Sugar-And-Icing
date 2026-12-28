import { cache } from 'react';
import { createPublicClient } from '@/lib/supabase/public';

export const SITE_NAME = 'Sugar & Icing';
export const SITE_DESCRIPTION =
    'Handcrafted custom celebration cakes, brownies, cupcake boxes, and small-batch bakes from Brickfields, Kuala Lumpur. Local pickup and 50470 delivery.';
export const STUDIO_STREET = 'Lot 633, Jalan Tebing, Brickfields';
export const STUDIO_POSTCODE = '50470';
export const STUDIO_CITY = 'Kuala Lumpur';
export const STUDIO_COUNTRY = 'MY';
export const STUDIO_PHONE = '+60108091351';
export const STUDIO_EMAIL = 'sugarandicingshop@gmail.com';
export const DEFAULT_SITE_URL = 'https://sugarandicing.vercel.app';

function resolveSiteUrl(): string {
    const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
    if (!raw) return DEFAULT_SITE_URL;
    try {
        const parsed = new URL(raw);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
            return DEFAULT_SITE_URL;
        }
        return parsed.origin.replace(/\/+$/, '');
    } catch {
        return DEFAULT_SITE_URL;
    }
}

export const SITE_URL = resolveSiteUrl();

export function toAbsoluteUrl(path: string): string {
    if (!path) return SITE_URL;
    if (/^https?:\/\//i.test(path)) return path;
    return `${SITE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

export function truncateText(input: string, maxLength: number): string {
    const clean = input.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxLength) return clean;
    const clipped = clean.slice(0, Math.max(0, maxLength - 3)).trimEnd();
    return `${clipped}...`;
}

export function formatSeoDescription(
    primary: string | null | undefined,
    fallback: string,
    minLength = 140,
    maxLength = 160
): string {
    const cleaned = (primary ?? '').replace(/\s+/g, ' ').trim();
    if (!cleaned) return truncateText(fallback, maxLength);
    if (cleaned.length >= minLength && cleaned.length <= maxLength) return cleaned;
    if (cleaned.length > maxLength) return truncateText(cleaned, maxLength);
    const combined = `${cleaned}${cleaned.endsWith('.') ? '' : '.'} ${fallback}`;
    return truncateText(combined, maxLength);
}

const SLUG_UUID_REGEX = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

export function extractUuidFromSlug(slug: string): string | null {
    const match = SLUG_UUID_REGEX.exec(slug);
    return match ? match[1] : null;
}

export interface PublicProductSeo {
    id: string;
    name: string;
    description: string | null;
    image_url: string | null;
    base_price: number;
    product_type: string | null;
    is_available: boolean | null;
    updated_at: string | null;
    created_at: string | null;
    averageRating: number | null;
    reviewCount: number;
}

export const fetchPublicProductBySlug = cache(async function fetchPublicProductBySlug(
    slug: string,
    expectedKind?: 'cake' | 'treat'
): Promise<PublicProductSeo | null> {
    const uuid = extractUuidFromSlug(slug);
    if (!uuid) return null;

    try {
        const supabase = createPublicClient();
        const [productRes, reviewRes] = await Promise.all([
            supabase
                .from('products')
                .select('id, name, description, image_url, base_price, product_type, is_available, updated_at, created_at')
                .eq('id', uuid)
                .eq('is_available', true)
                .maybeSingle(),
            expectedKind === 'cake'
                ? Promise.resolve({ data: null })
                : supabase
                      .from('reviews')
                      .select('rating')
                      .eq('product_id', uuid),
        ]);

        const { data: product, error } = productRes;
        if (error || !product) return null;
        if (expectedKind === 'cake' && product.product_type !== 'cake') return null;
        if (expectedKind === 'treat' && product.product_type === 'cake') return null;

        const ratings = (reviewRes.data ?? [])
            .map((r) => Number(r.rating))
            .filter((n) => Number.isFinite(n) && n >= 1 && n <= 5);
        const reviewCount = ratings.length;
        const averageRating =
            reviewCount > 0
                ? Math.round((ratings.reduce((sum, r) => sum + r, 0) / reviewCount) * 10) / 10
                : null;

        return {
            id: product.id,
            name: product.name,
            description: product.description,
            image_url: product.image_url,
            base_price: Number(product.base_price) || 0,
            product_type: product.product_type,
            is_available: product.is_available,
            updated_at: product.updated_at,
            created_at: product.created_at,
            averageRating,
            reviewCount,
        };
    } catch (err) {
        console.error(
            'fetchPublicProductBySlug error:',
            err instanceof Error ? err.message : 'unknown'
        );
        return null;
    }
});
