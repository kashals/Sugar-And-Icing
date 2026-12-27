import React from 'react';
import BaseCard from './BaseCard';

interface Props {
    productId: string;
    name: string;
    price: number;
    description?: string;
    category?: string;
    image_url?: string;
    tags?: string[];
    onClick?: () => void;
}

export default function ProductListItem({
    name,
    price,
    description,
    category,
    image_url,
    tags,
    onClick,
}: Props) {
    const footerContent = (
        <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-ink tabular-nums">
                RM {(price || 0).toFixed(2)}
            </div>

            <button
                type="button"
                onClick={onClick}
                className="min-h-[36px] px-3.5 py-1.5 rounded-[10px] bg-ink text-canvas text-xs font-medium hover:bg-rose transition-colors after:absolute after:inset-0 after:content-['']"
                aria-label={`View ${name} details`}
            >
                View
            </button>
        </div>
    );

    return (
        <BaseCard
            name={name}
            description={description}
            category={category}
            image_url={image_url}
            tags={tags}
            onClick={onClick}
            footerContent={footerContent}
            displayMode="list"
        />
    );
}
