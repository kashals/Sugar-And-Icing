export default function CakeHeader() {
    return (
        <section className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 lg:pt-12 pb-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                    <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
                        Custom celebration cakes
                    </h1>
                    <p className="text-sm sm:text-base text-ink-secondary mt-2 max-w-xl">
                        Browse recent designs for reference or estimate pricing for a cake built from scratch.
                    </p>
                </div>
                <a
                    href="#calculator"
                    className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-[10px] bg-rose text-surface text-sm font-medium hover:bg-rose-hover transition-colors shrink-0 w-fit"
                >
                    Open price estimator
                </a>
            </div>
        </section>
    );
}
