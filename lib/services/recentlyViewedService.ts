import { createClient } from '@/lib/supabase/client';

const supabase = createClient();

export interface RecentlyViewedProduct {
    id: string;
    user_id: string;
    product_id: string;
    viewed_at: string;
    products: {
        id: string;
        name: string;
        image_url: string;
        base_price: number;
    } | null;
}

export async function trackProductView(userId: string, productId: string): Promise<void> {
    try {
        const { error: upsertError } = await supabase
            .from('recently_viewed')
            .upsert(
                {
                    user_id: userId,
                    product_id: productId,
                    viewed_at: new Date().toISOString(),
                },
                { onConflict: 'user_id,product_id' }
            );

        if (upsertError) {
            console.error('Failed to track product view:', upsertError.message);
            return;
        }

        const { data: allViewed, error: fetchError } = await supabase
            .from('recently_viewed')
            .select('id')
            .eq('user_id', userId)
            .order('viewed_at', { ascending: false });

        if (fetchError || !allViewed || allViewed.length <= 10) {
            return;
        }

        const toDelete = allViewed.slice(10).map((item) => item.id);
        const { error: deleteError } = await supabase
            .from('recently_viewed')
            .delete()
            .in('id', toDelete);

        if (deleteError) {
            console.error('Failed to trim recently viewed items:', deleteError.message);
        }
    } catch (error) {
        console.error('Error tracking product view:', error instanceof Error ? error.message : 'unknown');
    }
}

export async function getRecentlyViewed(
    userId: string,
    limit = 10
): Promise<RecentlyViewedProduct[]> {
    try {
        const { data, error } = await supabase
            .from('recently_viewed')
            .select(`
                id,
                user_id,
                product_id,
                viewed_at,
                products (
                    id,
                    name,
                    image_url,
                    base_price
                )
            `)
            .eq('user_id', userId)
            .order('viewed_at', { ascending: false })
            .limit(limit);

        if (error || !data) {
            return [];
        }

        const results: RecentlyViewedProduct[] = [];
        for (const item of data) {
            const product = Array.isArray(item.products) ? item.products[0] : item.products;
            if (!product || !item.user_id || !item.product_id) continue;
            results.push({
                id: item.id,
                user_id: item.user_id,
                product_id: item.product_id,
                viewed_at: item.viewed_at ?? new Date().toISOString(),
                products: {
                    id: product.id,
                    name: product.name,
                    image_url: product.image_url ?? '',
                    base_price: Number(product.base_price) || 0,
                },
            });
        }
        return results;
    } catch {
        return [];
    }
}
