import Image from 'next/image';
import Link from 'next/link';
import HomeSocials from './HomeSocials';

export default function HomeHero() {
    return (
        <section className="bg-canvas">
            <div className="lg:hidden px-5 pt-5 pb-2 flex items-center justify-between">
                <Link href="/" className="inline-flex items-center gap-2">
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt=""
                        width={26}
                        height={26}
                        className="object-contain"
                    />
                    <span translate="no" className="font-serif text-xl font-medium text-ink">
                        Sugar &amp; Icing
                    </span>
                </Link>
                <span className="text-xs font-medium text-ink-muted">
                    Brickfields, KL
                </span>
            </div>

            <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 pt-6 pb-14 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                    <div className="lg:col-span-6 space-y-6">
                        <h1 className="font-serif text-[42px] sm:text-5xl lg:text-[64px] font-medium leading-[1.04] tracking-[-0.025em] text-ink max-w-[14ch]">
                            Celebration cakes and small-batch bakes from Brickfields
                        </h1>

                        <p className="text-base sm:text-[17px] leading-relaxed text-ink-secondary max-w-lg">
                            Hand-finished custom cakes, fudgy brownies, and cupcake boxes made to order in KL Sentral.
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1">
                            <Link
                                href="/other-treats"
                                className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-rose text-surface text-sm font-medium hover:bg-rose-hover transition-colors"
                            >
                                Browse daily treats
                            </Link>
                            <Link
                                href="/custom-cakes"
                                className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-surface border border-border-strong text-ink text-sm font-medium hover:border-ink hover:bg-subtle transition-colors"
                            >
                                Custom cake quote
                            </Link>
                        </div>

                        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <p className="text-xs font-medium text-ink-muted">
                                Studio pickup at Brickfields and delivery across postcode 50470
                            </p>
                            <HomeSocials />
                        </div>
                    </div>

                    <div className="lg:col-span-6 min-w-0">
                        <div className="relative aspect-[4/3] lg:aspect-[5/4] w-full rounded-[20px] overflow-hidden border border-hairline bg-subtle">
                            <Image
                                src="/images/hero/baking.png"
                                alt="Baking tools, ceramic bowls, and steel whisks arranged on a blush pink studio table"
                                fill
                                priority
                                fetchPriority="high"
                                sizes="(max-width: 1024px) 100vw, 50vw"
                                quality={85}
                                className="object-cover object-center"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
