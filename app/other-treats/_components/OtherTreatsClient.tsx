'use client';

import { Suspense, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { generateProductSlug } from '@/lib/slugify';
import { useProductFilters, type Product } from '@/hooks/useProductFilters';
import MobileTopBar from '@/app/components/MobileTopBar';
import MenuHeader from './MenuHeader';
import MenuFilterBar from './MenuFilterBar';
import ProductGrid from './ProductGrid';

const ProductDetailModal = dynamic(
    () => import('@/app/components/ProductDetailModal'),
    { ssr: false }
);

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
        <div className="min-h-screen bg-canvas relative pb-32 lg:pb-12">
            <MobileTopBar title="Other treats" />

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
                onClearSearch={() => setSearchQuery('')}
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
