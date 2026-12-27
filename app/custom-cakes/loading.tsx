import ProductCardSkeleton from '@/app/components/ProductCardSkeleton';
import GalleryListItemSkeleton from '@/app/components/GalleryListItemSkeleton';

export default function Loading() {
    return (
        <main className="min-h-screen bg-canvas relative pb-32 lg:pb-12 animate-pulse">
            <div className="lg:hidden sticky top-0 z-30 bg-surface border-b border-hairline px-4 h-14 flex items-center justify-between">
                <div className="h-5 w-32 bg-subtle rounded-md" />
                <div className="w-9 h-9 bg-subtle rounded-[10px]" />
            </div>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 lg:pt-12 pb-6 space-y-3">
                <div className="h-10 w-64 sm:w-80 bg-subtle rounded-lg" />
                <div className="h-4 w-full max-w-md bg-subtle rounded" />
            </section>

            <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-6">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-hairline">
                    <div className="flex gap-2 overflow-hidden">
                        <div className="h-10 w-16 bg-subtle rounded-[10px]" />
                        <div className="h-10 w-24 bg-subtle rounded-[10px]" />
                        <div className="h-10 w-24 bg-subtle rounded-[10px]" />
                        <div className="h-10 w-24 bg-subtle rounded-[10px]" />
                    </div>
                    <div className="flex gap-3">
                        <div className="h-10 w-64 bg-subtle rounded-[10px]" />
                        <div className="h-10 w-32 bg-subtle rounded-[10px]" />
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
