'use client';

import { useEffect, useRef, useState } from 'react';

interface TurnstileWidgetProps {
    onVerify: (token: string) => void;
    onExpire?: () => void;
    theme?: 'light' | 'dark' | 'auto';
    retry?: 'auto' | 'never';
}

export default function TurnstileWidget({
    onVerify,
    onExpire,
    theme = 'light',
    retry = 'auto',
}: TurnstileWidgetProps) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [scriptLoaded, setScriptLoaded] = useState(false);

    useEffect(() => {
        if (document.getElementById('turnstile-script')) {
            const checkInterval = setInterval(() => {
                if (window.turnstile) {
                    clearInterval(checkInterval);
                    setScriptLoaded(true);
                }
            }, 50);
            return () => clearInterval(checkInterval);
        }

        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        script.id = 'turnstile-script';
        script.async = true;
        script.defer = true;
        script.onload = () => setScriptLoaded(true);
        document.body.appendChild(script);
    }, []);

    const onVerifyRef = useRef(onVerify);
    const onExpireRef = useRef(onExpire);

    useEffect(() => {
        onVerifyRef.current = onVerify;
    }, [onVerify]);

    useEffect(() => {
        onExpireRef.current = onExpire;
    }, [onExpire]);

    useEffect(() => {
        if (!scriptLoaded || !containerRef.current || !window.turnstile) return;

        const widgetId = window.turnstile.render(containerRef.current, {
            sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
            theme,
            retry,
            size: 'flexible',
            callback: (token: string) => {
                onVerifyRef.current(token);
            },
            'expired-callback': () => {
                onExpireRef.current?.();
            },
            'error-callback': () => {
                onExpireRef.current?.();
            },
        });

        return () => {
            if (window.turnstile) {
                window.turnstile.remove(widgetId);
            }
        };
    }, [scriptLoaded, theme, retry]);

    return (
        <div
            ref={containerRef}
            className="w-full min-h-[65px] flex items-center justify-center"
        />
    );
}

declare global {
    interface Window {
        turnstile: {
            render: (
                container: HTMLElement | string,
                options: {
                    sitekey: string;
                    theme?: 'light' | 'dark' | 'auto';
                    retry?: 'auto' | 'never';
                    size?: 'normal' | 'compact' | 'flexible';
                    callback?: (token: string) => void;
                    'expired-callback'?: () => void;
                    'error-callback'?: () => void;
                }
            ) => string;
            remove: (widgetId: string) => void;
            reset: (widgetId?: string) => void;
        };
    }
}
