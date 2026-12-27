import React from 'react';
import { MessageCircle } from 'lucide-react';
import BaseCard from './BaseCard';

interface Props {
    name: string;
    description?: string;
    image_url?: string;
    onRequestQuote: () => void;
}

export default function GalleryListItem({ name, description, image_url, onRequestQuote }: Props) {
    const footerContent = (
        <div className="flex justify-end w-full">
            <button
                type="button"
                onClick={onRequestQuote}
                aria-label={`Request quote for ${name}`}
                className="min-h-[36px] px-3.5 py-1.5 rounded-[10px] bg-ink text-canvas text-xs font-medium hover:bg-rose transition-colors inline-flex items-center gap-1.5 after:absolute after:inset-0 after:content-['']"
            >
                <MessageCircle className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                Quote
            </button>
        </div>
    );

    return (
        <BaseCard
            name={name}
            description={description}
            image_url={image_url}
            footerContent={footerContent}
            displayMode="list"
            onClick={onRequestQuote}
        />
    );
}
