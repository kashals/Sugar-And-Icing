import React from 'react';
import Image from 'next/image';
import AllergenBadge from './AllergenBadge';

export interface BaseCardProps {
    name: string;
    description?: string;
    category?: string;
    image_url?: string;
    tags?: string[];
    onClick?: () => void;
    footerContent?: React.ReactNode;
    displayMode?: 'grid' | 'list';
    className?: string;
}

export default function BaseCard({
    name,
    description,
    category,
    image_url,
    tags,
    onClick,
    footerContent,
    displayMode = 'grid',
    className = '',
}: BaseCardProps) {
    const cleanImageUrl = image_url?.trim() || null;

    const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
        if (!onClick) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onClick();
        }
    };

    const interactiveProps =
        onClick && !footerContent
            ? {
                  onClick,
                  onKeyDown: handleKeyDown,
                  role: 'button' as const,
                  tabIndex: 0,
              }
            : {};

    if (displayMode === 'list') {
        return (
            <article
                {...interactiveProps}
                className={`group relative flex gap-3.5 bg-surface border border-hairline rounded-2xl p-3 overflow-hidden shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 ${
                    onClick ? 'hover:border-border-strong hover:shadow-[var(--shadow-card-hover)] cursor-pointer focus-visible:outline-2 focus-visible:outline-rose focus-within:outline-2 focus-within:outline-rose' : ''
                } min-h-[124px] ${className}`}
            >
                <div className="w-24 h-24 self-center flex-shrink-0 bg-subtle rounded-[10px] overflow-hidden flex items-center justify-center relative">
                    {cleanImageUrl ? (
                        <Image
                            src={cleanImageUrl}
                            alt={name}
                            fill
                            sizes="96px"
                            className="object-cover"
                        />
                    ) : (
                        <span className="text-[11px] text-ink-muted">No image</span>
                    )}
                </div>

                <div className="flex-1 py-0.5 flex flex-col justify-between min-w-0">
                    <div>
                        {category && (
                            <p className="text-[12px] font-medium text-ink-muted mb-0.5 truncate">
                                {category}
                            </p>
                        )}

                        <h3 className="text-[18px] leading-snug font-medium text-ink font-serif truncate">
                            {name}
                        </h3>

                        {description && (
                            <p className="text-xs text-ink-secondary line-clamp-1 mt-0.5 break-words [overflow-wrap:anywhere]">
                                {description}
                            </p>
                        )}

                        {tags && tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mt-2">
                                {tags.slice(0, 1).map((tag) => (
                                    <AllergenBadge key={tag} tag={tag} />
                                ))}
                                {tags.length > 1 && (
                                    <span className="text-[11px] text-ink-muted tabular-nums">+{tags.length - 1}</span>
                                )}
                            </div>
                        )}
                    </div>

                    {footerContent && <div className="mt-2.5 w-full">{footerContent}</div>}
                </div>
            </article>
        );
    }

    return (
        <article
            {...interactiveProps}
            className={`group relative rounded-2xl overflow-hidden bg-surface border border-hairline shadow-[var(--shadow-card)] flex flex-col transition-[border-color,box-shadow] duration-200 h-full ${
                onClick
                    ? 'hover:border-border-strong hover:shadow-[var(--shadow-card-hover)] cursor-pointer focus-visible:outline-2 focus-visible:outline-rose focus-within:outline-2 focus-within:outline-rose'
                    : ''
            } ${className}`}
        >
            <div className="aspect-[4/3] w-full flex items-center justify-center bg-subtle flex-shrink-0 relative overflow-hidden">
                {cleanImageUrl ? (
                    <Image
                        src={cleanImageUrl}
                        alt={name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    />
                ) : (
                    <span className="text-sm text-ink-muted">No image</span>
                )}
            </div>

            <div className="p-5 flex flex-col flex-grow">
                {category && (
                    <p className="text-xs font-medium text-ink-muted mb-1">
                        {category}
                    </p>
                )}

                <h3 className="text-[22px] leading-snug font-medium text-ink font-serif mb-1.5 break-words [overflow-wrap:anywhere]">
                    {name}
                </h3>

                <p className="text-sm leading-relaxed text-ink-secondary mb-4 line-clamp-2 min-h-[2.85em] break-words [overflow-wrap:anywhere]">
                    {description || 'Baked fresh to order in Brickfields.'}
                </p>

                {tags && tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                        {tags.slice(0, 3).map((tag) => (
                            <AllergenBadge key={tag} tag={tag} />
                        ))}
                    </div>
                )}

                <div className="flex-grow" />

                {footerContent && (
                    <div className="pt-3 border-t border-hairline w-full">
                        {footerContent}
                    </div>
                )}
            </div>
        </article>
    );
}
