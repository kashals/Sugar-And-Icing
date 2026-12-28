import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPageLayout } from '@/app/components/LegalPageLayout';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';

export const metadata: Metadata = {
    title: 'Privacy Policy',
    description:
        'Learn how Sugar & Icing collects, uses, stores, and protects your account, delivery address, and order details when ordering from our Kuala Lumpur bakery.',
    alternates: { canonical: '/privacy' },
};

export default function PrivacyPolicyPage() {
    return (
        <>
        <JsonLd
            data={buildBreadcrumbJsonLd([
                { name: 'Home', path: '/' },
                { name: 'Privacy Policy', path: '/privacy' },
            ])}
        />
        <LegalPageLayout
            mobileTitle="Privacy policy"
            title="Privacy policy"
            subtitle="How Sugar & Icing handles your personal information when you browse our menu, sign in, or place an order."
            lastUpdated="December 28, 2026"
            sections={[
                {
                    heading: 'Who we are',
                    body: (
                        <p>
                            Sugar &amp; Icing is a small-batch home bakery based at Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur, Malaysia. If you have questions about this policy, email us at{' '}
                            <a
                                href="mailto:sugarandicingshop@gmail.com"
                                className="text-rose hover:underline"
                            >
                                sugarandicingshop@gmail.com
                            </a>{' '}
                            or call{' '}
                            <a href="tel:+60108091351" className="text-rose hover:underline tabular-nums">
                                +60 10 809 1351
                            </a>
                            .
                        </p>
                    ),
                },
                {
                    heading: 'Information we collect',
                    body: (
                        <ul className="list-disc pl-5 space-y-1.5">
                            <li>
                                Account details you provide or authorize via email, Google, or Facebook sign-in, such as your name, email address, and profile photo.
                            </li>
                            <li>
                                Order and fulfillment information, including selected treats, customization notes, pickup or delivery schedule, delivery address, and phone number.
                            </li>
                            <li>
                                Optional reviews, ratings, and photos you choose to submit for completed orders.
                            </li>
                        </ul>
                    ),
                },
                {
                    heading: 'How we use your information',
                    body: (
                        <ul className="list-disc pl-5 space-y-1.5">
                            <li>To prepare, schedule, deliver, and notify you about your orders.</li>
                            <li>To keep your shopping cart, saved addresses, and order history synced across sessions.</li>
                            <li>To respond to custom cake inquiries and customer support messages.</li>
                            <li>To protect our checkout and sign-in flows against abuse and fraud.</li>
                        </ul>
                    ),
                },
                {
                    heading: 'Payments and service providers',
                    body: (
                        <p>
                            Online payments are processed securely by Stripe. Sugar &amp; Icing does not store your full card number or CVV. Account authentication and order records are hosted on Supabase, and form protection is supported by Cloudflare Turnstile. We do not sell or rent your personal data to third parties.
                        </p>
                    ),
                },
                {
                    heading: 'Your choices and data deletion',
                    body: (
                        <p>
                            You can update your profile and addresses anytime under your account settings. To permanently remove your account and personal information, follow the steps on our{' '}
                            <Link href="/data-deletion" className="text-rose hover:underline">
                                Data deletion page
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
