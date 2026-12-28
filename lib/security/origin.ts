export function isSameOrigin(request: Request): boolean {
    const fetchSite = request.headers.get('sec-fetch-site')?.toLowerCase();
    if (fetchSite === 'cross-site') {
        return false;
    }

    const allowedOrigins = new Set<string>();
    let defaultProtocol = 'https:';

    try {
        const reqUrl = new URL(request.url);
        defaultProtocol = reqUrl.protocol;
        allowedOrigins.add(reqUrl.origin.toLowerCase());
    } catch {
        // Ignore malformed request URL
    }

    const hostHeader = request.headers.get('host');
    if (hostHeader) {
        const host = hostHeader.split(',')[0].trim().toLowerCase();
        const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0].trim().toLowerCase();
        const proto = forwardedProto === 'http' || forwardedProto === 'https'
            ? `${forwardedProto}:`
            : defaultProtocol;
        allowedOrigins.add(`${proto}//${host}`);
    }

    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (siteUrl) {
        try {
            allowedOrigins.add(new URL(siteUrl).origin.toLowerCase());
        } catch {
            // Ignore malformed configured site URL
        }
    }

    const vercelUrl = process.env.VERCEL_URL;
    if (vercelUrl) {
        const cleaned = vercelUrl.replace(/^https?:\/\//i, '').trim().toLowerCase();
        if (cleaned) {
            allowedOrigins.add(`https://${cleaned}`);
        }
    }

    const origin = request.headers.get('origin');
    if (origin) {
        try {
            return allowedOrigins.has(new URL(origin).origin.toLowerCase());
        } catch {
            return false;
        }
    }

    const referer = request.headers.get('referer');
    if (referer) {
        try {
            return allowedOrigins.has(new URL(referer).origin.toLowerCase());
        } catch {
            return false;
        }
    }

    return fetchSite === 'same-origin';
}
