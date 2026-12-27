import { Skeleton } from '@/components/ui/skeleton';

export function ProductSkeleton() {
    return (
        <div className="flex flex-col md:flex-row gap-6 md:gap-10">
            <div className="w-full md:w-1/2">
                <div className="p-1.5 rounded-2xl bg-surface border border-hairline shadow-[var(--shadow-card)]">
                    <Skeleton className="aspect-square w-full rounded-[11px]" />
                </div>
            </div>

            <div className="w-full md:w-1/2 space-y-6">
                <div className="space-y-3">
                    <Skeleton className="h-9 w-3/4 bg-subtle" />
                    <Skeleton className="h-6 w-28 rounded-md bg-subtle" />
                </div>

                <div className="space-y-2">
                    <Skeleton className="h-4 w-full bg-subtle" />
                    <Skeleton className="h-4 w-full bg-subtle" />
                    <Skeleton className="h-4 w-2/3 bg-subtle" />
                </div>

                <div className="pt-4 border-t border-hairline space-y-3">
                    <Skeleton className="h-5 w-1/3 bg-subtle" />
                    <Skeleton className="h-11 w-full rounded-[10px] bg-subtle" />
                    <Skeleton className="h-11 w-full rounded-[10px] bg-subtle" />
                </div>

                <Skeleton className="h-12 w-full rounded-[10px] bg-subtle" />
            </div>
        </div>
    );
}
