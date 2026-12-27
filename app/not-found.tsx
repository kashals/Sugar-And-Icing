import Link from 'next/link';

export default function NotFound() {
    return (
        <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-6 py-20">
            <div className="text-center max-w-md space-y-4">
                <p className="text-6xl font-serif font-medium text-rose tabular-nums">404</p>
                <h1 className="text-3xl font-serif font-medium text-ink">Page not found</h1>
                <p className="text-sm text-ink-secondary leading-relaxed">
                    This page does not exist or may have moved.
                </p>
                <div className="pt-2">
                    <Link
                        href="/"
                        className="inline-flex items-center justify-center min-h-[44px] bg-ink hover:bg-rose text-canvas text-sm font-medium px-6 py-2.5 rounded-[10px] transition-colors"
                    >
                        Back to home
                    </Link>
                </div>
            </div>
        </div>
    );
}
