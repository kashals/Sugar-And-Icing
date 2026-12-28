import type { ReactNode } from 'react';
import Link from 'next/link';
import MobileTopBar from '@/app/components/MobileTopBar';

interface LegalSection {
    heading: string;
    body: ReactNode;
}

interface LegalPageLayoutProps {
    mobileTitle: string;
    title: string;
    subtitle: string;
    lastUpdated: string;
    sections: LegalSection[];
}

export function LegalPageLayout({
    mobileTitle,
    title,
    subtitle,
    lastUpdated,
    sections,
}: LegalPageLayoutProps) {
    return (
        <div className="min-h-screen bg-canvas pb-28 lg:pb-16">
            <MobileTopBar title={mobileTitle} backHref="/" />

            <div className="max-w-3xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 lg:pt-28">
                <div className="mb-6">
                    <p className="text-xs font-medium text-ink-muted mb-2">
                        Last updated {lastUpdated}
                    </p>
                    <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-ink tracking-[-0.02em]">
                        {title}
                    </h1>
                    <p className="text-sm sm:text-base text-ink-secondary mt-2 leading-relaxed">
                        {subtitle}
                    </p>
                </div>

                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] divide-y divide-hairline overflow-hidden">
                    {sections.map((section) => (
                        <section key={section.heading} className="p-5 sm:p-6 space-y-2.5">
                            <h2 className="font-serif text-xl font-medium text-ink">
                                {section.heading}
                            </h2>
                            <div className="text-sm text-ink-secondary leading-relaxed space-y-2.5">
                                {section.body}
                            </div>
                        </section>
                    ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-ink-muted">
                    <Link href="/delivery" className="hover:text-ink transition-colors">
                        Delivery &amp; pickup
                    </Link>
                    <Link href="/refund-policy" className="hover:text-ink transition-colors">
                        Refunds &amp; cancellations
                    </Link>
                    <Link href="/privacy" className="hover:text-ink transition-colors">
                        Privacy policy
                    </Link>
                    <Link href="/terms" className="hover:text-ink transition-colors">
                        Terms of service
                    </Link>
                    <Link href="/data-deletion" className="hover:text-ink transition-colors">
                        Data deletion
                    </Link>
                </div>
            </div>
        </div>
    );
}
