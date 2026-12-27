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

    const interactiveProps = onClick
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
                className={`flex gap-4 bg-white rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow border-l-4 ${
                    onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sai-pink-dark' : ''
                } h-[140px] ${className}`}
                style={{ borderLeftColor: 'var(--color-sai-pink)' }}
            >
                <div className="w-24 flex-shrink-0 bg-sai-white flex items-center justify-center relative">
                    {cleanImageUrl ? (
                        <Image
                            src={cleanImageUrl}
                            alt={name}
                            fill
                            sizes="96px"
                            className="object-cover"
                        />
                    ) : (
                        <span className="text-xs text-neutral-400">No image</span>
                    )}
                </div>

                <div className="flex-1 py-3 pr-3 flex flex-col justify-between min-w-0">
                    <div>
                        {category && (
                            <div className="text-xs font-bold uppercase tracking-wider mb-1 text-sai-pink-dark">
                                {category}
                            </div>
                        )}

                        <h3 className="text-base font-bold mb-1 text-sai-pink-dark font-serif truncate">
                            {name}
                        </h3>

                        <p className="text-xs text-neutral-600 line-clamp-1 mb-2">
                            {description || <span className="text-neutral-400 italic">No description added</span>}
                        </p>

                        {tags && tags.length > 0 && (
                            <div className="flex flex-wrap gap-1 mb-2">
                                {tags.slice(0, 1).map((tag) => (
                                    <AllergenBadge key={tag} tag={tag} />
                                ))}
                                {tags.length > 1 && (
                                    <span className="text-xs text-neutral-500">+{tags.length - 1}</span>
                                )}
                            </div>
                        )}
                    </div>

                    {footerContent && <div className="mt-auto w-full">{footerContent}</div>}
                </div>
            </article>
        );
    }

    return (
        <article
            {...interactiveProps}
            className={`rounded-lg overflow-hidden bg-white flex flex-col shadow-sm hover:shadow-md transition-shadow h-full ${
                onClick ? 'cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-sai-pink-dark' : ''
            } ${className}`}
            style={{ borderTop: '4px solid var(--color-sai-pink)' }}
        >
            <div className="h-48 flex items-center justify-center bg-sai-white flex-shrink-0 relative">
                {cleanImageUrl ? (
                    <Image
                        src={cleanImageUrl}
                        alt={name}
                        fill
                        sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                    />
                ) : (
                    <span className="text-sm text-neutral-400">No image</span>
                )}
            </div>

            <div className="p-6 flex flex-col flex-grow bg-sai-pink-light">
                {category && (
                    <div className="text-xs font-bold uppercase tracking-wider mb-2 text-sai-pink-dark">
                        {category}
                    </div>
                )}

                <h3 className="text-xl font-bold mb-2 break-words text-sai-pink-dark font-serif">
                    {name}
                </h3>

                <p
                    className="text-sm mb-4 line-clamp-2 min-h-[3em] max-h-[3em]"
                    style={{
                        color: description ? 'var(--color-sai-text-gray)' : 'var(--color-sai-gray)',
                    }}
                    title={description || 'No description added'}
                >
                    {description || <span className="text-neutral-500 italic">No description added</span>}
                </p>

                {tags && tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mb-3">
                        {tags.map((tag) => (
                            <AllergenBadge key={tag} tag={tag} />
                        ))}
                    </div>
                )}

                <div className="flex-grow" />

                {footerContent && <div className="mt-auto w-full">{footerContent}</div>}
            </div>
        </article>
    );
}
