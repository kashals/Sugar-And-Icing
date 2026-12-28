import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { MapPin, MessageCircle } from 'lucide-react';
import { createPublicClient } from '@/lib/supabase/public';
import { generateProductSlug } from '@/lib/slugify';
import { buttonClass } from './components/ui/Button';
import { EditorialReveal, StaggerList, StaggerItem } from './components/ui/MotionPrimitives';
import HomeHero from './_components/HomeHero';

export const revalidate = 60;

export const metadata: Metadata = {
    alternates: { canonical: '/' },
};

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
                <section className="border-t border-hairline bg-canvas py-12 lg:py-20">
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                        <EditorialReveal className="flex items-end justify-between gap-4 mb-6 lg:mb-10">
                            <div className="min-w-0">
                                <h2 className="font-serif text-[28px] sm:text-4xl font-semibold tracking-[-0.02em] text-ink leading-tight">
                                    Freshly baked treats
                                </h2>
                                <p className="text-sm sm:text-base text-ink-secondary mt-1.5 max-w-lg hidden sm:block">
                                    Order brownies, cupcake boxes, and loaves directly online for pickup or local delivery.
                                </p>
                            </div>
                            <Link
                                href="/other-treats"
                                className={buttonClass({ variant: 'secondary', size: 'sm', className: 'shrink-0' })}
                            >
                                View all
                            </Link>
                        </EditorialReveal>

                        <StaggerList className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
                            {featuredTreats.map((treat) => {
                                const catObj = Array.isArray(treat.categories) ? treat.categories[0] : treat.categories;
                                const href = `/products/${generateProductSlug({ id: treat.id, name: treat.name })}`;
                                return (
                                    <StaggerItem key={treat.id}>
                                        <Link
                                            href={href}
                                            className="group flex flex-col h-full bg-surface border border-hairline rounded-2xl overflow-hidden shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 hover:border-border-strong hover:shadow-[var(--shadow-card-hover)]"
                                        >
                                            <div className="relative aspect-[4/3] w-full bg-subtle overflow-hidden">
                                                {treat.image_url ? (
                                                    <Image
                                                        src={treat.image_url}
                                                        alt={treat.name}
                                                        fill
                                                        sizes="(max-width: 640px) 50vw, (max-width: 1024px) 50vw, 25vw"
                                                        className="object-cover transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                                                    />
                                                ) : (
                                                    <div className="w-full h-full flex items-center justify-center text-xs text-ink-muted">
                                                        No image
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-3 sm:p-4 flex flex-col flex-grow">
                                                <p className="text-[11px] sm:text-xs font-medium text-ink-muted mb-0.5 truncate">
                                                    {catObj?.name?.trim() || formatCategoryLabel(treat.product_type ?? 'treat')}
                                                </p>
                                                <h3 className="font-serif text-[17px] sm:text-[21px] leading-snug font-medium text-ink mb-2 line-clamp-2">
                                                    {treat.name}
                                                </h3>
                                                <div className="mt-auto pt-2.5 border-t border-hairline flex items-center justify-between gap-2">
                                                    <span className="text-xs sm:text-sm font-semibold text-ink tabular-nums">
                                                        RM {(Number(treat.base_price) || 0).toFixed(2)}
                                                    </span>
                                                    <span className="text-[11px] sm:text-xs font-medium text-rose">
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

            <section className="bg-blush border-y border-blush-border py-12 lg:py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                        <EditorialReveal className="lg:col-span-5 space-y-4">
                            <h2 className="font-serif text-[30px] sm:text-4xl lg:text-[44px] leading-[1.08] font-semibold tracking-[-0.02em] text-ink">
                                Custom celebration cakes
                            </h2>
                            <p className="text-sm sm:text-base text-ink-secondary leading-relaxed">
                                Choose your sponge, frosting, weight, and dietary requests in the price estimator, then confirm the final design and delivery date on WhatsApp.
                            </p>
                            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-2">
                                <Link
                                    href="/custom-cakes#calculator"
                                    className={buttonClass({ variant: 'dark', size: 'lg', className: 'w-full sm:w-auto' })}
                                >
                                    Estimate cake
                                </Link>
                                <Link
                                    href="/custom-cakes"
                                    className={buttonClass({ variant: 'secondary', size: 'lg', className: 'w-full sm:w-auto' })}
                                >
                                    Cake gallery
                                </Link>
                            </div>
                        </EditorialReveal>

                        <div className="lg:col-span-7 min-w-0">
                            {featuredCakes.length > 0 ? (
                                <div className="grid grid-cols-2 gap-3 sm:gap-4">
                                    {featuredCakes.map((cake) => (
                                        <Link
                                            key={cake.id}
                                            href={`/custom-cakes/${generateProductSlug({ id: cake.id, name: cake.name })}`}
                                            className="group p-1.5 bg-surface rounded-2xl border border-blush-border/80 shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 hover:border-rose/40 hover:shadow-[var(--shadow-card-hover)]"
                                        >
                                            <div className="relative aspect-square rounded-[11px] overflow-hidden bg-subtle">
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
                                                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-espresso/80 via-espresso/30 to-transparent p-3 pt-8">
                                                    <p className="text-xs sm:text-sm font-medium text-surface truncate">
                                                        {cake.name}
                                                    </p>
                                                </div>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            ) : (
                                <div className="p-2 bg-surface rounded-2xl border border-blush-border shadow-[var(--shadow-card)]">
                                    <div className="relative aspect-[4/3] rounded-[11px] overflow-hidden bg-subtle">
                                        <Image
                                            src="/images/products/birthday-cake.png"
                                            alt="Custom celebration cake from Sugar & Icing"
                                            fill
                                            sizes="(max-width: 1024px) 100vw, 55vw"
                                            className="object-cover"
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <section className="bg-canvas py-12 lg:py-20">
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                    <EditorialReveal className="mb-6 lg:mb-8">
                        <h2 className="font-serif text-[28px] sm:text-4xl font-semibold tracking-[-0.02em] text-ink">
                            Pickup and ordering
                        </h2>
                        <p className="text-sm sm:text-base text-ink-secondary leading-relaxed max-w-xl mt-1.5">
                            Every bake is prepared to order from our Brickfields studio. Schedule at least 24 hours ahead for daily treats and earlier for multi-tier custom cakes.
                        </p>
                    </EditorialReveal>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
                        <div className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-3">
                            <div className="w-10 h-10 rounded-[10px] bg-blush border border-blush-border flex items-center justify-center text-rose">
                                <MapPin className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="font-sans text-sm font-semibold text-ink">Studio pickup</h3>
                                <p className="text-sm text-ink-secondary leading-relaxed">
                                    Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur
                                </p>
                                <p className="text-xs text-ink-muted pt-1">{businessHours}</p>
                            </div>
                        </div>

                        <div className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6 shadow-[var(--shadow-card)] flex flex-col gap-3">
                            <div className="w-10 h-10 rounded-[10px] bg-blush border border-blush-border flex items-center justify-center text-rose">
                                <MessageCircle className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                            </div>
                            <div className="space-y-1">
                                <h3 className="font-sans text-sm font-semibold text-ink">Direct orders and quotes</h3>
                                <p className="text-sm text-ink-secondary tabular-nums">+60 10 809 1351</p>
                            </div>
                            <div className="pt-1 mt-auto">
                                <a
                                    href={`https://wa.me/${whatsappNumber}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={buttonClass({ variant: 'primary', size: 'md' })}
                                >
                                    Message on WhatsApp
                                </a>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    );
}
