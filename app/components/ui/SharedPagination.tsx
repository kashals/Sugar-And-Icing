interface SharedPaginationProps {
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number | ((prev: number) => number)) => void;
}

export default function SharedPagination({
    currentPage,
    totalPages,
    onPageChange,
}: SharedPaginationProps) {
    if (totalPages <= 1) return null;

    return (
        <nav aria-label="Pagination" className="flex justify-center flex-wrap gap-2 mt-8">
            <button
                type="button"
                onClick={() => onPageChange((p: number) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3.5 h-10 rounded-[10px] border border-border-strong bg-surface disabled:opacity-40 hover:bg-subtle transition-colors text-sm font-medium text-ink"
            >
                Previous
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                    key={p}
                    type="button"
                    aria-current={currentPage === p ? 'page' : undefined}
                    onClick={() => onPageChange(p)}
                    className={`min-w-[40px] h-10 px-3 rounded-[10px] border text-sm font-medium tabular-nums transition-colors ${
                        currentPage === p
                            ? 'bg-ink text-canvas border-ink'
                            : 'bg-surface text-ink-secondary border-hairline hover:bg-subtle hover:text-ink'
                    }`}
                >
                    {p}
                </button>
            ))}
            <button
                type="button"
                onClick={() => onPageChange((p: number) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3.5 h-10 rounded-[10px] border border-border-strong bg-surface disabled:opacity-40 hover:bg-subtle transition-colors text-sm font-medium text-ink"
            >
                Next
            </button>
        </nav>
    );
}
