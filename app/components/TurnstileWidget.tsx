'use client';

import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';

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
    const [verified, setVerified] = useState(false);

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
                setVerified(true);
                onVerifyRef.current(token);
            },
            'expired-callback': () => {
                setVerified(false);
                onExpireRef.current?.();
            },
            'error-callback': () => {
                setVerified(false);
                onExpireRef.current?.();
            },
        });

        return () => {
            setVerified(false);
            if (window.turnstile) {
                window.turnstile.remove(widgetId);
            }
        };
    }, [scriptLoaded, theme, retry]);

    return (
        <div
            className={`w-full rounded-[12px] border bg-surface p-3 shadow-[var(--shadow-soft)] transition-colors ${
                verified ? 'border-[#C5E5D2]' : 'border-hairline'
            }`}
        >
            <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                    <ShieldCheck
                        className={`w-3.5 h-3.5 shrink-0 ${verified ? 'text-[#15633B]' : 'text-ink-muted'}`}
                        strokeWidth={1.8}
                        aria-hidden="true"
                    />
                    Security verification
                </span>
                <span
                    className={`text-[11px] font-medium ${
                        verified ? 'text-[#15633B]' : 'text-ink-muted'
                    }`}
                >
                    {verified ? 'Verified' : 'Cloudflare Turnstile'}
                </span>
            </div>
            <div
                ref={containerRef}
                className="relative w-full min-h-[65px] rounded-[8px] overflow-hidden bg-canvas/70 flex items-center justify-center"
            />
        </div>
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
