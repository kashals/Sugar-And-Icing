'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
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
            ) : backHref ? (
                <Link
                    href={backHref}
                    className="inline-flex items-center gap-2 text-sm font-medium text-ink hover:text-rose transition-colors min-w-0"
                >
                    <ArrowLeft className="w-4 h-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
                    <span className="truncate">{title || backLabel}</span>
                </Link>
            ) : (
                <span className="font-serif text-[20px] font-semibold text-ink truncate">
                    {title}
                </span>
            )}

            <div className="flex items-center gap-1 shrink-0">
                <InboxTrigger />
            </div>
        </header>
    );
}
