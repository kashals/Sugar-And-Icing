import type { Metadata } from 'next';
import { createPublicClient } from '@/lib/supabase/public';
import type { Product } from '@/hooks/useProductFilters';
import { JsonLd, buildBreadcrumbJsonLd } from '@/app/components/JsonLd';
import CustomCakesClient from './_components/CustomCakesClient';

export const revalidate = 60;

export const metadata: Metadata = {
    title: 'Custom Cakes',
    description:
        'Explore custom celebration cake designs and estimate pricing for birthdays, weddings, and events in Brickfields, Kuala Lumpur. Request a quote online.',
    alternates: { canonical: '/custom-cakes' },
};

export default async function CustomCakesPage() {
    const supabase = createPublicClient();

    const [cakesRes, optionsRes, settingsRes] = await Promise.all([
        supabase
            .from('products')
            .select('id, name, base_price, description, image_url, is_available, tags, product_type')
            .eq('product_type', 'cake')
            .eq('is_available', true)
            .order('created_at', { ascending: false }),
        supabase
            .from('product_options')
            .select('id, option_category, option_name, is_premium, price_modifier, description')
            .eq('product_type', 'cake')
            .order('option_name'),
        supabase
            .from('store_settings')
            .select('whatsapp_number')
            .eq('id', 1)
            .maybeSingle(),
    ]);

    const initialCakes: Product[] = (cakesRes.data ?? []).map((row) => ({
        id: row.id,
        name: row.name,
        base_price: Number(row.base_price) || 0,
        description: row.description,
        image_url: row.image_url,
        is_available: row.is_available,
        tags: row.tags,
        product_type: row.product_type,
    }));

    return (
        <>
            <JsonLd
                data={buildBreadcrumbJsonLd([
                    { name: 'Home', path: '/' },
                    { name: 'Custom Cakes', path: '/custom-cakes' },
                ])}
            />
            <CustomCakesClient
                initialCakes={initialCakes}
                initialOptions={optionsRes.data ?? []}
                initialWhatsapp={settingsRes.data?.whatsapp_number ?? '60108091351'}
            />
        </>
    );
}
