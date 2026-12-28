export function getSafeRedirectPath(raw: string | null | undefined, fallback = '/profile'): string {
    if (!raw || typeof raw !== 'string') return fallback;
    const trimmed = raw.trim();
    if (/[\u0000-\u001F\u007F\\]/.test(trimmed)) return fallback;
    if (!/^\/(?!\/)/.test(trimmed)) return fallback;
    try {
        const base = 'https://local.invalid';
        const parsed = new URL(trimmed, base);
        if (parsed.origin !== base) return fallback;
        return `${parsed.pathname}${parsed.search}${parsed.hash}`;
    } catch {
        return fallback;
    }
}
