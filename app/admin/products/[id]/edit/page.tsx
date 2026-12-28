import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { uuidSchema } from '@/lib/validations';
import { AdminPageHeader } from '@/app/admin/_components/AdminPageHeader';
import type { Product } from '@/types';
import { getCategories, getProductOptionCounts } from '../../_actions';
import { ProductEditorClient } from '../../_components/ProductEditorClient';

export const metadata = {
    title: 'Edit Product - Admin',
};

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
    await requireAdminPage();
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) {
        notFound();
    }
    const supabase = await createClient();

    const [{ data: product, error }, categories, optionCounts] = await Promise.all([
        supabase.from('products').select('*').eq('id', id).single(),
        getCategories(),
        getProductOptionCounts(),
    ]);

    if (error || !product) {
        notFound();
    }

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <AdminPageHeader
                title="Edit product"
                subtitle={product.name}
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Products', href: '/admin/products' },
                    { label: product.name },
                ]}
            />

            <ProductEditorClient
                initialProduct={product as unknown as Product}
                initialCategories={categories}
                initialOptionCounts={optionCounts}
            />
        </div>
    );
}
