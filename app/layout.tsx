import type { Metadata } from 'next';
import { Cormorant_Garamond, Plus_Jakarta_Sans } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import './globals.css';
import Navbar from '@/app/components/Navbar';
import Footer from '@/app/components/Footer';
import BottomNav from '@/app/components/BottomNav';
import AuthSync from '@/app/components/AuthSync';
import GoogleAnalytics from '@/app/components/GoogleAnalytics';
import { JsonLd } from '@/app/components/JsonLd';
import { ToastProvider } from '@/app/components/ui/ToastProvider';
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_URL,
  STUDIO_CITY,
  STUDIO_COUNTRY,
  STUDIO_EMAIL,
  STUDIO_PHONE,
  STUDIO_POSTCODE,
  STUDIO_STREET,
  toAbsoluteUrl,
} from '@/lib/site';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jakarta',
  display: 'swap',
});

const displaySerif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'Sugar & Icing | Custom Cakes & Treats in Kuala Lumpur',
    template: '%s | Sugar & Icing',
  },
  description: SITE_DESCRIPTION,
  alternates: {
    canonical: '/',
  },
  openGraph: {
    type: 'website',
    locale: 'en_MY',
    siteName: SITE_NAME,
    url: SITE_URL,
    title: 'Sugar & Icing | Custom Cakes & Treats in Kuala Lumpur',
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Sugar & Icing | Custom Cakes & Treats in Kuala Lumpur',
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
  },
  verification: {
    google: 'PbJA20ysk42d8hHgoPNedU_omT7kXQhp6DsLyEtX4l0',
  },
};

const organizationJsonLd: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'Bakery',
  name: SITE_NAME,
  url: SITE_URL,
  logo: toAbsoluteUrl('/icon.png'),
  image: toAbsoluteUrl('/opengraph-image'),
  description: SITE_DESCRIPTION,
  telephone: STUDIO_PHONE,
  email: STUDIO_EMAIL,
  priceRange: 'RM',
  servesCuisine: 'Bakery, Custom Cakes, Desserts',
  address: {
    '@type': 'PostalAddress',
    streetAddress: STUDIO_STREET,
    addressLocality: STUDIO_CITY,
    postalCode: STUDIO_POSTCODE,
    addressCountry: STUDIO_COUNTRY,
  },
  areaServed: {
    '@type': 'PostalAddress',
    postalCode: STUDIO_POSTCODE,
    addressLocality: STUDIO_CITY,
    addressCountry: STUDIO_COUNTRY,
  },
};

const websiteJsonLd: Record<string, unknown> = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: SITE_NAME,
  url: SITE_URL,
  inLanguage: 'en-MY',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${jakarta.variable} ${displaySerif.variable}`}>
      <body className="bg-canvas min-h-screen flex flex-col font-sans antialiased text-ink">
        <JsonLd data={organizationJsonLd} />
        <JsonLd data={websiteJsonLd} />
        <ToastProvider>
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[1500] focus:px-4 focus:py-2 focus:rounded-[10px] focus:bg-ink focus:text-canvas focus:text-sm focus:font-medium"
          >
            Skip to main content
          </a>

          <AuthSync />

          <Navbar />

          <main id="main-content" className="flex-grow relative">
            {children}
          </main>

          <Footer />
          <BottomNav />
        </ToastProvider>
        <GoogleAnalytics />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
