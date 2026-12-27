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
    profiles?: {
        first_name: string | null;
        username?: string | null;
    } | null;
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
                .select('*')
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

            if (productData.customizable) {
                const { data: optionsData } = await supabase
                    .from('product_options')
                    .select('id, product_type, option_category, option_name, is_premium, price_modifier, description')
                    .eq('product_type', productData.product_type);

                setOptions((optionsData ?? []) as ProductOption[]);
            } else {
                setOptions([]);
            }

            const { data: reviewsData } = await supabase
                .from('reviews')
                .select('id, rating, comment, created_at, profiles(first_name, username)')
                .eq('product_id', pid)
                .order('created_at', { ascending: false })
                .limit(5);

            if (reviewsData) {
                const normalized: ProductReview[] = reviewsData.map((row) => ({
                    id: row.id,
                    rating: row.rating,
                    comment: row.comment,
                    created_at: row.created_at ?? '',
                    profiles: Array.isArray(row.profiles) ? (row.profiles[0] ?? null) : (row.profiles ?? null),
                }));
                setReviews(normalized);
            }

            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                const { trackProductView } = await import('@/lib/services/recentlyViewedService');
                await trackProductView(user.id, pid);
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

    return { product, options, reviews, loading };
}
