export function isSameOrigin(request: Request): boolean {
    const origin = request.headers.get('origin');
    if (!origin) return true;

    let originHost: string;
    try {
        originHost = new URL(origin).host.toLowerCase();
    } catch {
        return false;
    }

    const allowedHosts = new Set<string>();
    const hostHeader = request.headers.get('host');
    const forwardedHost = request.headers.get('x-forwarded-host');

    if (hostHeader) {
        allowedHosts.add(hostHeader.split(',')[0].trim().toLowerCase());
    }
    if (forwardedHost) {
        allowedHosts.add(forwardedHost.split(',')[0].trim().toLowerCase());
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl) {
        try {
            allowedHosts.add(new URL(siteUrl).host.toLowerCase());
        } catch {
            // Ignore malformed configured site URL
        }
    }

    return allowedHosts.has(originHost);
}
