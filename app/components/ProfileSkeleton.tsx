import { Skeleton } from '@/components/ui/skeleton';

export default function ProfileSkeleton() {
    return (
        <div className="min-h-screen bg-canvas pt-10 pb-28 lg:pt-20 lg:pb-12">
            <div className="max-w-7xl mx-auto px-6 pb-8">
                <Skeleton className="h-10 w-56 bg-subtle mb-3" />
                <Skeleton className="h-5 w-72 bg-subtle mb-5" />
                <div className="flex gap-3">
                    <Skeleton className="h-8 w-32 rounded-[10px] bg-subtle" />
                    <Skeleton className="h-8 w-36 rounded-[10px] bg-subtle" />
                </div>
            </div>

            <div className="max-w-7xl mx-auto px-6 border-b border-hairline pb-3 flex gap-8">
                <Skeleton className="h-5 w-24 bg-subtle" />
                <Skeleton className="h-5 w-24 bg-subtle" />
                <Skeleton className="h-5 w-20 bg-subtle" />
            </div>

            <div className="max-w-7xl mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-3 gap-6">
                {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="bg-surface rounded-2xl border border-hairline p-6 space-y-4">
                        <Skeleton className="h-4 w-28 bg-subtle" />
                        <Skeleton className="h-10 w-24 bg-subtle" />
                        <Skeleton className="h-16 w-full rounded-xl bg-subtle" />
                        <Skeleton className="h-11 w-full rounded-[10px] bg-subtle" />
                    </div>
                ))}
            </div>
        </div>
    );
}
