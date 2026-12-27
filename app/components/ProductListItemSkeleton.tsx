import { Skeleton } from '@/components/ui/skeleton';

export default function ProductListItemSkeleton() {
    return (
        <article className="flex gap-3.5 bg-surface border border-hairline shadow-[var(--shadow-card)] rounded-2xl p-3">
            <Skeleton className="w-24 h-24 rounded-[10px] shrink-0 bg-subtle" />
            <div className="flex-1 py-0.5 space-y-2">
                <Skeleton className="h-3 w-20 bg-subtle" />
                <Skeleton className="h-5 w-3/4 bg-subtle" />
                <Skeleton className="h-3 w-full bg-subtle" />
                <div className="flex items-center justify-between pt-2">
                    <Skeleton className="h-4 w-20 bg-subtle" />
                    <Skeleton className="h-9 w-16 rounded-[10px] bg-subtle" />
                </div>
            </div>
        </article>
    );
}
