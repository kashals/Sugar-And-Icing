import Link from 'next/link';
import Image from 'next/image';
import { createPublicClient } from '@/lib/supabase/public';
import { generateProductSlug } from '@/lib/slugify';
import { EditorialReveal, StaggerList, StaggerItem } from './components/ui/MotionPrimitives';
import HomeHero from './_components/HomeHero';

export const revalidate = 60;

function formatCategoryLabel(rawType: string): string {
    return rawType
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function Home() {
    const supabase = createPublicClient();

    const [treatsRes, cakesRes, settingsRes] = await Promise.all([
        supabase
            .from('products')
            .select('id, name, base_price, description, image_url, product_type, categories(name)')
            .neq('product_type', 'cake')
            .eq('is_available', true)
            .order('created_at', { ascending: false })
            .limit(4),
        supabase
            .from('products')
            .select('id, name, image_url, description')
            .eq('product_type', 'cake')
            .eq('is_available', true)
            .order('created_at', { ascending: false })
            .limit(4),
        supabase
            .from('store_settings')
            .select('whatsapp_number, business_hours')
            .eq('id', 1)
            .maybeSingle(),
    ]);

    const featuredTreats = treatsRes.data ?? [];
    const featuredCakes = cakesRes.data ?? [];
    const whatsappNumber = (settingsRes.data?.whatsapp_number ?? '60108091351').replace(/\D/g, '') || '60108091351';
    const businessHours = settingsRes.data?.business_hours ?? 'Daily by appointment and pre-order';

    return (
        <div className="bg-canvas min-h-screen">
            <HomeHero />

            {featuredTreats.length > 0 && (
                <section className="border-t border-hairline bg-surface py-16 lg:py-24">
                    <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
                        <EditorialReveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
                            <div>
                                <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-ink">
                                    Freshly baked treats
                                </h2>
                                <p className="text-sm sm:text-base text-ink-secondary mt-2 max-w-lg">
                                    Order brownies, cupcake boxes, and loaves directly online for pickup or local delivery.
                                </p>
                            </div>
                            <Link
                                href="/other-treats"
                                className="inline-flex items-center text-sm font-medium text-rose hover:text-rose-hover underline underline-offset-4 transition-colors shrink-0"
                            >
                                View all treats
                            </Link>
                        </EditorialReveal>

                        <StaggerList className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                            {featuredTreats.map((treat) => {
                                const catObj = Array.isArray(treat.categories) ? treat.categories[0] : treat.categories;
                                const href = `/products/${generateProductSlug({ id: treat.id, name: treat.name })}`;
                                return (
                                    <StaggerItem key={treat.id}>
                                        <Link
                                            href={href}
                                            className="group flex flex-col h-full bg-canvas border border-hairline rounded-2xl overflow-hidden transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-[0_8px_24px_-12px_rgba(35,26,27,0.12)]"
                                        >
                                            <div className="relative aspect-[4/3] w-full bg-subtle overflow-hidden">
                                                {treat.image_url ? (
                                                    <Image
                                                        src={treat.image_url}
                                                        alt={treat.name}
                                                        fill
                                                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                                                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted">
                                                        No image
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-4 flex flex-col flex-grow">
                                                <p className="text-xs font-medium text-ink-muted mb-1">
                                                    {catObj?.name?.trim() || formatCategoryLabel(treat.product_type ?? 'treat')}
                                                </p>
                                                <h3 className="font-serif text-[21px] leading-snug font-medium text-ink mb-2">
                                                    {treat.name}
                                                </h3>
                                                <div className="mt-auto pt-3 border-t border-hairline flex items-center justify-between">
                                                    <span className="text-sm font-semibold text-ink tabular-nums">
                                                        RM {(Number(treat.base_price) || 0).toFixed(2)}
                                                    </span>
                                                    <span className="text-xs font-medium text-rose">
                                                        Details
                                                    </span>
                                                </div>
                                            </div>
                                        </Link>
                                    </StaggerItem>
                                );
                            })}
                        </StaggerList>
                    </div>
                </section>
            )}

            <section className="bg-blush/70 border-y border-blush-border/70 py-16 lg:py-24">
                <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
                        <EditorialReveal className="lg:col-span-5 space-y-5">
                            <h2 className="font-serif text-3xl sm:text-4xl lg:text-[44px] leading-[1.08] font-medium tracking-[-0.02em] text-ink">
                                Custom celebration cakes
                            </h2>
                            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                                Choose your sponge, frosting, weight, and dietary requests in the price estimator, then confirm the final design and delivery date on WhatsApp.
                            </p>
                            <div className="flex flex-wrap items-center gap-3 pt-2">
                                <Link
                                    href="/custom-cakes#calculator"
                                    className="inline-flex items-center justify-center min-h-[48px] px-6 rounded-[10px] bg-ink text-canvas text-sm font-medium hover:bg-rose transition-colors"
                                >
                                    Estimate your cake
                                </Link>
                                <Link
                                    href="/custom-cakes"
                                    className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-[10px] bg-surface border border-blush-border text-ink text-sm font-medium hover:border-rose transition-colors"
                                >
                                    Browse cake gallery
                                </Link>
                            </div>
                        </EditorialReveal>

                        <div className="lg:col-span-7 min-w-0">
                            {featuredCakes.length > 0 ? (
                                <div className="grid grid-cols-2 gap-4">
                                    {featuredCakes.map((cake) => (
                                        <Link
                                            key={cake.id}
                                            href={`/custom-cakes/${generateProductSlug({ id: cake.id, name: cake.name })}`}
                                            className="group relative aspect-square rounded-2xl overflow-hidden border border-surface bg-surface shadow-[0_1px_2px_rgba(35,26,27,0.06)]"
                                        >
                                            {cake.image_url ? (
                                                <Image
                                                    src={cake.image_url}
                                                    alt={cake.name}
                                                    fill
                                                    sizes="(max-width: 1024px) 50vw, 28vw"
                                                    className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                                                />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted">
                                                    {cake.name}
                                                </div>
                                            )}
                                            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/80 via-espresso/30 to-transparent p-3.5 pt-8">
                                                <p className="text-sm font-medium text-surface truncate">
                                                    {cake.name}
                                                </p>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            ) : (
                                <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-surface bg-surface">
                                    <Image
                                        src="/images/products/birthday-cake.png"
                                        alt="Custom celebration cake from Sugar & Icing"
                                        fill
                                        sizes="(max-width: 1024px) 100vw, 55vw"
                                        className="object-cover"
                                    />
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <section className="bg-canvas py-16 lg:py-24">
                <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-10 border-t border-hairline pt-12">
                        <EditorialReveal className="md:col-span-5 space-y-3">
                            <h2 className="font-serif text-3xl sm:text-4xl font-medium tracking-[-0.02em] text-ink">
                                Pickup and ordering
                            </h2>
                            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed max-w-md">
                                Every bake is prepared to order from our Brickfields studio. Schedule at least 24 hours ahead for daily treats and earlier for multi-tier custom cakes.
                            </p>
                        </EditorialReveal>

                        <EditorialReveal delay={0.06} className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-8">
                            <div className="space-y-2">
                                <p className="text-xs font-medium text-ink-muted">Studio pickup</p>
                                <p className="text-sm font-medium text-ink leading-relaxed">
                                    Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur
                                </p>
                                <p className="text-sm text-ink-secondary">{businessHours}</p>
                            </div>
                            <div className="space-y-2">
                                <p className="text-xs font-medium text-ink-muted">Direct orders and quotes</p>
                                <p className="text-sm font-medium text-ink tabular-nums">+60 10 809 1351</p>
                                <a
                                    href={`https://wa.me/${whatsappNumber}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex text-sm font-medium text-rose hover:text-rose-hover underline underline-offset-4 transition-colors"
                                >
                                    Message on WhatsApp
                                </a>
                            </div>
                        </EditorialReveal>
                    </div>
                </div>
            </section>
        </div>
    );
}
