import { Skeleton } from '@/components/ui/skeleton';

export default function AdminLoading() {
    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 pb-5 border-b border-hairline">
                <div className="space-y-2">
                    <Skeleton className="h-10 w-40" />
                    <Skeleton className="h-4 w-72 max-w-full" />
                </div>
                <div className="flex items-center gap-2.5">
                    <Skeleton className="h-10 w-28 rounded-[10px]" />
                    <Skeleton className="h-10 w-32 rounded-[10px]" />
                </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[1, 2, 3, 4].map((i) => (
                    <div
                        key={i}
                        className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 space-y-2.5"
                    >
                        <Skeleton className="h-3.5 w-24" />
                        <Skeleton className="h-8 w-28" />
                        <Skeleton className="h-4 w-32" />
                    </div>
                ))}
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <div className="lg:col-span-2 rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 space-y-4">
                    <div className="flex items-center justify-between">
                        <Skeleton className="h-6 w-40" />
                        <Skeleton className="h-4 w-24" />
                    </div>
                    <Skeleton className="h-[260px] w-full rounded-xl" />
                </div>
                <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 space-y-4">
                    <Skeleton className="h-6 w-32" />
                    <Skeleton className="h-[180px] w-[180px] rounded-full mx-auto" />
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <Skeleton className="h-12 w-full rounded-xl" />
                        <Skeleton className="h-12 w-full rounded-xl" />
                    </div>
                </div>
            </div>

            <div className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden">
                <div className="flex items-center justify-between p-5 border-b border-hairline">
                    <Skeleton className="h-6 w-44" />
                    <Skeleton className="h-9 w-36 rounded-[10px]" />
                </div>
                <div className="divide-y divide-hairline">
                    <div className="bg-admin-bg px-5 py-3 grid grid-cols-5 gap-4">
                        <Skeleton className="h-3.5 w-20" />
                        <Skeleton className="h-3.5 w-20" />
                        <Skeleton className="h-3.5 w-16 ml-auto" />
                        <Skeleton className="h-3.5 w-16 ml-auto" />
                        <Skeleton className="h-3.5 w-16 ml-auto" />
                    </div>
                    {[1, 2, 3, 4, 5].map((i) => (
                        <div key={i} className="px-5 py-3.5 grid grid-cols-5 gap-4 items-center">
                            <div className="flex items-center gap-3">
                                <Skeleton className="w-9 h-9 rounded-lg shrink-0" />
                                <Skeleton className="h-4 w-28" />
                            </div>
                            <Skeleton className="h-4 w-20" />
                            <Skeleton className="h-4 w-16 ml-auto" />
                            <Skeleton className="h-4 w-10 ml-auto" />
                            <Skeleton className="h-4 w-20 ml-auto" />
                        </div>
                    ))}
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                {[1, 2, 3].map((i) => (
                    <div
                        key={i}
                        className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] p-5 space-y-2"
                    >
                        <Skeleton className="h-3.5 w-36" />
                        <Skeleton className="h-8 w-20" />
                        <Skeleton className="h-3.5 w-28" />
                    </div>
                ))}
            </div>
        </div>
    );
}
