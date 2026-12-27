import { useState, useEffect, useCallback, useMemo } from 'react';
import { createClient } from '@/lib/supabase/client';

export interface Product {
    id: string;
    name: string;
    base_price: number;
    price?: number;
    description?: string | null;
    category_name?: string | null;
    image_url?: string | null;
    is_available?: boolean | null;
    is_best_seller?: boolean | null;
    tags?: string[] | null;
    product_type?: string | null;
}

export type SortOption = 'newest' | 'price-low' | 'price-high' | 'name';

interface UseProductFiltersProps {
    initialCategory?: string;
    itemsPerPage?: number;
    categoryMap?: Record<string, string[]>;
    initialProducts?: Product[];
    onFetch?: () => Promise<Product[]>;
}

export function useProductFilters({
    initialCategory = 'All',
    itemsPerPage = 12,
    categoryMap,
    initialProducts,
    onFetch,
}: UseProductFiltersProps = {}) {
    const hasInitialProducts = initialProducts !== undefined;
    const [products, setProducts] = useState<Product[]>(initialProducts ?? []);
    const [activeCategoryState, setActiveCategoryState] = useState(initialCategory);
    const [loading, setLoading] = useState(!hasInitialProducts);
    const [searchQueryState, setSearchQueryState] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [sortByState, setSortByState] = useState<SortOption>('newest');
    const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 1023px)');
        const update = () => setIsMobile(mediaQuery.matches);
        update();
        mediaQuery.addEventListener('change', update);
        return () => mediaQuery.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (hasInitialProducts) return;

        let active = true;
        const loadProducts = async () => {
            try {
                if (onFetch) {
                    const data = await onFetch();
                    if (active) setProducts(data);
                } else {
                    const supabase = createClient();
                    const { data, error } = await supabase
                        .from('products')
                        .select('*');
                    if (error) throw error;
                    if (active) setProducts((data ?? []) as Product[]);
                }
            } catch (error) {
                console.error('Error fetching products:', error instanceof Error ? error.message : 'unknown');
            } finally {
                if (active) setLoading(false);
            }
        };

        void loadProducts();
        return () => {
            active = false;
        };
    }, [hasInitialProducts, onFetch]);

    const setActiveCategory = useCallback((category: string) => {
        setActiveCategoryState(category);
        setCurrentPage(1);
    }, []);

    const setSearchQuery = useCallback((query: string) => {
        setSearchQueryState(query);
        setCurrentPage(1);
    }, []);

    const setSortBy = useCallback((sort: SortOption) => {
        setSortByState(sort);
        setCurrentPage(1);
    }, []);

    const filteredProducts = useMemo(() => {
        const needle = searchQueryState.trim().toLowerCase();
        return products.filter((product) => {
            let matchesCategory = true;
            if (activeCategoryState !== 'All') {
                if (categoryMap) {
                    const productTypes = categoryMap[activeCategoryState];
                    matchesCategory = productTypes?.includes(product.product_type ?? '') ?? false;
                } else {
                    const categoryLower = activeCategoryState.toLowerCase();
                    matchesCategory =
                        product.category_name?.toLowerCase() === categoryLower ||
                        product.name.toLowerCase().includes(categoryLower) ||
                        (product.description?.toLowerCase().includes(categoryLower) ?? false);
                }
            }

            const matchesSearch =
                !needle ||
                product.name.toLowerCase().includes(needle) ||
                (product.description?.toLowerCase().includes(needle) ?? false);

            return matchesCategory && matchesSearch;
        });
    }, [products, activeCategoryState, categoryMap, searchQueryState]);

    const sortedProducts = useMemo(() => {
        return [...filteredProducts].sort((a, b) => {
            switch (sortByState) {
                case 'price-low':
                    return (a.base_price || 0) - (b.base_price || 0);
                case 'price-high':
                    return (b.base_price || 0) - (a.base_price || 0);
                case 'name':
                    return a.name.localeCompare(b.name);
                case 'newest':
                default:
                    return 0;
            }
        });
    }, [filteredProducts, sortByState]);

    const totalPages = Math.max(1, Math.ceil(sortedProducts.length / itemsPerPage));
    const safeCurrentPage = Math.min(currentPage, totalPages);
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;
    const paginatedProducts = sortedProducts.slice(startIndex, startIndex + itemsPerPage);

    return {
        products,
        filteredProducts,
        sortedProducts,
        paginatedProducts,
        activeCategory: activeCategoryState,
        loading,
        searchQuery: searchQueryState,
        currentPage: safeCurrentPage,
        sortBy: sortByState,
        isFilterModalOpen,
        isMobile,
        totalPages,

        setActiveCategory,
        setSearchQuery,
        setSortBy,
        setCurrentPage,
        setIsFilterModalOpen,

        totalCount: sortedProducts.length,
        showingCount: paginatedProducts.length,
    };
}
