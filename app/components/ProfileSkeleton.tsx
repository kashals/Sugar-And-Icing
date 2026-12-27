import { Skeleton } from '@/components/ui/skeleton';

export default function ProfileSkeleton() {
    return (
        <div className="min-h-screen bg-canvas pb-32 lg:pb-14">
            <div className="lg:hidden sticky top-0 z-30 bg-surface/95 border-b border-hairline px-4 h-14 flex items-center justify-between">
                <Skeleton className="h-5 w-24" />
                <Skeleton className="w-9 h-9 rounded-[10px]" />
            </div>

            <div className="pt-5 lg:pt-12">
                <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pb-6">
                    <Skeleton className="h-10 sm:h-12 w-44 mb-2.5" />
                    <Skeleton className="h-4 sm:h-5 w-full max-w-md mb-5" />
                    <div className="flex flex-wrap gap-3">
                        <Skeleton className="h-7 w-32 rounded-[10px]" />
                        <Skeleton className="h-7 w-36 rounded-[10px]" />
                    </div>
                </div>

                <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 border-b border-hairline pb-3.5 flex gap-6">
                    <Skeleton className="h-4 w-20" />
                    <Skeleton className="h-4 w-24" />
                    <Skeleton className="h-4 w-16" />
                </div>

                <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-8 space-y-6">
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 flex flex-col">
                            <div className="flex items-center justify-between mb-5">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3.5 w-14" />
                            </div>
                            <Skeleton className="h-10 w-16 mb-1.5" />
                            <Skeleton className="h-3.5 w-28 mb-5" />
                            <div className="mt-auto bg-canvas border border-hairline rounded-xl p-4 space-y-2">
                                <div className="flex justify-between items-center">
                                    <Skeleton className="h-3.5 w-20" />
                                    <Skeleton className="h-5 w-20 rounded-md" />
                                </div>
                                <div className="flex justify-between items-center">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-3.5 w-16" />
                                </div>
                            </div>
                        </div>

                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 flex flex-col">
                            <Skeleton className="h-4 w-28 mb-5" />
                            <div className="space-y-3 mb-6">
                                <div className="flex justify-between pb-3 border-b border-hairline">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-4 w-20" />
                                </div>
                                <div className="flex justify-between pb-3 border-b border-hairline">
                                    <Skeleton className="h-4 w-24" />
                                    <Skeleton className="h-4 w-16" />
                                </div>
                                <div className="flex justify-between">
                                    <Skeleton className="h-4 w-16" />
                                    <Skeleton className="h-4 w-28" />
                                </div>
                            </div>
                            <Skeleton className="mt-auto h-11 w-full rounded-[10px]" />
                        </div>

                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 flex flex-col">
                            <Skeleton className="h-4 w-28 mb-5" />
                            <div className="space-y-2 mb-6">
                                <Skeleton className="h-4 w-full" />
                                <Skeleton className="h-4 w-4/5" />
                            </div>
                            <div className="mt-auto space-y-2.5">
                                <Skeleton className="h-11 w-full rounded-[10px]" />
                                <Skeleton className="h-11 w-full rounded-[10px]" />
                            </div>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 flex flex-col">
                            <div className="flex items-center justify-between mb-4">
                                <Skeleton className="h-4 w-28" />
                                <Skeleton className="h-5 w-20 rounded-md" />
                            </div>
                            <Skeleton className="h-7 w-44 mb-2" />
                            <Skeleton className="h-4 w-32 mb-6" />
                            <Skeleton className="mt-auto h-11 w-full rounded-[10px]" />
                        </div>

                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 space-y-4">
                            <div className="flex items-center justify-between">
                                <Skeleton className="h-4 w-24" />
                                <Skeleton className="h-3.5 w-10" />
                            </div>
                            <div className="space-y-2">
                                <Skeleton className="h-3 w-16" />
                                <div className="flex gap-1.5">
                                    <Skeleton className="h-6 w-20 rounded-md" />
                                    <Skeleton className="h-6 w-16 rounded-md" />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Skeleton className="h-3 w-24" />
                                <Skeleton className="h-4 w-32" />
                            </div>
                            <div className="space-y-1.5">
                                <Skeleton className="h-3 w-28" />
                                <Skeleton className="h-4 w-24" />
                            </div>
                        </div>

                        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] p-6 space-y-4">
                            <Skeleton className="h-4 w-28" />
                            <div className="space-y-3">
                                {[1, 2, 3].map((i) => (
                                    <div key={i} className="flex items-center gap-3 p-1.5 -mx-1.5">
                                        <Skeleton className="w-12 h-12 rounded-[10px] shrink-0" />
                                        <div className="flex-1 space-y-1.5">
                                            <Skeleton className="h-4 w-3/4" />
                                            <Skeleton className="h-3 w-16" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
