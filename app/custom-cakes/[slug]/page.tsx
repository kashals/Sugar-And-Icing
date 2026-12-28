import type { Metadata } from 'next';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import {
    SITE_NAME,
    fetchPublicProductBySlug,
    formatSeoDescription,
    toAbsoluteUrl,
    truncateText,
} from '@/lib/site';
import CustomCakeDetailClient from './_components/CustomCakeDetailClient';

export const revalidate = 60;

interface CustomCakePageProps {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CustomCakePageProps): Promise<Metadata> {
    const { slug } = await params;
    const cake = await fetchPublicProductBySlug(slug, 'cake');

    if (!cake) {
        return {
            title: 'Custom Cake Details',
            robots: { index: false, follow: false },
        };
    }

    const title = truncateText(cake.name, 42);
    const description = formatSeoDescription(
        cake.description,
        `Request a custom quote for ${cake.name} from Sugar & Icing in Brickfields, Kuala Lumpur. Local pickup and postcode 50470 delivery.`
    );
    const canonicalPath = `/custom-cakes/${slug}`;
    const imageUrl = cake.image_url ? toAbsoluteUrl(cake.image_url) : undefined;

    return {
        title,
        description,
        alternates: { canonical: canonicalPath },
        openGraph: {
            type: 'website',
            title: `${title} | ${SITE_NAME}`,
            description,
            url: toAbsoluteUrl(canonicalPath),
            ...(imageUrl ? { images: [{ url: imageUrl, alt: cake.name }] } : {}),
        },
        twitter: {
            card: 'summary_large_image',
            title: `${title} | ${SITE_NAME}`,
            description,
            ...(imageUrl ? { images: [imageUrl] } : {}),
        },
    };
}

export default async function CustomCakeMobilePage({ params }: CustomCakePageProps) {
    const { slug } = await params;
    const cake = await fetchPublicProductBySlug(slug, 'cake');

    const breadcrumbData = buildBreadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Custom Cakes', path: '/custom-cakes' },
        { name: cake?.name ?? 'Custom Cake', path: `/custom-cakes/${slug}` },
    ]);

    const productJsonLd: Record<string, unknown> | null = cake
        ? {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: cake.name,
              description: formatSeoDescription(
                  cake.description,
                  `Custom celebration cake inspired by ${cake.name}, made to order by Sugar & Icing in Brickfields, Kuala Lumpur.`
              ),
              sku: cake.id,
              ...(cake.image_url ? { image: [toAbsoluteUrl(cake.image_url)] } : {}),
              brand: {
                  '@type': 'Brand',
                  name: SITE_NAME,
              },
              offers: {
                  '@type': 'Offer',
                  url: toAbsoluteUrl(`/custom-cakes/${slug}`),
                  priceCurrency: 'MYR',
                  price: cake.base_price.toFixed(2),
                  availability: cake.is_available
                      ? 'https://schema.org/InStock'
                      : 'https://schema.org/OutOfStock',
                  seller: {
                      '@type': 'Organization',
                      name: SITE_NAME,
                  },
              },
          }
        : null;

    return (
        <>
            <JsonLd data={breadcrumbData} />
            {productJsonLd && <JsonLd data={productJsonLd} />}
            <CustomCakeDetailClient />
        </>
    );
}
