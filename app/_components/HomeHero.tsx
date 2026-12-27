import Image from 'next/image';
import Link from 'next/link';
import MobileTopBar from '@/app/components/MobileTopBar';
import { buttonClass } from '@/app/components/ui/Button';
import HomeSocials from './HomeSocials';

export default function HomeHero() {
    return (
        <section className="bg-canvas">
            <MobileTopBar showBrand />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-12 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-12 items-center">
                    <div className="order-1 lg:order-2 lg:col-span-6 min-w-0">
                        <div className="p-2 sm:p-2.5 rounded-[22px] bg-blush border border-blush-border shadow-[var(--shadow-card)]">
                            <div className="relative aspect-[16/10] sm:aspect-[16/9] lg:aspect-[5/4] w-full rounded-[15px] overflow-hidden bg-surface">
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
                                <span className="lg:hidden absolute bottom-2.5 left-2.5 inline-flex items-center px-2.5 py-1 rounded-[8px] bg-surface/95 backdrop-blur-sm border border-hairline text-[11px] font-medium text-ink shadow-[var(--shadow-soft)]">
                                    Brickfields, KL Sentral
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="order-2 lg:order-1 lg:col-span-6 space-y-4 lg:space-y-6">
                        <h1 className="font-serif text-[34px] sm:text-5xl lg:text-[60px] font-semibold leading-[1.06] tracking-[-0.025em] text-ink max-w-[15ch]">
                            Celebration cakes and small-batch bakes
                        </h1>

                        <p className="text-sm sm:text-base lg:text-[17px] leading-relaxed text-ink-secondary max-w-lg">
                            Hand-finished custom cakes, fudgy brownies, and cupcake boxes made to order in Brickfields.
                        </p>

                        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                            <Link
                                href="/other-treats"
                                className={buttonClass({ variant: 'primary', size: 'lg', className: 'w-full sm:w-auto' })}
                            >
                                Daily treats
                            </Link>
                            <Link
                                href="/custom-cakes"
                                className={buttonClass({ variant: 'secondary', size: 'lg', className: 'w-full sm:w-auto' })}
                            >
                                Custom cakes
                            </Link>
                        </div>

                        <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <p className="text-xs font-medium text-ink-muted">
                                Studio pickup at Brickfields and delivery across postcode 50470
                            </p>
                            <HomeSocials />
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
