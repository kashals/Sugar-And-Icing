export function getSafeRedirectPath(raw: string | null | undefined, fallback = '/profile'): string {
    if (!raw || typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    if (!/^\/(?!\/|\\)/.test(trimmed)) return fallback;
    if (trimmed.includes('://') || /[\r\n\0]/.test(trimmed)) return fallback;
    return trimmed;
}
