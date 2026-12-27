import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { ProductEditorClient } from '../_components/ProductEditorClient';

export const metadata = {
    title: 'Add New Product - Admin',
};

export default async function AddNewProductPage() {
    await requireAdminPage();

    return (
        <div className="flex-1 overflow-y-auto bg-[#fafafa]">
            <div className="max-w-[1600px] mx-auto p-4 md:p-8 space-y-8">
                {/* Header section */}
                <div className="flex flex-col gap-2">
                    <h1 className="text-[28px] md:text-[32px] font-extrabold tracking-tight text-sai-charcoal font-display">
                        Add New Product
                    </h1>
                    <div className="flex items-center text-sm font-medium text-neutral-400">
                        <Link href="/admin" className="hover:text-sai-charcoal transition-colors">Home</Link>
                        <ChevronRight className="h-4 w-4 mx-1" />
                        <Link href="/admin/products" className="hover:text-sai-charcoal transition-colors">Products</Link>
                        <ChevronRight className="h-4 w-4 mx-1" />
                        <span className="text-pink-400">New Product</span>
                    </div>
                </div>

                {/* Divider */}
                <div className="w-full border-b-2 border-dashed border-neutral-100"></div>

                {/* Reuse the same form as edit page, just without a product prop */}
                <div className="mt-8">
                    <ProductEditorClient />
                </div>
            </div>
        </div>
    );
}
