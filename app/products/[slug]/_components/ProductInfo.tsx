import { Star } from 'lucide-react';
import AllergenBadge from '@/app/components/AllergenBadge';

interface ProductInfoProps {
    product: {
        name: string;
        average_rating: number;
        review_count: number;
        times_sold: number;
        tags?: string[] | null;
        description?: string | null;
    };
}

export default function ProductInfo({ product }: ProductInfoProps) {
    return (
        <div>
            <h1 className="text-3xl sm:text-4xl font-serif font-medium text-ink mb-3 break-words [overflow-wrap:anywhere]">
                {product.name}
            </h1>

            <div className="bg-surface rounded-2xl p-4 border border-hairline flex items-center justify-between">
                <div className="flex items-center gap-2 tabular-nums">
                    <Star className="w-4 h-4 fill-[#C88A1E] text-[#C88A1E]" aria-hidden="true" />
                    <span className="font-semibold text-base text-ink">{product.average_rating.toFixed(1)}</span>
                    <span className="text-ink-muted text-sm">({product.review_count})</span>
                </div>
                <div className="text-right tabular-nums">
                    <span className="text-xs text-ink-muted mr-2">Sold</span>
                    <span className="font-semibold text-base text-ink">{product.times_sold}</span>
                </div>
            </div>

            {product.tags && product.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5 mt-4">
                    {product.tags.slice(0, 3).map((tag: string) => (
                        <AllergenBadge key={tag} tag={tag} />
                    ))}
                    {product.tags.length > 3 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-subtle text-ink-secondary border border-hairline tabular-nums">
                            +{product.tags.length - 3} more
                        </span>
                    )}
                </div>
            )}

            {product.description && (
                <p className="text-ink-secondary text-sm sm:text-base leading-relaxed mt-4 break-words [overflow-wrap:anywhere]">
                    {product.description}
                </p>
            )}
        </div>
    );
}
