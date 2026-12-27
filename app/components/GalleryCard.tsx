import React from 'react';
import BaseCard from './BaseCard';

interface Props {
    name: string;
    description?: string;
    image_url?: string;
    onRequestQuote: () => void;
}

export default function GalleryCard({ name, description, image_url, onRequestQuote }: Props) {
    const footerContent = (
        <button
            type="button"
            onClick={onRequestQuote}
            className="w-full min-h-[40px] px-4 py-2 rounded-[10px] bg-ink text-canvas text-sm font-medium hover:bg-rose transition-colors flex items-center justify-center after:absolute after:inset-0 after:content-['']"
            aria-label={`Request quote for ${name}`}
        >
            View and quote
        </button>
    );

    return (
        <BaseCard
            name={name}
            description={description}
            image_url={image_url}
            onClick={onRequestQuote}
            footerContent={footerContent}
            displayMode="grid"
        />
    );
}
