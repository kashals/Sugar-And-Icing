import { Skeleton } from '@/components/ui/skeleton';

export default function CartSkeleton() {
    return (
        <div className="min-h-screen bg-canvas pb-32 lg:pb-16">
            <div className="lg:hidden sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 h-14 flex items-center justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="w-9 h-9 rounded-[10px]" />
            </div>

            <div className="py-6 lg:py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
                <div className="mb-8 flex items-baseline justify-between gap-4 border-b border-hairline pb-5">
                    <Skeleton className="h-10 w-40" />
                    <Skeleton className="h-4 w-16" />
                </div>

                <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                    <div className="lg:col-span-8 bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] divide-y divide-hairline overflow-hidden">
                        {[1, 2].map((i) => (
                            <div key={i} className="p-5 sm:p-6 flex gap-4 sm:gap-5">
                                <Skeleton className="w-24 h-24 rounded-xl shrink-0" />
                                <div className="flex-1 flex flex-col justify-between gap-3">
                                    <div className="space-y-2">
                                        <div className="flex items-start justify-between gap-3">
                                            <Skeleton className="h-5 w-1/2" />
                                            <Skeleton className="h-5 w-20" />
                                        </div>
                                        <Skeleton className="h-3.5 w-2/3" />
                                    </div>
                                    <div className="flex items-center justify-between pt-1">
                                        <Skeleton className="h-9 w-28 rounded-[10px]" />
                                        <Skeleton className="h-8 w-8 rounded-lg" />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="lg:col-span-4 mt-8 lg:mt-0 bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 space-y-4 h-fit">
                        <Skeleton className="h-6 w-36" />
                        <div className="space-y-3 pt-1">
                            <div className="flex justify-between">
                                <Skeleton className="h-4 w-20" />
                                <Skeleton className="h-4 w-20" />
                            </div>
                            <div className="flex justify-between">
                                <Skeleton className="h-4 w-16" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                        </div>
                        <div className="pt-4 border-t border-hairline flex justify-between items-center">
                            <Skeleton className="h-5 w-14" />
                            <Skeleton className="h-6 w-24" />
                        </div>
                        <Skeleton className="h-12 w-full rounded-[10px]" />
                    </div>
                </div>
            </div>
        </div>
    );
}
