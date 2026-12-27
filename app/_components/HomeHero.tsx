import Link from 'next/link';
import DraggableText from '@/app/components/DraggableText';

export default function HomeHero() {
    return (
        <section className="relative min-h-screen flex items-center justify-end px-6 md:px-16 pt-24 md:pt-32">
            <div className="relative z-10 text-right max-w-2xl">
                <div className="hidden md:block">
                    <DraggableText />
                </div>

                <div className="block md:hidden">
                    <h1 className="font-serif text-5xl font-normal leading-[1.1] mb-4 text-sai-charcoal">
                        Sugar And Icing
                    </h1>
                    <h2 className="font-serif text-4xl font-normal leading-[1.1] mb-8 text-sai-charcoal">
                        Baked Fresh For You.
                    </h2>
                </div>

                <p className="text-xs md:text-sm font-semibold tracking-[0.14em] text-sai-charcoal/90 mb-6 md:mb-8">
                    Baked in KL Sentral, Brickfields
                </p>

                <div className="md:hidden">
                    <Link
                        href="/other-treats"
                        className="inline-flex items-center justify-center min-h-[44px] bg-sai-charcoal hover:bg-sai-white text-sai-white hover:text-sai-charcoal px-6 py-3 rounded-lg font-semibold text-sm transition-colors shadow-md border-2 border-sai-charcoal"
                    >
                        Browse Bakery Menu
                    </Link>
                </div>
            </div>

            <div className="hidden md:block absolute left-8 md:left-12 top-1/2 -translate-y-1/2 z-10">
                <Link
                    href="/other-treats"
                    className="inline-flex items-center justify-center min-h-[48px] bg-sai-charcoal hover:bg-sai-white text-sai-white hover:text-sai-charcoal px-8 py-4 rounded-lg font-semibold text-sm md:text-base transition-colors shadow-lg border-2 border-sai-charcoal"
                >
                    Browse Bakery Menu
                </Link>
            </div>
        </section>
    );
}
