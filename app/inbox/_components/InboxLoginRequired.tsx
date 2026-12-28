import { Bell, MessageCircle } from 'lucide-react';
import Link from 'next/link';
import { buttonClass } from '@/app/components/ui/Button';

interface InboxLoginRequiredProps {
    variant?: 'inbox' | 'messages';
    title?: string;
    description?: string;
    redirectPath?: string;
}

export default function InboxLoginRequired({
    variant = 'inbox',
    title,
    description,
    redirectPath,
}: InboxLoginRequiredProps) {
    const isMessages = variant === 'messages';
    const heading = title ?? (isMessages ? 'Sign in to view messages' : 'Sign in to view inbox');
    const body =
        description ??
        (isMessages
            ? 'Chat with the studio about custom cakes, bulk orders, and price offers.'
            : 'Access order status updates, occasion reminders, and studio notices.');
    const nextHref = redirectPath ?? (isMessages ? '/messages' : '/inbox');
    const Icon = isMessages ? MessageCircle : Bell;

    return (
        <div className="min-h-[75vh] bg-canvas flex items-center justify-center px-5 py-16">
            <div className="text-center space-y-4 max-w-md bg-surface border border-hairline rounded-2xl p-8 shadow-[var(--shadow-card)]">
                <div className="w-12 h-12 bg-blush border border-blush-border rounded-[10px] flex items-center justify-center mx-auto">
                    <Icon className="w-5 h-5 text-rose" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-serif font-semibold text-ink">{heading}</h1>
                <p className="text-sm text-ink-secondary">{body}</p>
                <div className="pt-2">
                    <Link
                        href={`/login?next=${encodeURIComponent(nextHref)}`}
                        className={buttonClass({ variant: 'primary', size: 'lg' })}
                    >
                        Sign in
                    </Link>
                </div>
            </div>
        </div>
    );
}
