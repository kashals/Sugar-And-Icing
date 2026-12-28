import { getAllowedStorageOrigin } from '@/lib/config';
import {
    PRODUCT_LIMITS,
    sanitizePlainText,
    sanitizeTagInput,
} from '@/lib/input-guards';
import {
    productDraftPayloadSchema,
    type ProductDraftPayload,
} from '@/lib/validations';

const LOCAL_IMAGE_PATH_REGEX = /^\/images\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp|gif|avif)$/i;
const STORAGE_PUBLIC_PREFIX = '/storage/v1/object/public/product-images/';

function hasSafeDecodedPath(rawRelativePath: string): boolean {
    if (!rawRelativePath || rawRelativePath.startsWith('/')) return false;
    let decoded: string;
    try {
        decoded = decodeURIComponent(rawRelativePath);
    } catch {
        return false;
    }
    if (decoded.includes('\\') || decoded.includes('\0')) return false;
    const segments = decoded.split('/');
    return segments.every(
        (segment) => segment.length > 0 && segment !== '.' && segment !== '..'
    );
}

export function isAllowedProductImageUrl(url: string): boolean {
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (LOCAL_IMAGE_PATH_REGEX.test(trimmed) && !trimmed.includes('..')) {
        return true;
    }
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol !== 'https:') return false;
        if (parsed.search || parsed.hash) return false;
        const allowedOrigin = getAllowedStorageOrigin();
        if (!allowedOrigin || parsed.origin !== allowedOrigin) return false;
        if (!parsed.pathname.startsWith(STORAGE_PUBLIC_PREFIX)) return false;
        const relativePath = parsed.pathname.slice(STORAGE_PUBLIC_PREFIX.length);
        return hasSafeDecodedPath(relativePath);
    } catch {
        return false;
    }
}

export function normalizeProductImageUrl(url: string): string | null {
    const trimmed = url.trim();
    if (!isAllowedProductImageUrl(trimmed)) return null;
    if (LOCAL_IMAGE_PATH_REGEX.test(trimmed)) return trimmed;
    const parsed = new URL(trimmed);
    return `${parsed.origin}${parsed.pathname}`;
}

export function extractProductStoragePath(url: string): string | null {
    const trimmed = url.trim();
    if (LOCAL_IMAGE_PATH_REGEX.test(trimmed)) return null;
    if (!isAllowedProductImageUrl(trimmed)) return null;
    const parsed = new URL(trimmed);
    const relativePath = parsed.pathname.slice(STORAGE_PUBLIC_PREFIX.length);
    return hasSafeDecodedPath(relativePath) ? relativePath : null;
}

export function sanitizeDraftPayload(
    rawPayload: unknown
): { data?: ProductDraftPayload; error?: string } {
    const parsed = productDraftPayloadSchema.safeParse(rawPayload);
    if (!parsed.success) {
        return { error: 'Draft contains invalid data.' };
    }
    const d = parsed.data;
    const safeMain = d.mainImageUrls
        .map(normalizeProductImageUrl)
        .filter((u): u is string => Boolean(u))
        .slice(0, 1);
    const safeGallery = d.galleryUrls
        .map(normalizeProductImageUrl)
        .filter((u): u is string => Boolean(u))
        .slice(0, PRODUCT_LIMITS.GALLERY_MAX);

    return {
        data: {
            ...d,
            name: sanitizePlainText(d.name, PRODUCT_LIMITS.NAME_MAX),
            description: sanitizePlainText(d.description, PRODUCT_LIMITS.DESCRIPTION_MAX, {
                allowNewlines: true,
            }),
            sizeVariant: sanitizePlainText(d.sizeVariant, PRODUCT_LIMITS.SIZE_VARIANT_MAX),
            customTypeLabel: sanitizePlainText(d.customTypeLabel, 40),
            tags: d.tags
                .map(sanitizeTagInput)
                .filter(Boolean)
                .slice(0, PRODUCT_LIMITS.TAGS_MAX),
            mainImageUrls: safeMain,
            galleryUrls: safeGallery,
        },
    };
}
