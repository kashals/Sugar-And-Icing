import type { MetadataRoute } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import { generateProductSlug } from '@/lib/slugify';
import { toAbsoluteUrl } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const now = new Date();
    const staticRoutes: MetadataRoute.Sitemap = [
        { url: toAbsoluteUrl('/'), lastModified: now, changeFrequency: 'daily', priority: 1 },
        { url: toAbsoluteUrl('/other-treats'), lastModified: now, changeFrequency: 'daily', priority: 0.9 },
        { url: toAbsoluteUrl('/custom-cakes'), lastModified: now, changeFrequency: 'weekly', priority: 0.9 },
        { url: toAbsoluteUrl('/delivery'), lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
        { url: toAbsoluteUrl('/refund-policy'), lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
        { url: toAbsoluteUrl('/privacy'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
        { url: toAbsoluteUrl('/terms'), lastModified: now, changeFrequency: 'yearly', priority: 0.3 },
        { url: toAbsoluteUrl('/data-deletion'), lastModified: now, changeFrequency: 'yearly', priority: 0.2 },
    ];

    try {
        const supabase = createPublicClient();
        const { data: products } = await supabase
            .from('products')
            .select('id, name, product_type, updated_at, created_at')
            .eq('is_available', true)
            .order('updated_at', { ascending: false });

        const productEntries: MetadataRoute.Sitemap = (products ?? []).map((product) => {
            const slug = generateProductSlug({ id: product.id, name: product.name });
            const isCake = product.product_type === 'cake';
            const updatedAt = product.updated_at ?? product.created_at;
            return {
                url: toAbsoluteUrl(isCake ? `/custom-cakes/${slug}` : `/products/${slug}`),
                lastModified: updatedAt ? new Date(updatedAt) : now,
                changeFrequency: 'weekly',
                priority: isCake ? 0.8 : 0.85,
            };
        });

        return [...staticRoutes, ...productEntries];
    } catch {
        return staticRoutes;
    }
}
