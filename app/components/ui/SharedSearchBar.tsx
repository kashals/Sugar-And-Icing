import { Search, X } from 'lucide-react';

interface SharedSearchBarProps {
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    placeholder?: string;
    className?: string;
}

export default function SharedSearchBar({
    searchQuery,
    setSearchQuery,
    placeholder = 'Search',
    className = '',
}: SharedSearchBarProps) {
    return (
        <div className={`relative flex-1 min-w-[200px] ${className}`}>
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <input
                type="text"
                aria-label={placeholder}
                placeholder={placeholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-9 w-full h-10 bg-surface border border-border-strong rounded-[10px] shadow-[0_1px_2px_rgba(35,26,27,0.04)] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus-visible:border-rose transition-colors"
            />
            {searchQuery && (
                <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-ink-muted hover:text-ink transition-colors"
                    aria-label="Clear search"
                >
                    <X className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                </button>
            )}
        </div>
    );
}
