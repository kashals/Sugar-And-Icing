import type { Metadata } from 'next';
import Link from 'next/link';
import { createPublicClient } from '@/lib/supabase/public';
import { LegalPageLayout } from '@/app/components/LegalPageLayout';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import {
    STUDIO_CITY,
    STUDIO_EMAIL,
    STUDIO_PHONE,
    STUDIO_POSTCODE,
    STUDIO_STREET,
} from '@/lib/site';

export const revalidate = 60;

export const metadata: Metadata = {
    title: 'Delivery & Pickup',
    description:
        'Studio pickup at Brickfields, Kuala Lumpur, postcode 50470 local delivery slots, advance notice rules, and cake handling details from Sugar & Icing.',
    alternates: { canonical: '/delivery' },
};

export default async function DeliveryInfoPage() {
    let settings: {
        business_hours: string | null;
        delivery_postcodes: string[] | null;
        delivery_slots: string[] | null;
        whatsapp_number: string | null;
    } | null = null;
    try {
        const supabase = createPublicClient();
        const { data } = await supabase
            .from('store_settings')
            .select('business_hours, delivery_postcodes, delivery_slots, whatsapp_number')
            .eq('id', 1)
            .maybeSingle();
        settings = data ?? null;
    } catch (err) {
        console.error('Delivery page settings error:', err instanceof Error ? err.message : 'unknown');
    }

    const businessHours = settings?.business_hours?.trim() || 'Daily by appointment and pre-order';
    const postcodes =
        settings?.delivery_postcodes && settings.delivery_postcodes.length > 0
            ? settings.delivery_postcodes
            : [STUDIO_POSTCODE];
    const slots =
        settings?.delivery_slots && settings.delivery_slots.length > 0
            ? settings.delivery_slots
            : [];
    const whatsappDigits = (settings?.whatsapp_number ?? STUDIO_PHONE).replace(/\D/g, '') || '60108091351';

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { name: 'Home', path: '/' },
                    { name: 'Delivery & Pickup', path: '/delivery' },
                ])}
            />
            <LegalPageLayout
                mobileTitle="Delivery & pickup"
                title="Delivery and pickup"
                subtitle="How studio pickup, local delivery coverage, time slots, and advance notice work for Sugar & Icing orders."
                lastUpdated="December 28, 2026"
                sections={[
                    {
                        heading: 'Studio pickup',
                        body: (
                            <p>
                                Pickup is available at {STUDIO_STREET}, {STUDIO_POSTCODE} {STUDIO_CITY}, Malaysia. Hours: {businessHours}. We share exact collection instructions once your order is confirmed and ready.
                            </p>
                        ),
                    },
                    {
                        heading: 'Local delivery coverage',
                        body: (
                            <p>
                                Local delivery is currently supported for postcode(s):{' '}
                                <span className="font-medium text-ink">{postcodes.join(', ')}</span>. Checkout validates your postcode automatically. If your address is outside this range, choose studio pickup or message us in chat to check courier availability.
                            </p>
                        ),
                    },
                    {
                        heading: 'Time slots and advance notice',
                        body: (
                            <div className="space-y-2">
                                <p>
                                    Every bake is made fresh to order. Standard treats generally require at least 24 hours notice, and custom celebration cakes need additional lead time depending on design complexity.
                                </p>
                                {slots.length > 0 && (
                                    <p>
                                        Available pickup and delivery windows:{' '}
                                        <span className="font-medium text-ink">{slots.join(', ')}</span>.
                                    </p>
                                )}
                            </div>
                        ),
                    },
                    {
                        heading: 'Handling and freshness',
                        body: (
                            <p>
                                Keep cakes and chilled desserts upright on a flat surface during transport and refrigerate promptly upon arrival. For best texture and flavor, bring buttercream cakes to cool room temperature shortly before slicing.
                            </p>
                        ),
                    },
                    {
                        heading: 'Questions about your order',
                        body: (
                            <p>
                                Need to adjust a pickup window? Reach us via{' '}
                                <Link href="/messages" className="text-rose hover:underline">
                                    in-app chat
                                </Link>
                                ,{' '}
                                <a
                                    href={`https://wa.me/${whatsappDigits}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-rose hover:underline"
                                >
                                    WhatsApp
                                </a>
                                , or email{' '}
                                <a href={`mailto:${STUDIO_EMAIL}`} className="text-rose hover:underline">
                                    {STUDIO_EMAIL}
                                </a>
                                .
                            </p>
                        ),
                    },
                ]}
            />
        </>
    );
}
