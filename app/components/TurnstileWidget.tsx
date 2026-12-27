'use client';

import { useEffect, useRef, useState } from 'react';

interface TurnstileWidgetProps {
    onVerify: (token: string) => void;
    theme?: 'light' | 'dark' | 'auto';
    retry?: 'auto' | 'never';
}

export default function TurnstileWidget({ onVerify, theme = 'auto', retry = 'never' }: TurnstileWidgetProps) {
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

    // Use a ref to store the latest callback to avoid re-running the effect
    const onVerifyRef = useRef(onVerify);

    useEffect(() => {
        onVerifyRef.current = onVerify;
    }, [onVerify]);

    useEffect(() => {
        if (!scriptLoaded || !containerRef.current || !window.turnstile) return;

        const widgetId = window.turnstile.render(containerRef.current, {
            sitekey: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY!,
            theme,
            retry,
            size: 'normal',
            callback: (token: string) => {
                onVerifyRef.current(token);
            },
        });

        return () => {
            if (window.turnstile) {
                window.turnstile.remove(widgetId);
            }
        };
    }, [scriptLoaded, theme, retry]);

    return <div ref={containerRef} className="relative w-full max-w-[300px] min-h-[65px] mx-auto my-1 overflow-hidden flex items-center justify-center" />;
}

// Add types for window.turnstile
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
                }
            ) => string;
            remove: (widgetId: string) => void;
            reset: (widgetId?: string) => void;
        };
    }
}