import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout } from '@/app/components/LegalPageLayout';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import { STUDIO_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
    title: 'Refund & Cancellation Policy',
    description:
        'Read Sugar & Icing cancellation deadlines, custom cake quote rules, order receipt confirmation, and refund guidelines for Kuala Lumpur bakery orders.',
    alternates: { canonical: '/refund-policy' },
};

export default function RefundPolicyPage() {
    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { name: 'Home', path: '/' },
                    { name: 'Refund & Cancellation Policy', path: '/refund-policy' },
                ])}
            />
            <LegalPageLayout
                mobileTitle="Refund policy"
                title="Refund and cancellation policy"
                subtitle="Straightforward guidelines for order changes, cancellations, quality issues, and refunds."
                lastUpdated="December 28, 2026"
                sections={[
                    {
                        heading: 'Cancellations before baking starts',
                        body: (
                            <p>
                                Because all items are baked fresh to order, please contact us as early as possible if you need to cancel or reschedule. Unpaid orders can be cancelled before preparation begins. Once ingredients have been prepared or baking has started, orders may no longer be eligible for a full cancellation refund.
                            </p>
                        ),
                    },
                    {
                        heading: 'Custom cake quotes and changes',
                        body: (
                            <p>
                                Custom cake prices, pickup or delivery method, and design notes are confirmed before you accept a quote offer in chat or WhatsApp. Design changes requested after acceptance depend on remaining lead time and may adjust the final quote.
                            </p>
                        ),
                    },
                    {
                        heading: 'Quality issues and missing items',
                        body: (
                            <p>
                                Inspect your order at pickup or immediately upon delivery. If something arrives damaged, incorrect, or missing, send a clear photo and your order reference within 24 hours via{' '}
                                <Link href="/messages" className="text-rose hover:underline">
                                    in-app chat
                                </Link>{' '}
                                or email{' '}
                                <a href={`mailto:${STUDIO_EMAIL}`} className="text-rose hover:underline">
                                    {STUDIO_EMAIL}
                                </a>{' '}
                                so we can arrange a replacement or refund.
                            </p>
                        ),
                    },
                    {
                        heading: 'How refunds are processed',
                        body: (
                            <p>
                                Approved refunds for online card or FPX payments are returned to the original payment method through Stripe. Bank processing times typically take 5 to 10 business days depending on your bank.
                            </p>
                        ),
                    },
                    {
                        heading: 'Order completion window',
                        body: (
                            <p>
                                Once your order is marked delivered, you can confirm receipt in Order History. If no issue is reported within 3 days of delivery, the order is automatically marked completed. For related policies, review our{' '}
                                <Link href="/delivery" className="text-rose hover:underline">
                                    Delivery &amp; pickup info
                                </Link>{' '}
                                and{' '}
                                <Link href="/terms" className="text-rose hover:underline">
                                    Terms of service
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
