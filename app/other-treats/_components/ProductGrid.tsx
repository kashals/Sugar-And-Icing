import ProductCard from '@/app/components/ProductCard';
import ProductCardSkeleton from '@/app/components/ProductCardSkeleton';
import ProductListItem from '@/app/components/ProductListItem';
import ProductListItemSkeleton from '@/app/components/ProductListItemSkeleton';
import SharedPagination from '@/app/components/ui/SharedPagination';
import { Product } from '@/hooks/useProductFilters';

interface ProductGridProps {
    paginatedProducts: Product[];
    loading: boolean;
    searchQuery: string;
    onClearSearch?: () => void;
    currentPage: number;
    setCurrentPage: (page: number | ((prev: number) => number)) => void;
    totalPages: number;
    onClickProduct: (product: Product) => void;
    isMobile?: boolean;
}

export default function ProductGrid({
    paginatedProducts,
    loading,
    searchQuery,
    onClearSearch,
    currentPage,
    setCurrentPage,
    totalPages,
    onClickProduct,
    isMobile = false,
}: ProductGridProps) {
    return (
        <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-12">
            {loading ? (
                isMobile ? (
                    <div className="flex flex-col gap-3">
                        {Array.from({ length: 4 }).map((_, i) => (
                            <ProductListItemSkeleton key={i} />
                        ))}
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {Array.from({ length: 6 }).map((_, i) => (
                            <ProductCardSkeleton key={i} />
                        ))}
                    </div>
                )
            ) : paginatedProducts.length === 0 ? (
                <div className="text-center py-16 px-6 bg-surface border border-hairline rounded-2xl space-y-2.5">
                    <p className="text-sm font-medium text-ink">
                        {searchQuery.trim()
                            ? `No results for "${searchQuery.trim()}".`
                            : 'No treats are currently listed in this category.'}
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
                            {paginatedProducts.map((product) => (
                                <ProductListItem
                                    key={product.id}
                                    productId={product.id}
                                    name={product.name}
                                    price={product.base_price}
                                    description={product.description || undefined}
                                    category={product.category_name || undefined}
                                    image_url={product.image_url || undefined}
                                    tags={product.tags || undefined}
                                    onClick={() => onClickProduct(product)}
                                />
                            ))}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {paginatedProducts.map((product) => (
                                <ProductCard
                                    key={product.id}
                                    productId={product.id}
                                    name={product.name}
                                    price={product.base_price}
                                    description={product.description || undefined}
                                    category={product.category_name || undefined}
                                    image_url={product.image_url || undefined}
                                    tags={product.tags || undefined}
                                    onClick={() => onClickProduct(product)}
                                />
                            ))}
                        </div>
                    )}

                    <SharedPagination
                        currentPage={currentPage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                    />
                </>
            )}
        </section>
    );
}
