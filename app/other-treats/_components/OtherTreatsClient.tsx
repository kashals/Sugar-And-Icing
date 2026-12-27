'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { Loader2 } from 'lucide-react';
import { generateProductSlug } from '@/lib/slugify';
import { useProductFilters, type Product } from '@/hooks/useProductFilters';
import ProductDetailModal from '@/app/components/ProductDetailModal';
import MenuHeader from './MenuHeader';
import MenuFilterBar from './MenuFilterBar';
import ProductGrid from './ProductGrid';

interface OtherTreatsClientProps {
    initialProducts: Product[];
    initialCategories: string[];
    initialCategoryMap: Record<string, string[]>;
}

function OtherTreatsInner({
    initialProducts,
    initialCategories,
    initialCategoryMap,
}: OtherTreatsClientProps) {
    const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
    const router = useRouter();
    const searchParams = useSearchParams();
    const urlProductId = searchParams.get('product_id');

    const {
        paginatedProducts,
        sortedProducts,
        activeCategory,
        setActiveCategory,
        searchQuery,
        setSearchQuery,
        sortBy,
        setSortBy,
        currentPage,
        setCurrentPage,
        loading,
        isFilterModalOpen,
        setIsFilterModalOpen,
        totalPages,
        isMobile,
    } = useProductFilters({
        initialCategory: 'All',
        itemsPerPage: 12,
        categoryMap: initialCategoryMap,
        initialProducts,
    });

    const activeModalProductId = selectedProductId ?? (!isMobile ? urlProductId : null);

    useEffect(() => {
        if (!urlProductId || isMobile) return;
        return () => {};
    }, [urlProductId, isMobile]);

    const handleProductClick = (product: Product) => {
        if (isMobile) {
            const slug = generateProductSlug({ id: product.id, name: product.name });
            router.push(`/products/${slug}`);
        } else {
            setSelectedProductId(product.id);
            window.history.replaceState(null, '', `?product_id=${encodeURIComponent(product.id)}`);
        }
    };

    const handleCloseModal = () => {
        setSelectedProductId(null);
        window.history.replaceState(null, '', window.location.pathname);
    };

    return (
        <div className="min-h-screen bg-sai-white relative pb-24 lg:pb-8">
            <header className="lg:hidden sticky top-0 z-40 bg-sai-white/95 backdrop-blur-md border-b border-neutral-200 px-4 py-4">
                <div className="flex items-center justify-between">
                    <h1 className="text-lg font-semibold text-sai-charcoal">Other Treats</h1>
                    <Link href="/" aria-label="Sugar And Icing home">
                        <Image
                            src="/images/logo/icon-pink.svg"
                            alt="Sugar And Icing"
                            width={40}
                            height={40}
                            className="object-contain"
                        />
                    </Link>
                </div>
            </header>

            <MenuHeader />

            <MenuFilterBar
                categories={initialCategories}
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                sortBy={sortBy}
                setSortBy={setSortBy}
                paginatedCount={paginatedProducts.length}
                totalCount={sortedProducts.length}
                isFilterModalOpen={isFilterModalOpen}
                setIsFilterModalOpen={setIsFilterModalOpen}
            />

            <ProductGrid
                paginatedProducts={paginatedProducts}
                loading={loading}
                searchQuery={searchQuery}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                totalPages={totalPages}
                onClickProduct={handleProductClick}
                isMobile={isMobile}
            />

            <ProductDetailModal
                productId={activeModalProductId ?? ''}
                isOpen={Boolean(activeModalProductId)}
                onClose={handleCloseModal}
            />
        </div>
    );
}

export default function OtherTreatsClient(props: OtherTreatsClientProps) {
    return (
        <Suspense
            fallback={
                <div className="min-h-screen flex items-center justify-center bg-sai-white">
                    <Loader2 className="w-8 h-8 animate-spin text-sai-pink-dark" aria-label="Loading menu" />
                </div>
            }
        >
            <OtherTreatsInner {...props} />
        </Suspense>
    );
}
