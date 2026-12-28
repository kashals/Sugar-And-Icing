import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminPageHeader } from '../_components/AdminPageHeader';
import { listProductDrafts } from './_actions';
import { ProductDraftsStrip } from './_components/ProductDraftsStrip';
import { ProductsInteractiveTable, type ProductRow } from './_components/ProductsInteractiveTable';

export const metadata = {
    title: 'Products Management - Admin',
};

export default async function AdminProductsPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const [{ data: products, error }, drafts] = await Promise.all([
        supabase
            .from('admin_products_view')
            .select('*')
            .order('created_at', { ascending: false }),
        listProductDrafts(),
    ]);

    if (error) {
        console.error('Failed to fetch admin products:', error.message);
    }

    const rows: ProductRow[] = (products ?? [])
        .map((p) => ({
            id: p.id ?? '',
            name: p.name ?? 'Untitled Product',
            base_price: Number(p.base_price ?? 0),
            image_url: p.image_url,
            stock_quantity: p.stock_quantity,
            times_sold: p.times_sold,
            is_available: p.is_available,
            product_type: p.product_type ?? 'other',
            created_at: p.created_at,
            category_name: p.category_name,
        }))
        .filter((p) => Boolean(p.id));

    return (
        <div className="max-w-7xl mx-auto space-y-5">
            <AdminPageHeader
                title="Products"
                subtitle="Manage catalog items, pricing, availability, and custom cake listings."
                breadcrumbs={[
                    { label: 'Dashboard', href: '/admin' },
                    { label: 'Products' },
                ]}
            />

            <ProductDraftsStrip initialDrafts={drafts} />

            {error ? (
                <div className="p-4 rounded-xl bg-[#FDF1F0] border border-[#F0CBC6] text-sm text-[#9A2C20]">
                    Unable to load products right now. Refresh the page to try again.
                </div>
            ) : (
                <ProductsInteractiveTable products={rows} />
            )}
        </div>
    );
}
