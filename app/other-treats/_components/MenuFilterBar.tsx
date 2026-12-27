import CategoryTabs from '@/app/components/CategoryTabs';
import { SlidersHorizontal } from 'lucide-react';
import FilterModal from '@/app/components/FilterModal';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';

interface MenuFilterBarProps {
    categories: string[];
    activeCategory: string;
    setActiveCategory: (cat: string) => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    sortBy: 'newest' | 'price-low' | 'price-high' | 'name';
    setSortBy: (sort: 'newest' | 'price-low' | 'price-high' | 'name') => void;
    paginatedCount: number;
    totalCount: number;
    isFilterModalOpen: boolean;
    setIsFilterModalOpen: (open: boolean) => void;
}

export default function MenuFilterBar({
    categories,
    activeCategory,
    setActiveCategory,
    searchQuery,
    setSearchQuery,
    sortBy,
    setSortBy,
    paginatedCount,
    totalCount,
    isFilterModalOpen,
    setIsFilterModalOpen,
}: MenuFilterBarProps) {
    return (
        <>
            <section className="hidden md:block max-w-7xl mx-auto px-6 lg:px-8 pb-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-hairline">
                    <CategoryTabs
                        categories={categories}
                        activeCategory={activeCategory}
                        onCategoryChange={setActiveCategory}
                    />

                    <div className="flex items-center gap-3 shrink-0">
                        <SharedSearchBar
                            searchQuery={searchQuery}
                            setSearchQuery={setSearchQuery}
                            placeholder="Search treats…"
                            className="w-64"
                        />
                        <SharedFilterDropdown
                            options={[
                                { label: 'Newest first', value: 'newest' },
                                { label: 'Price: low to high', value: 'price-low' },
                                { label: 'Price: high to low', value: 'price-high' },
                                { label: 'Name: A to Z', value: 'name' },
                            ]}
                            activeValue={sortBy}
                            onFilterChange={(val) => setSortBy(val as 'newest' | 'price-low' | 'price-high' | 'name')}
                            triggerLabel={
                                sortBy === 'newest'
                                    ? 'Newest first'
                                    : sortBy === 'price-low'
                                      ? 'Price: low to high'
                                      : sortBy === 'price-high'
                                        ? 'Price: high to low'
                                        : 'Name: A to Z'
                            }
                            triggerIcon={null}
                        />
                    </div>
                </div>

                <p className="text-xs font-medium text-ink-muted mt-4 tabular-nums">
                    Showing {paginatedCount} of {totalCount} items
                </p>
            </section>

            <section className="md:hidden px-5 pt-2 pb-4 space-y-3">
                <div className="flex gap-2">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        placeholder="Search treats…"
                    />
                    <button
                        type="button"
                        onClick={() => setIsFilterModalOpen(true)}
                        aria-label="Open sort options"
                        className="relative w-10 h-10 shrink-0 rounded-[10px] bg-surface border border-border-strong text-ink shadow-[0_1px_2px_rgba(35,26,27,0.04)] flex items-center justify-center hover:border-ink/30 transition-colors"
                    >
                        <SlidersHorizontal className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        {sortBy !== 'newest' && (
                            <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-rose rounded-full ring-2 ring-canvas" />
                        )}
                    </button>
                </div>

                <CategoryTabs
                    categories={categories}
                    activeCategory={activeCategory}
                    onCategoryChange={setActiveCategory}
                />
            </section>

            <FilterModal
                isOpen={isFilterModalOpen}
                onClose={() => setIsFilterModalOpen(false)}
                sortBy={sortBy}
                onSortChange={setSortBy}
            />
        </>
    );
}
