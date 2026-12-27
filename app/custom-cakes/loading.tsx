import { Skeleton } from '@/components/ui/skeleton';
import ProductCardSkeleton from '@/app/components/ProductCardSkeleton';
import GalleryListItemSkeleton from '@/app/components/GalleryListItemSkeleton';

export default function Loading() {
    return (
        <main className="min-h-screen bg-canvas relative pb-32 lg:pb-12">
            <div className="lg:hidden sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 h-14 flex items-center justify-between">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="w-9 h-9 rounded-[10px]" />
            </div>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 lg:pt-12 pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-3">
                    <Skeleton className="h-10 sm:h-12 w-60 sm:w-72" />
                    <Skeleton className="h-4 w-full max-w-md" />
                </div>
                <Skeleton className="h-10 w-44 rounded-[10px] shrink-0" />
            </section>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-hairline">
                    <div className="flex gap-2 overflow-hidden">
                        <Skeleton className="h-10 w-16 rounded-[10px]" />
                        <Skeleton className="h-10 w-24 rounded-[10px]" />
                        <Skeleton className="h-10 w-24 rounded-[10px]" />
                        <Skeleton className="h-10 w-24 rounded-[10px]" />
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
                <div className="hidden md:grid md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {Array.from({ length: 6 }).map((_, i) => (
                        <ProductCardSkeleton key={i} />
                    ))}
                </div>
                <div className="flex flex-col gap-3 md:hidden">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <GalleryListItemSkeleton key={i} />
                    ))}
                </div>
            </section>
        </main>
    );
}
