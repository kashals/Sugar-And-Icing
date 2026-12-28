import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Product } from '@/types';

export interface ProductOption {
    id: string;
    product_type: string;
    option_category: string;
    option_name: string;
    is_premium: boolean | null;
    price_modifier: number | null;
    description?: string | null;
}

export interface ProductReview {
    id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    author_name: string;
    is_anonymous?: boolean;
    images?: string[] | null;
}

export type Review = ProductReview;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useProductDetails(slug: string) {
    const supabase = createClient();
    const [product, setProduct] = useState<Product | null>(null);
    const [options, setOptions] = useState<ProductOption[]>([]);
    const [reviews, setReviews] = useState<ProductReview[]>([]);
    const [loading, setLoading] = useState(true);

    const parts = slug?.split('-') ?? [];
    const candidateId = parts.length >= 5 ? parts.slice(-5).join('-') : '';
    const productId = UUID_REGEX.test(candidateId) ? candidateId : '';

    const fetchProductDetails = useCallback(async (pid: string) => {
        setLoading(true);
        try {
            const { data: productData, error: productError } = await supabase
                .from('products')
                .select('id, name, description, base_price, premium_price, product_type, category_id, image_url, gallery_images, tags, size_variant, customizable, is_available, stock_quantity, min_notice_days, average_rating, review_count, times_sold, created_at, updated_at')
                .eq('id', pid)
                .eq('is_available', true)
                .single();

            if (productError || !productData) {
                setProduct(null);
                setOptions([]);
                setReviews([]);
                return;
            }

            setProduct(productData as unknown as Product);

            const [optionsRes, reviewsRes] = await Promise.all([
                productData.customizable
                    ? supabase
                          .from('product_options')
                          .select('id, product_type, option_category, option_name, is_premium, price_modifier, description')
                          .eq('product_type', productData.product_type)
                    : Promise.resolve({ data: [] as ProductOption[] }),
                supabase.rpc('get_public_product_reviews', {
                    p_product_id: pid,
                    p_limit: 5,
                    p_offset: 0,
                }),
            ]);

            setOptions((optionsRes.data ?? []) as ProductOption[]);

            if (reviewsRes.data) {
                const normalized: ProductReview[] = reviewsRes.data.map((row) => ({
                    id: row.id,
                    rating: row.rating,
                    comment: row.comment,
                    created_at: row.created_at ?? '',
                    author_name: row.author_name || 'Customer',
                    is_anonymous: row.is_anonymous,
                    images: row.images,
                }));
                setReviews(normalized);
            } else {
                setReviews([]);
            }
        } catch (error) {
            console.error('Error fetching product:', error instanceof Error ? error.message : 'unknown');
            setProduct(null);
        } finally {
            setLoading(false);
        }
    }, [supabase]);

    useEffect(() => {
        if (!productId) {
            setProduct(null);
            setLoading(false);
            return;
        }
        void fetchProductDetails(productId);
    }, [productId, fetchProductDetails]);

    useEffect(() => {
        if (!product?.id) return;
        const pid = product.id;
        let active = true;
        void (async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (!active || !user) return;
            const { trackProductView } = await import('@/lib/services/recentlyViewedService');
            await trackProductView(user.id, pid);
        })().catch(() => {});
        return () => {
            active = false;
        };
    }, [product?.id, supabase]);

    return { product, options, reviews, loading };
}
