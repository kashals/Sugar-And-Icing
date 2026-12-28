import Link from 'next/link';
import { Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { buttonClass } from '@/app/components/ui/Button';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import { InventoryClient, InventoryProductRow } from './_components/InventoryClient';

export const metadata = {
    title: 'Inventory - Admin',
};

export default async function AdminInventoryPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const { data: rows } = await supabase
        .from('products')
        .select('id, name, product_type, image_url, base_price, stock_quantity, min_notice_days, is_available, categories(name)')
        .order('stock_quantity', { ascending: true, nullsFirst: false })
        .order('name', { ascending: true });

    const initialProducts: InventoryProductRow[] = (rows ?? []).map((row) => {
        const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
        return {
            id: row.id,
            name: row.name,
            product_type: row.product_type ?? 'other',
            category_name: cat?.name ?? 'Uncategorized',
            image_url: row.image_url,
            base_price: Number(row.base_price) || 0,
            stock_quantity: row.stock_quantity,
            min_notice_days: row.min_notice_days ?? 0,
            is_available: Boolean(row.is_available),
        };
    });

    return (
        <div className="max-w-7xl mx-auto space-y-5">
            <AdminPageHeader
                title="Inventory"
                subtitle="Adjust stock counts, lead times, and storefront availability."
                breadcrumbs={[
                    { label: 'Dashboard', href: '/admin' },
                    { label: 'Inventory' },
                ]}
                actions={
                    <Link
                        href="/admin/products/new"
                        className={buttonClass({ variant: 'dark', size: 'md' })}
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" />
                        Add product
                    </Link>
                }
            />

            <InventoryClient initialProducts={initialProducts} />
        </div>
    );
}
