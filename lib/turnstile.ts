interface TurnstileResponse {
    success?: boolean;
    hostname?: string;
    'error-codes'?: string[];
}

export async function verifyTurnstileToken(token: string, remoteip?: string): Promise<boolean> {
    const secretKey = process.env.TURNSTILE_SECRET_KEY;
    if (!secretKey) {
        console.error('TURNSTILE_SECRET_KEY is not configured');
        return false;
    }

    if (!token || typeof token !== 'string' || token.length > 4096) {
        return false;
    }

    try {
        const formData = new FormData();
        formData.append('secret', secretKey);
        formData.append('response', token);
        if (remoteip) {
            formData.append('remoteip', remoteip);
        }

        const result = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            body: formData,
            signal: AbortSignal.timeout(5000),
        });

        if (!result.ok) {
            return false;
        }

        const outcome = (await result.json()) as TurnstileResponse;
        if (outcome.success !== true) {
            console.warn('Turnstile verification rejected:', outcome['error-codes'] ?? []);
            return false;
        }
        return true;
    } catch (error) {
        console.error('Turnstile verification error:', error instanceof Error ? error.message : 'unknown');
        return false;
    }
}
