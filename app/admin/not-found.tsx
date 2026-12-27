import Link from 'next/link';

export default function AdminNotFound() {
    return (
        <div className="max-w-xl mx-auto my-16 bg-white rounded-2xl border border-neutral-200 p-8 text-center shadow-sm">
            <p className="text-sm font-bold text-sai-pink-dark mb-2">404</p>
            <h1 className="text-2xl font-serif font-bold text-sai-charcoal mb-2">
                Record Not Found
            </h1>
            <p className="text-sm text-neutral-600 mb-6">
                The requested admin page or record does not exist.
            </p>
            <Link
                href="/admin"
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 bg-sai-charcoal text-white rounded-xl text-sm font-semibold hover:bg-black transition-colors"
            >
                Back to Dashboard
            </Link>
        </div>
    );
}
