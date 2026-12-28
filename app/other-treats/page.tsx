import type { Metadata } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import type { Product } from '@/hooks/useProductFilters';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import OtherTreatsClient from './_components/OtherTreatsClient';

export const revalidate = 60;

export const metadata: Metadata = {
    title: 'Other Treats',
    description:
        'Order fresh cupcakes, fudgy brownies, fruitcakes, loaves, and seasonal small-batch bakes from Brickfields, Kuala Lumpur for pickup or 50470 delivery.',
    alternates: { canonical: '/other-treats' },
};

function formatCategoryLabel(rawType: string): string {
    return rawType
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
}

export default async function OtherTreatsPage() {
    const supabase = createPublicClient();
    const { data } = await supabase
        .from('products')
        .select('id, name, base_price, description, image_url, is_available, tags, product_type, categories(name)')
        .neq('product_type', 'cake')
        .eq('is_available', true)
        .order('created_at', { ascending: false });

    const labelToTypes: Record<string, Set<string>> = {};
    const initialProducts: Product[] = (data ?? []).map((row) => {
        const catObj = Array.isArray(row.categories) ? row.categories[0] : row.categories;
        const pType = row.product_type ?? 'other';
        const catLabel = catObj?.name?.trim() || formatCategoryLabel(pType);
        if (!labelToTypes[catLabel]) {
            labelToTypes[catLabel] = new Set();
        }
        labelToTypes[catLabel].add(pType);
        return {
            id: row.id,
            name: row.name,
            base_price: Number(row.base_price) || 0,
            description: row.description,
            image_url: row.image_url,
            is_available: row.is_available,
            tags: row.tags,
            product_type: pType,
            category_name: catLabel,
        };
    });

    const initialCategories = ['All', ...Object.keys(labelToTypes).sort((a, b) => a.localeCompare(b))];
    const initialCategoryMap: Record<string, string[]> = {};
    for (const [label, types] of Object.entries(labelToTypes)) {
        initialCategoryMap[label] = Array.from(types);
    }

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { name: 'Home', path: '/' },
                    { name: 'Other Treats', path: '/other-treats' },
                ])}
            />
            <OtherTreatsClient
                initialProducts={initialProducts}
                initialCategories={initialCategories}
                initialCategoryMap={initialCategoryMap}
            />
        </>
    );
}
