import { Loader2 } from 'lucide-react';

export default function Loading() {
    return (
        <div className="min-h-[60vh] flex items-center justify-center bg-sai-white">
            <Loader2 className="w-8 h-8 animate-spin text-sai-pink-dark" aria-label="Loading page" />
        </div>
    );
}
