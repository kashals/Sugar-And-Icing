import { cn } from '@/lib/utils';

function Skeleton({
    className,
    ...props
}: React.HTMLAttributes<HTMLDivElement>) {
    return (
        <div
            aria-hidden="true"
            className={cn('animate-pulse rounded-[10px] bg-subtle', className)}
            {...props}
        />
    );
}

export { Skeleton };
