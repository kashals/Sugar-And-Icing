'use client';

import { useEffect, useRef } from 'react';
import { useParams, notFound, useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useProductDetails } from '@/hooks/useProductDetails';
import { trackViewItem } from '@/lib/analytics';
import { ProductSkeleton } from '@/app/components/skeletons/ProductSkeleton';
import ProductGallery from './ProductGallery';
import ProductInfo from './ProductInfo';
import AddToCartForm from './AddToCartForm';
import ProductReviews from './ProductReviews';

export default function ProductPageClient() {
    const params = useParams();
    const slug = params.slug as string;

    const { product, options, reviews, loading } = useProductDetails(slug);
    const router = useRouter();
    const trackedIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!product || window.innerWidth >= 1024) return;
        if (trackedIdRef.current === product.id) return;
        trackedIdRef.current = product.id;
        trackViewItem({
            item_id: product.id,
            item_name: product.name,
            item_category: product.product_type,
            price: Number(product.base_price) || 0,
        });
    }, [product]);

    useEffect(() => {
        if (product && window.innerWidth >= 1024) {
            router.replace(`/other-treats?product_id=${product.id}`);
        }

        const handleResize = () => {
            if (product && window.innerWidth >= 1024) {
                router.replace(`/other-treats?product_id=${product.id}`);
            }
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [product, router]);

    if (loading) {
        return (
            <div className="min-h-screen bg-white md:pt-28">
                <div className="sticky top-0 z-10 bg-white border-b border-gray-200 px-4 py-3 md:hidden">
                    <Link href="/other-treats" className="inline-flex items-center gap-2 text-sai-charcoal">
                        <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                        <span className="font-medium">Back</span>
                    </Link>
                </div>
                <div className="max-w-4xl mx-auto p-4 pb-8">
                    <ProductSkeleton />
                </div>
            </div>
        );
    }

    if (!product) {
        notFound();
    }

    const images = [
        product.image_url,
        ...(product.gallery_images ?? []),
    ].filter((u): u is string => Boolean(u));

    return (
        <div className="min-h-screen bg-canvas">
            <div className="sticky top-0 z-10 bg-surface/95 backdrop-blur-md border-b border-hairline px-5 h-14 flex items-center md:hidden">
                <Link href="/other-treats" className="inline-flex items-center gap-2 text-sm font-medium text-ink">
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                </Link>
            </div>

            <div className="max-w-4xl mx-auto px-5 py-6 pb-32 md:py-10 md:pb-12">
                <ProductGallery images={images} productName={product.name} />

                <div className="space-y-4">
                    <ProductInfo product={product} />

                    <ProductReviews reviews={reviews} product={product} />

                    <AddToCartForm product={product} options={options} />
                </div>
            </div>
        </div>
    );
}
