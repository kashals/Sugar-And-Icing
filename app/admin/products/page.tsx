import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { ProductsInteractiveTable, type ProductRow } from './_components/ProductsInteractiveTable';

export const metadata = {
    title: 'Products Management - Admin',
};

export default async function AdminProductsPage() {
    await requireAdminPage();
    const supabase = await createClient();

    const { data: products, error } = await supabase
        .from('admin_products_view')
        .select('*')
        .order('created_at', { ascending: false });

    if (error) {
        console.error('Failed to fetch admin products:', error.message);
    }

    const rows: ProductRow[] = (products ?? []).map((p) => ({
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
    })).filter((p) => Boolean(p.id));

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <div className="border-b border-neutral-200 pb-5">
                <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Products Management</h1>
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 mt-1 text-sm font-medium text-neutral-500">
                    <Link href="/admin" className="hover:text-sai-charcoal transition-colors">Dashboard</Link>
                    <span className="text-neutral-300" aria-hidden="true">/</span>
                    <span className="text-sai-pink-dark">Products</span>
                </nav>
            </div>

            {error ? (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                    Unable to load products right now. Refresh the page to try again.
                </div>
            ) : (
                <ProductsInteractiveTable products={rows} />
            )}
        </div>
    );
}
