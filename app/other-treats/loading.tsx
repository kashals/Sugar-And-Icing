import { Skeleton } from '@/components/ui/skeleton';
import ProductCardSkeleton from '@/app/components/ProductCardSkeleton';
import ProductListItemSkeleton from '@/app/components/ProductListItemSkeleton';

export default function Loading() {
    return (
        <main className="min-h-screen bg-canvas relative pb-32 lg:pb-12">
            <div className="lg:hidden sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 h-14 flex items-center justify-between">
                <Skeleton className="h-5 w-28" />
                <Skeleton className="w-9 h-9 rounded-[10px]" />
            </div>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 lg:pt-12 pb-6 space-y-3">
                <Skeleton className="h-10 sm:h-12 w-48 sm:w-64" />
                <Skeleton className="h-4 w-full max-w-md" />
            </section>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-hairline">
                    <div className="flex gap-2 overflow-hidden">
                        <Skeleton className="h-10 w-16 rounded-[10px]" />
                        <Skeleton className="h-10 w-24 rounded-[10px]" />
                        <Skeleton className="h-10 w-28 rounded-[10px]" />
                    </div>
                    <div className="hidden lg:flex gap-3">
                        <Skeleton className="h-10 w-64 rounded-[10px]" />
                        <Skeleton className="h-10 w-32 rounded-[10px]" />
                    </div>
                    <div className="flex lg:hidden gap-2">
                        <Skeleton className="h-10 flex-1 rounded-[10px]" />
                        <Skeleton className="h-10 w-10 rounded-[10px] shrink-0" />
                    </div>
                </div>
            </section>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-4">
                <div className="hidden md:grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <ProductCardSkeleton key={i} />
                    ))}
                </div>
                <div className="md:hidden flex flex-col gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <ProductListItemSkeleton key={i} />
                    ))}
                </div>
            </section>
        </main>
    );
}
