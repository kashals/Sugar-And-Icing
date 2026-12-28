import Link from 'next/link';
import type { ReactNode } from 'react';
import { ChevronRight } from 'lucide-react';

export interface AdminBreadcrumb {
    label: string;
    href?: string;
}

interface AdminPageHeaderProps {
    title: string;
    subtitle?: string;
    breadcrumbs?: AdminBreadcrumb[];
    actions?: ReactNode;
    mobileActions?: ReactNode;
    className?: string;
}

export function AdminPageHeader({
    title,
    subtitle,
    breadcrumbs,
    actions,
    mobileActions,
    className = '',
}: AdminPageHeaderProps) {
    return (
        <div
            className={`flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-hairline ${className}`}
        >
            <div className="min-w-0 flex-1">
                {breadcrumbs && breadcrumbs.length > 0 && (
                    <nav
                        aria-label="Breadcrumb"
                        className="flex flex-wrap items-center gap-1.5 mb-1.5 text-xs font-medium text-ink-muted"
                    >
                        {breadcrumbs.map((crumb, idx) => {
                            const isLast = idx === breadcrumbs.length - 1;
                            return (
                                <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5 min-w-0">
                                    {idx > 0 && (
                                        <ChevronRight className="w-3.5 h-3.5 text-border-strong shrink-0" aria-hidden="true" />
                                    )}
                                    {crumb.href && !isLast ? (
                                        <Link
                                            href={crumb.href}
                                            className="hover:text-ink transition-colors truncate"
                                        >
                                            {crumb.label}
                                        </Link>
                                    ) : (
                                        <span className={isLast ? 'text-rose truncate' : 'truncate'}>
                                            {crumb.label}
                                        </span>
                                    )}
                                </span>
                            );
                        })}
                    </nav>
                )}

                <div className="flex items-center justify-between gap-3">
                    <h1 className="text-2xl sm:text-3xl font-serif font-medium text-ink tracking-[-0.02em] leading-tight truncate">
                        {title}
                    </h1>
                    {mobileActions && (
                        <div className="flex sm:hidden items-center gap-2 shrink-0">
                            {mobileActions}
                        </div>
                    )}
                </div>

                {subtitle && (
                    <p className="text-sm text-ink-secondary mt-1 max-w-2xl">
                        {subtitle}
                    </p>
                )}
            </div>

            {actions && (
                <div
                    className={`${
                        mobileActions ? 'hidden sm:flex' : 'flex'
                    } flex-wrap items-center gap-2.5 shrink-0`}
                >
                    {actions}
                </div>
            )}
        </div>
    );
}
