'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { useProductFilters, type Product } from '@/hooks/useProductFilters';
import CakeHeader from './CakeHeader';
import CakeFilterBar from './CakeFilterBar';
import CakeGallery from './CakeGallery';
import CakeBuilder, { type CakeOptionRow } from './CakeBuilder';
import OrderSteps from './OrderSteps';
import CakeDetailModal from './CakeDetailModal';

interface CustomCakesClientProps {
    initialCakes: Product[];
    initialOptions: CakeOptionRow[];
    initialWhatsapp: string;
}

const CATEGORIES = ['All', 'Birthday', 'Holiday', 'Wedding', 'Anniversary'];

export default function CustomCakesClient({
    initialCakes,
    initialOptions,
    initialWhatsapp,
}: CustomCakesClientProps) {
    const {
        paginatedProducts: paginatedCakes,
        sortedProducts: sortedCakes,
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
        initialProducts: initialCakes,
    });

    const [selectedCake, setSelectedCake] = useState<Product | null>(null);
    const router = useRouter();

    const handleViewDetails = async (cake: Product) => {
        if (isMobile) {
            const { generateProductSlug } = await import('@/lib/slugify');
            const slug = generateProductSlug({ id: cake.id, name: cake.name });
            router.push(`/custom-cakes/${slug}`);
        } else {
            setSelectedCake(cake);
        }
    };

    return (
        <div className="min-h-screen bg-sai-white relative pb-24 lg:pb-0">
            <header className="lg:hidden sticky top-0 z-40 bg-sai-white/95 backdrop-blur-md border-b border-neutral-200 px-4 py-4">
                <div className="flex items-center justify-between">
                    <h1 className="text-lg font-semibold text-sai-charcoal">Custom Cakes</h1>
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

            <CakeHeader />

            <CakeFilterBar
                categories={CATEGORIES}
                activeCategory={activeCategory}
                setActiveCategory={setActiveCategory}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                sortBy={sortBy}
                setSortBy={setSortBy}
                paginatedCount={paginatedCakes.length}
                totalCount={sortedCakes.length}
                isFilterModalOpen={isFilterModalOpen}
                setIsFilterModalOpen={setIsFilterModalOpen}
            />

            <CakeGallery
                paginatedCakes={paginatedCakes}
                loading={loading}
                searchQuery={searchQuery}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                totalPages={totalPages}
                onViewDetails={handleViewDetails}
                isMobile={isMobile}
            />

            <CakeBuilder initialOptions={initialOptions} initialWhatsapp={initialWhatsapp} />

            <OrderSteps />

            <CakeDetailModal
                isOpen={Boolean(selectedCake)}
                onClose={() => setSelectedCake(null)}
                cakeName={selectedCake?.name ?? ''}
                imageUrl={selectedCake?.image_url ?? undefined}
                description={selectedCake?.description ?? undefined}
            />
        </div>
    );
}
