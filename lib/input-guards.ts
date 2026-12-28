export const PRODUCT_LIMITS = {
    NAME_MAX: 80,
    DESCRIPTION_MAX: 500,
    SIZE_VARIANT_MAX: 40,
    PRICE_MIN: 0,
    PRICE_MAX: 10000,
    STOCK_MIN: 0,
    STOCK_MAX: 9999,
    MIN_NOTICE_MIN: 0,
    MIN_NOTICE_MAX: 90,
    TAGS_MAX: 8,
    TAG_MAX_LENGTH: 24,
    GALLERY_MAX: 8,
    CATEGORY_NAME_MAX: 40,
    OPTION_NAME_MAX: 50,
    OPTION_DESCRIPTION_MAX: 120,
    OPTION_PRICE_MAX: 1000,
    ORDER_ITEM_NAME_MAX: 80,
    ORDER_ITEM_NOTES_MAX: 300,
    ORDER_QTY_MAX: 100,
} as const;

export const CHAT_LIMITS = {
    SUBJECT_MAX: 100,
    MESSAGE_MAX: 1000,
    OFFER_TITLE_MAX: 100,
    OFFER_DESCRIPTION_MAX: 400,
    OFFER_PRICE_MIN: 1,
    OFFER_PRICE_MAX: 10000,
    OFFER_QTY_MIN: 1,
    OFFER_QTY_MAX: 100,
    MAX_ATTACHMENTS_PER_MESSAGE: 3,
    MAX_ATTACHMENT_BYTES: 5 * 1024 * 1024,
    MAX_OPEN_CONVERSATIONS_PER_CUSTOMER: 5,
    MAX_MESSAGES_PER_MINUTE: 20,
} as const;

const CONTROL_AND_BIDI_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const HTML_TAG_REGEX = /<[^>]*>/g;

export function sanitizePlainText(
    input: string | null | undefined,
    maxLength: number,
    options?: { allowNewlines?: boolean }
): string {
    if (!input) return '';
    const stripped = input
        .replace(CONTROL_AND_BIDI_REGEX, '')
        .replace(HTML_TAG_REGEX, '');

    const normalized = options?.allowNewlines
        ? stripped
              .replace(/\r\n?/g, '\n')
              .replace(/[^\S\n]+/g, ' ')
              .replace(/\n{3,}/g, '\n\n')
        : stripped.replace(/\s+/g, ' ');

    return normalized.trim().slice(0, maxLength);
}

export function sanitizeTagInput(input: string): string {
    return sanitizePlainText(input.replace(/,/g, ''), PRODUCT_LIMITS.TAG_MAX_LENGTH);
}

export function sanitizeCurrencyInput(raw: string, max: number = PRODUCT_LIMITS.PRICE_MAX): string {
    if (!raw) return '';
    const cleaned = raw.replace(/[^0-9.]/g, '');
    if (!cleaned) return '';

    const firstDot = cleaned.indexOf('.');
    const normalized =
        firstDot === -1
            ? cleaned
            : `${cleaned.slice(0, firstDot)}.${cleaned.slice(firstDot + 1).replace(/\./g, '').slice(0, 2)}`;

    const [intPartRaw, decPart] = normalized.split('.');
    const intPart = intPartRaw.replace(/^0+(?=\d)/, '').slice(0, 6);
    const candidate = decPart !== undefined ? `${intPart || '0'}.${decPart}` : intPart;

    const numeric = Number(candidate);
    if (!Number.isFinite(numeric)) return '';
    if (numeric > max) return String(max);
    return candidate;
}

export function sanitizeIntegerInput(raw: string, max: number): string {
    if (!raw) return '';
    const digits = raw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '').slice(0, 6);
    if (!digits) return '';
    const numeric = Number.parseInt(digits, 10);
    if (!Number.isFinite(numeric)) return '';
    if (numeric > max) return String(max);
    return String(numeric);
}

export function parseSafeCurrency(raw: string | number | null | undefined, max: number = PRODUCT_LIMITS.PRICE_MAX): number {
    if (typeof raw === 'number') {
        if (!Number.isFinite(raw) || raw < 0) return 0;
        return Math.min(max, Math.round(raw * 100) / 100);
    }
    const cleaned = sanitizeCurrencyInput(String(raw ?? ''), max);
    if (!cleaned) return 0;
    const numeric = Number(cleaned);
    if (!Number.isFinite(numeric) || numeric < 0) return 0;
    return Math.min(max, Math.round(numeric * 100) / 100);
}

export function hasAtMostTwoDecimals(value: number): boolean {
    if (!Number.isFinite(value)) return false;
    return Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;
}
