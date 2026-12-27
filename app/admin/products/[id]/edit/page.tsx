import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { Product } from '@/types';
import { ProductEditorClient } from '../../_components/ProductEditorClient';

export const metadata = {
    title: 'Edit Product - Admin',
};

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
    await requireAdminPage();
    const { id } = await params;
    const supabase = await createClient();

    const { data: product, error } = await supabase
        .from("products")
        .select("*")
        .eq("id", id)
        .single();

    if (error || !product) {
        notFound();
    }

    return (
        <div className="flex-1 overflow-y-auto bg-[#fafafa]">
            <div className="max-w-[1600px] mx-auto p-4 md:p-8 space-y-8">
                {/* Header section matching Orders Management */}
                <div className="flex flex-col gap-2">
                    <h1 className="text-[28px] md:text-[32px] font-extrabold tracking-tight text-sai-charcoal font-display">
                        Edit Product
                    </h1>
                    <div className="flex items-center text-sm font-medium text-neutral-400">
                        <Link href="/admin" className="hover:text-sai-charcoal transition-colors">Home</Link>
                        <ChevronRight className="h-4 w-4 mx-1" />
                        <Link href="/admin/products" className="hover:text-sai-charcoal transition-colors">Products</Link>
                        <ChevronRight className="h-4 w-4 mx-1" />
                        <span className="text-pink-400">{product.name}</span>
                    </div>
                </div>

                {/* Divider */}
                <div className="w-full border-b-2 border-dashed border-neutral-100"></div>

                {/* Form & Live Preview Container */}
                <div className="mt-8">
                    <ProductEditorClient initialProduct={product as unknown as Product} />
                </div>
            </div>
        </div>
    );
}
