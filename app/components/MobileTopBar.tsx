'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import ChatTrigger from './ChatTrigger';
import InboxTrigger from './InboxTrigger';

interface MobileTopBarProps {
    showBrand?: boolean;
    title?: string;
    backHref?: string;
    backLabel?: string;
}

export default function MobileTopBar({
    showBrand = false,
    title,
    backHref,
    backLabel = 'Back',
}: MobileTopBarProps) {
    const router = useRouter();

    const handleBack = () => {
        if (typeof window !== 'undefined' && window.history.length > 1) {
            router.back();
        } else {
            router.push('/');
        }
    };

    return (
        <header className="lg:hidden sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-hairline px-4 h-14 flex items-center justify-between gap-3">
            {showBrand ? (
                <Link href="/" className="inline-flex items-center gap-2 min-w-0">
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt=""
                        width={26}
                        height={26}
                        className="object-contain shrink-0"
                    />
                    <span translate="no" className="font-serif text-[21px] font-semibold leading-none text-ink truncate">
                        Sugar &amp; Icing
                    </span>
                </Link>
            ) : (
                <div className="flex items-center gap-1.5 min-w-0">
                    {backHref ? (
                        <Link
                            href={backHref}
                            aria-label={`Go back to ${backLabel}`}
                            className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:text-rose hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                        </Link>
                    ) : (
                        <button
                            type="button"
                            onClick={handleBack}
                            aria-label="Go back"
                            className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:text-rose hover:bg-subtle transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                        >
                            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                        </button>
                    )}
                    <span className="font-serif text-[19px] font-semibold leading-none text-ink truncate">
                        {title || backLabel}
                    </span>
                </div>
            )}

            <div className="flex items-center gap-1 shrink-0">
                <ChatTrigger />
                <InboxTrigger />
            </div>
        </header>
    );
}
