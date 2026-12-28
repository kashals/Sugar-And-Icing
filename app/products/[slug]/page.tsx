import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import { generateProductSlug } from '@/lib/slugify';
import {
    SITE_NAME,
    fetchPublicProductBySlug,
    formatSeoDescription,
    toAbsoluteUrl,
    truncateText,
} from '@/lib/site';
import ProductPageClient from './_components/ProductPageClient';

export const revalidate = 60;

interface ProductPageProps {
    params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
    const { slug } = await params;
    const product = await fetchPublicProductBySlug(slug, 'treat');

    if (!product) {
        return {
            title: 'Treat Not Found',
            robots: { index: false, follow: false },
        };
    }

    const canonicalSlug = generateProductSlug({ id: product.id, name: product.name });
    const title = truncateText(product.name, 42);
    const description = formatSeoDescription(
        product.description,
        `Order ${product.name} fresh from Sugar & Icing in Brickfields, Kuala Lumpur for studio pickup or postcode 50470 delivery.`
    );
    const canonicalPath = `/products/${canonicalSlug}`;
    const imageUrl = product.image_url ? toAbsoluteUrl(product.image_url) : undefined;

    return {
        title,
        description,
        alternates: { canonical: canonicalPath },
        openGraph: {
            type: 'website',
            title: `${title} | ${SITE_NAME}`,
            description,
            url: toAbsoluteUrl(canonicalPath),
            ...(imageUrl ? { images: [{ url: imageUrl, alt: product.name }] } : {}),
        },
        twitter: {
            card: 'summary_large_image',
            title: `${title} | ${SITE_NAME}`,
            description,
            ...(imageUrl ? { images: [imageUrl] } : {}),
        },
    };
}

export default async function ProductPage({ params }: ProductPageProps) {
    const { slug } = await params;
    const product = await fetchPublicProductBySlug(slug, 'treat');
    if (!product) {
        notFound();
    }

    const canonicalSlug = generateProductSlug({ id: product.id, name: product.name });
    const canonicalPath = `/products/${canonicalSlug}`;

    const breadcrumbData = buildBreadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Other Treats', path: '/other-treats' },
        { name: product.name, path: canonicalPath },
    ]);

    const productJsonLd: Record<string, unknown> = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: product.name,
        description: formatSeoDescription(
            product.description,
            `Small-batch ${product.name} baked to order by Sugar & Icing in Brickfields, Kuala Lumpur.`
        ),
        sku: product.id,
        ...(product.image_url ? { image: [toAbsoluteUrl(product.image_url)] } : {}),
        brand: {
            '@type': 'Brand',
            name: SITE_NAME,
        },
        offers: {
            '@type': 'Offer',
            url: toAbsoluteUrl(canonicalPath),
            priceCurrency: 'MYR',
            price: product.base_price.toFixed(2),
            availability: product.is_available
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
            seller: {
                '@type': 'Organization',
                name: SITE_NAME,
            },
        },
        ...(product.averageRating !== null && product.reviewCount > 0
            ? {
                  aggregateRating: {
                      '@type': 'AggregateRating',
                      ratingValue: product.averageRating,
                      reviewCount: product.reviewCount,
                  },
              }
            : {}),
    };

    return (
        <>
            <JsonLd data={breadcrumbData} />
            <JsonLd data={productJsonLd} />
            <ProductPageClient />
        </>
    );
}
