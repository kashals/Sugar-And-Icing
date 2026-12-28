import Link from 'next/link';
import { buttonClass } from '@/app/components/ui/Button';

export default function AdminNotFound() {
    return (
        <div className="max-w-xl mx-auto my-16 bg-surface rounded-2xl border border-hairline p-8 text-center">
            <p className="text-xs font-semibold text-rose mb-2 tabular-nums">404</p>
            <h1 className="text-2xl font-serif font-medium text-ink mb-2">
                Record not found
            </h1>
            <p className="text-sm text-ink-secondary mb-6">
                The requested admin page or record does not exist.
            </p>
            <Link
                href="/admin"
                className={buttonClass({ variant: 'dark', size: 'md' })}
            >
                Back to overview
            </Link>
        </div>
    );
}
