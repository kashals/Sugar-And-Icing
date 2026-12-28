'use client';

import { useRef } from 'react';
import GalleryCard from '@/app/components/GalleryCard';
import GalleryListItem from '@/app/components/GalleryListItem';
import ProductCardSkeleton from '@/app/components/ProductCardSkeleton';
import GalleryListItemSkeleton from '@/app/components/GalleryListItemSkeleton';
import SharedPagination from '@/app/components/ui/SharedPagination';
import { Product } from '@/hooks/useProductFilters';

interface CakeGalleryProps {
    paginatedCakes: Product[];
    loading: boolean;
    searchQuery: string;
    onClearSearch?: () => void;
    currentPage: number;
    setCurrentPage: (page: number | ((prev: number) => number)) => void;
    totalPages: number;
    onViewDetails: (cake: Product) => void;
    isMobile?: boolean;
}

export default function CakeGallery({
    paginatedCakes,
    loading,
    searchQuery,
    onClearSearch,
    currentPage,
    setCurrentPage,
    totalPages,
    onViewDetails,
    isMobile = false,
}: CakeGalleryProps) {
    const galleryTopRef = useRef<HTMLElement>(null);

    const handlePageChange = (newPage: number | ((prev: number) => number)) => {
        const next = typeof newPage === 'function' ? newPage(currentPage) : newPage;
        if (next === currentPage) return;

        setCurrentPage(next);
        galleryTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    return (
        <section ref={galleryTopRef} className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-16 scroll-mt-24">
            {loading ? (
                isMobile ? (
                    <div className="flex flex-col gap-3">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <GalleryListItemSkeleton key={i} />
                        ))}
                    </div>
                ) : (
                    <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <ProductCardSkeleton key={i} />
                        ))}
                    </div>
                )
            ) : paginatedCakes.length === 0 ? (
                <div className="text-center py-16 px-6 bg-surface border border-hairline rounded-2xl space-y-2.5">
                    <p className="text-sm font-medium text-ink">
                        {searchQuery.trim()
                            ? `No results for "${searchQuery.trim()}".`
                            : 'No cake designs are currently listed in this category.'}
                    </p>
                    {searchQuery.trim() && onClearSearch && (
                        <button
                            type="button"
                            onClick={onClearSearch}
                            className="text-xs font-medium text-rose hover:underline"
                        >
                            Clear search
                        </button>
                    )}
                </div>
            ) : (
                <>
                    {isMobile ? (
                        <div className="flex flex-col gap-3">
                            {paginatedCakes.map((cake) => (
                                <GalleryListItem
                                    key={cake.id}
                                    name={cake.name}
                                    description={cake.description || undefined}
                                    image_url={cake.image_url || undefined}
                                    onRequestQuote={() => onViewDetails(cake)}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {paginatedCakes.map((cake) => (
                                <GalleryCard
                                    key={cake.id}
                                    name={cake.name}
                                    description={cake.description || undefined}
                                    image_url={cake.image_url || undefined}
                                    onRequestQuote={() => onViewDetails(cake)}
                                />
                            ))}
                        </div>
                    )}

                    <SharedPagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={handlePageChange}
                    />
                </>
            )}
        </section>
    );
}
