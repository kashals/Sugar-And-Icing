import Link from 'next/link';

export default function NotFound() {
    return (
        <div className="min-h-screen bg-sai-white flex items-center justify-center px-6">
            <div className="text-center max-w-md">
                <h1 className="text-8xl font-serif font-bold text-sai-pink mb-4">404</h1>
                <h2 className="text-3xl font-serif text-sai-charcoal mb-4">Page Not Found</h2>
                <p className="text-base text-neutral-600 mb-8">
                    This page does not exist or may have moved.
                </p>
                <Link
                    href="/"
                    className="inline-flex items-center justify-center min-h-[44px] bg-sai-charcoal hover:bg-black text-white font-semibold px-8 py-3 rounded-lg transition-colors"
                >
                    Back to Home
                </Link>
            </div>
        </div>
    );
}
