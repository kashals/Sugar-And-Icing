import { Skeleton } from '@/components/ui/skeleton';

export default function CartSkeleton() {
    return (
        <div className="min-h-screen bg-canvas py-8 lg:py-12 px-5 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto">
                <Skeleton className="h-10 w-44 bg-subtle mb-8" />
                <div className="lg:grid lg:grid-cols-12 lg:gap-8">
                    <div className="lg:col-span-8 bg-surface rounded-2xl border border-hairline divide-y divide-hairline">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="p-6 flex gap-5">
                                <Skeleton className="w-24 h-24 rounded-xl bg-subtle shrink-0" />
                                <div className="flex-1 space-y-3">
                                    <Skeleton className="h-5 w-1/2 bg-subtle" />
                                    <Skeleton className="h-4 w-3/4 bg-subtle" />
                                    <Skeleton className="h-9 w-28 rounded-[10px] bg-subtle" />
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className="lg:col-span-4 mt-8 lg:mt-0 bg-surface rounded-2xl border border-hairline p-6 space-y-4 h-fit">
                        <Skeleton className="h-6 w-1/2 bg-subtle" />
                        <Skeleton className="h-4 w-full bg-subtle" />
                        <Skeleton className="h-4 w-full bg-subtle" />
                        <Skeleton className="h-12 w-full rounded-[10px] bg-subtle" />
                    </div>
                </div>
            </div>
        </div>
    );
}
