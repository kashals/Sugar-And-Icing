'use client';

import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ReactNode,
} from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, Loader2, Undo2, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'info';

export interface ToastAction {
    label: string;
    onClick: () => void | Promise<void>;
}

export interface ToastOptions {
    duration?: number;
    action?: ToastAction;
}

interface ToastItem {
    id: string;
    variant: ToastVariant;
    message: string;
    duration: number;
    action?: ToastAction;
}

interface ToastContextValue {
    show: (variant: ToastVariant, message: string, options?: ToastOptions) => string;
    success: (message: string, options?: ToastOptions) => string;
    error: (message: string, options?: ToastOptions) => string;
    info: (message: string, options?: ToastOptions) => string;
    dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const MAX_TOASTS = 4;
const DEFAULT_DURATION_MS = 3000;
const ACTION_DURATION_MS = 5000;

function ToastCard({
    item,
    onDismiss,
}: {
    item: ToastItem;
    onDismiss: (id: string) => void;
}) {
    const [runningAction, setRunningAction] = useState(false);
    const remainingRef = useRef(item.duration);
    const startedAtRef = useRef<number>(0);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    const startTimer = useCallback(() => {
        clearTimer();
        if (remainingRef.current <= 0) {
            onDismiss(item.id);
            return;
        }
        startedAtRef.current = Date.now();
        timerRef.current = setTimeout(() => {
            onDismiss(item.id);
        }, remainingRef.current);
    }, [clearTimer, item.id, onDismiss]);

    useEffect(() => {
        startTimer();
        return clearTimer;
    }, [startTimer, clearTimer]);

    const handleMouseEnter = () => {
        if (timerRef.current !== null) {
            const elapsed = Date.now() - startedAtRef.current;
            remainingRef.current = Math.max(0, remainingRef.current - elapsed);
            clearTimer();
        }
    };

    const handleMouseLeave = () => {
        if (!runningAction) {
            startTimer();
        }
    };

    const handleActionClick = async () => {
        if (!item.action || runningAction) return;
        clearTimer();
        setRunningAction(true);
        try {
            await item.action.onClick();
        } finally {
            onDismiss(item.id);
        }
    };

    const iconWrapClass =
        item.variant === 'success'
            ? 'bg-[#EBF7F0] text-[#15633B]'
            : item.variant === 'error'
              ? 'bg-[#FDF1F0] text-[#9A2C20]'
              : 'bg-blush text-rose';

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 14, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            role={item.variant === 'error' ? 'alert' : 'status'}
            aria-live={item.variant === 'error' ? 'assertive' : 'polite'}
            className="pointer-events-auto w-full rounded-2xl border border-border-strong bg-canvas/95 backdrop-blur-md shadow-[0_18px_40px_-14px_rgba(35,26,27,0.22)] px-3.5 py-3 flex items-center gap-3"
        >
            <span
                className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${iconWrapClass}`}
                aria-hidden="true"
            >
                {item.variant === 'success' ? (
                    <CheckCircle2 className="w-4 h-4" strokeWidth={1.8} />
                ) : item.variant === 'error' ? (
                    <AlertCircle className="w-4 h-4" strokeWidth={1.8} />
                ) : (
                    <Info className="w-4 h-4" strokeWidth={1.8} />
                )}
            </span>

            <p className="text-xs sm:text-[13px] font-medium text-ink leading-snug flex-1 min-w-0">
                {item.message}
            </p>

            {item.action && (
                <button
                    type="button"
                    disabled={runningAction}
                    onClick={() => void handleActionClick()}
                    className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border-strong bg-surface text-xs font-semibold text-ink hover:border-rose hover:text-rose transition-colors shrink-0 disabled:opacity-60"
                >
                    {runningAction ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                        <Undo2 className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                    )}
                    {item.action.label}
                </button>
            )}

            <button
                type="button"
                onClick={() => onDismiss(item.id)}
                aria-label="Close notification"
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-ink-muted hover:text-ink hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
            >
                <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
            </button>
        </motion.div>
    );
}

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);

    const dismiss = useCallback((id: string) => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
    }, []);

    const show = useCallback(
        (variant: ToastVariant, message: string, options?: ToastOptions): string => {
            const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
            const duration =
                options?.duration ?? (options?.action ? ACTION_DURATION_MS : DEFAULT_DURATION_MS);

            setToasts((prev) => {
                const next = [...prev, { id, variant, message, duration, action: options?.action }];
                return next.length > MAX_TOASTS ? next.slice(next.length - MAX_TOASTS) : next;
            });
            return id;
        },
        []
    );

    const value = useMemo<ToastContextValue>(
        () => ({
            show,
            success: (message, options) => show('success', message, options),
            error: (message, options) => show('error', message, options),
            info: (message, options) => show('info', message, options),
            dismiss,
        }),
        [show, dismiss]
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-label="Notifications"
                className="fixed bottom-[calc(env(safe-area-inset-bottom)+16px)] inset-x-3.5 sm:left-auto sm:bottom-6 sm:right-6 z-[130] pointer-events-none flex flex-col gap-2 sm:w-full sm:max-w-sm print:hidden"
            >
                <AnimatePresence mode="popLayout" initial={false}>
                    {toasts.map((item) => (
                        <ToastCard key={item.id} item={item} onDismiss={dismiss} />
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    );
}

export function useToast(): ToastContextValue {
    const ctx = useContext(ToastContext);
    if (!ctx) {
        throw new Error('useToast must be used within a ToastProvider.');
    }
    return ctx;
}
