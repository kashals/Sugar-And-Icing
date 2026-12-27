import { Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
    return (
        <div className="min-h-screen bg-canvas grid grid-cols-1 lg:grid-cols-12 pb-20 lg:pb-0">
            <div className="lg:col-span-6 flex flex-col justify-between px-5 sm:px-10 lg:px-16 py-6 min-h-screen">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <Skeleton className="w-7 h-7 rounded-md" />
                        <Skeleton className="h-5 w-32" />
                    </div>
                    <Skeleton className="h-4 w-24" />
                </div>

                <div className="w-full max-w-[440px] mx-auto my-8 lg:my-auto py-4 space-y-4">
                    <Skeleton className="h-12 w-full rounded-[12px] mb-6" />
                    <div className="space-y-2 mb-6">
                        <Skeleton className="h-10 w-32" />
                        <Skeleton className="h-4 w-72" />
                    </div>
                    <div className="space-y-1.5">
                        <Skeleton className="h-4 w-12" />
                        <Skeleton className="h-11 w-full rounded-[10px]" />
                    </div>
                    <div className="space-y-1.5">
                        <div className="flex justify-between">
                            <Skeleton className="h-4 w-16" />
                            <Skeleton className="h-3.5 w-28" />
                        </div>
                        <Skeleton className="h-11 w-full rounded-[10px]" />
                    </div>
                    <div className="w-full rounded-[12px] border border-hairline bg-surface p-3 shadow-[var(--shadow-soft)] space-y-2">
                        <div className="flex justify-between">
                            <Skeleton className="h-3.5 w-32" />
                            <Skeleton className="h-3 w-28" />
                        </div>
                        <Skeleton className="h-[65px] w-full rounded-[8px]" />
                    </div>
                    <Skeleton className="h-12 w-full rounded-[10px]" />
                    <div className="grid grid-cols-2 gap-3 pt-2">
                        <Skeleton className="h-10 w-full rounded-[10px]" />
                        <Skeleton className="h-10 w-full rounded-[10px]" />
                    </div>
                </div>

                <Skeleton className="h-3 w-64" />
            </div>

            <div className="hidden lg:block lg:col-span-6 relative bg-subtle sticky top-0 h-screen" />
        </div>
    );
}
