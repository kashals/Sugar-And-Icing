import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { AdminPageHeader } from '@/app/admin/_components/AdminPageHeader';
import { getCategories, getProductDraft, getProductOptionCounts } from '../_actions';
import { ProductEditorClient } from '../_components/ProductEditorClient';

export const metadata = {
    title: 'Add Product - Admin',
};

export default async function AddNewProductPage({
    searchParams,
}: {
    searchParams: Promise<{ draft?: string }>;
}) {
    await requireAdminPage();
    const { draft } = await searchParams;

    const [categories, optionCounts, initialDraft] = await Promise.all([
        getCategories(),
        getProductOptionCounts(),
        draft ? getProductDraft(draft) : Promise.resolve(null),
    ]);

    return (
        <div className="max-w-7xl mx-auto space-y-6">
            <AdminPageHeader
                title={initialDraft ? 'Continue draft' : 'Add product'}
                subtitle={
                    initialDraft
                        ? `Resuming "${initialDraft.title}". Changes save automatically to drafts until you publish.`
                        : 'Add a new treat or custom cake to your menu.'
                }
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Products', href: '/admin/products' },
                    { label: initialDraft ? 'Draft' : 'New product' },
                ]}
            />

            <ProductEditorClient
                initialDraft={initialDraft}
                initialCategories={categories}
                initialOptionCounts={optionCounts}
            />
        </div>
    );
}
