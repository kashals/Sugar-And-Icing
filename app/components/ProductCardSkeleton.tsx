import { Skeleton } from '@/components/ui/skeleton';

export default function ProductCardSkeleton() {
    return (
        <article className="rounded-2xl overflow-hidden bg-surface border border-hairline shadow-[var(--shadow-card)] flex flex-col">
            <Skeleton className="aspect-[4/3] w-full rounded-none bg-subtle" />

            <div className="p-5 flex-grow space-y-3">
                <Skeleton className="h-3 w-20 bg-subtle" />
                <Skeleton className="h-6 w-3/4 bg-subtle" />
                <div className="space-y-2">
                    <Skeleton className="h-3.5 w-full bg-subtle" />
                    <Skeleton className="h-3.5 w-4/5 bg-subtle" />
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-hairline">
                    <Skeleton className="h-5 w-20 bg-subtle" />
                    <Skeleton className="h-10 w-28 rounded-[10px] bg-subtle" />
                </div>
            </div>
        </article>
    );
}
