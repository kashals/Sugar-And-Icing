import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
    return (
        <div className="bg-canvas min-h-screen">
            <div className="lg:hidden sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 h-14 flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Skeleton className="w-6 h-6 rounded-md" />
                    <Skeleton className="h-5 w-32" />
                </div>
                <Skeleton className="w-9 h-9 rounded-[10px]" />
            </div>

            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-12 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
                    <div className="order-1 lg:order-2 lg:col-span-6">
                        <div className="p-2 sm:p-2.5 rounded-[22px] bg-blush border border-blush-border shadow-[var(--shadow-card)]">
                            <Skeleton className="aspect-[16/10] sm:aspect-[16/9] lg:aspect-[5/4] w-full rounded-[15px] bg-surface/70" />
                        </div>
                    </div>

                    <div className="order-2 lg:order-1 lg:col-span-6 space-y-4 lg:space-y-6">
                        <div className="space-y-2.5">
                            <Skeleton className="h-9 sm:h-12 lg:h-14 w-4/5" />
                            <Skeleton className="h-9 sm:h-12 lg:h-14 w-3/5" />
                        </div>
                        <div className="space-y-2 max-w-lg">
                            <Skeleton className="h-4 w-full" />
                            <Skeleton className="h-4 w-4/5" />
                        </div>
                        <div className="grid grid-cols-2 sm:flex gap-2.5 sm:gap-3 pt-1">
                            <Skeleton className="h-12 w-full sm:w-36 rounded-[10px]" />
                            <Skeleton className="h-12 w-full sm:w-36 rounded-[10px]" />
                        </div>
                        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <Skeleton className="h-3.5 w-64" />
                            <div className="flex gap-2">
                                <Skeleton className="w-8 h-8 rounded-lg" />
                                <Skeleton className="w-8 h-8 rounded-lg" />
                                <Skeleton className="w-8 h-8 rounded-lg" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="border-t border-hairline py-12 lg:py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="flex items-end justify-between gap-4 mb-6 lg:mb-10">
                        <div className="space-y-2">
                            <Skeleton className="h-8 sm:h-10 w-52 sm:w-64" />
                            <Skeleton className="h-4 w-80 hidden sm:block" />
                        </div>
                        <Skeleton className="h-9 w-24 rounded-[10px] shrink-0" />
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                        {[1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className="flex flex-col bg-surface border border-hairline rounded-2xl overflow-hidden shadow-[var(--shadow-card)]"
                            >
                                <Skeleton className="aspect-[4/3] w-full rounded-none" />
                                <div className="p-3 sm:p-4 space-y-2">
                                    <Skeleton className="h-3 w-16" />
                                    <Skeleton className="h-5 w-4/5" />
                                    <div className="pt-2.5 mt-2 border-t border-hairline flex items-center justify-between">
                                        <Skeleton className="h-4 w-16" />
                                        <Skeleton className="h-3 w-12" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>
        </div>
    );
}
