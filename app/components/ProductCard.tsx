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

export default function ProductCard({
  name,
  price,
  description,
  category,
  image_url,
  tags,
  onClick,
}: Props) {
  const footerContent = (
    <div className="flex items-center justify-between gap-3">
      <div className="text-base font-semibold text-ink tabular-nums">
        RM {(price || 0).toFixed(2)}
      </div>

      <button
        type="button"
        onClick={onClick}
        className="min-h-[40px] px-4 py-2 rounded-[10px] bg-ink text-canvas text-sm font-medium hover:bg-rose transition-colors after:absolute after:inset-0 after:content-['']"
        aria-label={`View details for ${name}`}
      >
        View details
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
      displayMode="grid"
    />
  );
}
