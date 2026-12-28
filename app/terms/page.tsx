import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout } from '@/app/components/LegalPageLayout';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';

export const metadata: Metadata = {
    title: 'Terms of Service',
    description:
        'Terms governing online treat orders, custom cake quotes, advance notice, studio pickup, local delivery, and cancellations at Sugar & Icing Kuala Lumpur.',
    alternates: { canonical: '/terms' },
};

export default function TermsOfServicePage() {
    return (
        <>
        <JsonLd
            data={buildBreadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: 'Terms of Service', path: '/terms' },
            ])}
        />
        <LegalPageLayout
            mobileTitle="Terms of service"
            title="Terms of service"
            subtitle="Clear guidelines for ordering treats, requesting custom cake quotes, and scheduling pickup or delivery."
            lastUpdated="December 28, 2026"
            sections={[
                {
                    heading: 'Orders and pricing',
                    body: (
                        <p>
                            Menu treats listed under Other Treats are priced as shown at checkout, including any optional flavors, frostings, or toppings you select. Prices are displayed in Malaysian Ringgit (RM) and may be updated for future orders without notice.
                        </p>
                    ),
                },
                {
                    heading: 'Custom cake quotes',
                    body: (
                        <p>
                            Designs shown in our Custom Cakes gallery serve as visual references. Because each custom cake varies in size, ingredients, and decoration complexity, final pricing and availability are confirmed directly with our baker via in-app chat or WhatsApp before payment.
                        </p>
                    ),
                },
                {
                    heading: 'Advance notice, pickup, and delivery',
                    body: (
                        <p>
                            Orders require the advance notice listed for each item (generally at least 24 hours, and longer for custom cakes). Studio pickup is available at Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur. Local delivery is limited to supported postcodes shown during checkout.
                        </p>
                    ),
                },
                {
                    heading: 'Order receipt and completion',
                    body: (
                        <p>
                            Once your order has been marked delivered, you can confirm receipt from your order history using the Order received button. If no issue is reported within 3 days of delivery, delivered orders are marked completed automatically so you can leave a review.
                        </p>
                    ),
                },
                {
                    heading: 'Cancellations, allergens, and contact',
                    body: (
                        <p>
                            Please review allergen labels before ordering. Baked goods are prepared in a kitchen that handles dairy, eggs, wheat, and nuts. For cancellations, changes, or order issues, contact us on WhatsApp or email{' '}
                            <a
                                href="mailto:sugarandicingshop@gmail.com"
                                className="text-rose hover:underline"
                            >
                                sugarandicingshop@gmail.com
                            </a>{' '}
                            as soon as possible. See also our{' '}
                            <Link href="/delivery" className="text-rose hover:underline">
                                Delivery &amp; pickup info
                            </Link>
                            ,{' '}
                            <Link href="/refund-policy" className="text-rose hover:underline">
                                Refund policy
                            </Link>
                            , and{' '}
                            <Link href="/privacy" className="text-rose hover:underline">
                                Privacy policy
                            </Link>
                            .
                        </p>
                    ),
                },
            ]}
        />
        </>
    );
}
