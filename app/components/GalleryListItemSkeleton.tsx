import { Skeleton } from '@/components/ui/skeleton';

export default function GalleryListItemSkeleton() {
    return (
        <div className="flex gap-3.5 bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-3">
            <Skeleton className="w-24 h-24 rounded-[10px] bg-subtle shrink-0" />
            <div className="flex-1 flex flex-col justify-between py-0.5">
                <div className="space-y-2">
                    <Skeleton className="h-5 w-3/4 bg-subtle" />
                    <Skeleton className="h-3 w-full bg-subtle" />
                </div>
                <div className="flex justify-end mt-2">
                    <Skeleton className="h-9 w-20 rounded-[10px] bg-subtle" />
                </div>
            </div>
        </div>
    );
}
