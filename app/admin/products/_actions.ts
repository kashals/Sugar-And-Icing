'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import { getAllowedStorageOrigin } from '@/lib/config';
import {
    categorySchema,
    productFormSchema,
    productOptionSchema,
    uuidSchema,
} from '@/lib/validations';

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 1000;
const MAX_SIZE_VARIANT_LENGTH = 50;
const MAX_TAG_LENGTH = 30;
const MAX_TAGS_COUNT = 10;
const MAX_GALLERY_COUNT = 5;

function sanitizeText(input: string | null | undefined, maxLength: number): string {
    if (!input) return '';
    return input
        .trim()
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .slice(0, maxLength);
}

function isAllowedImageUrl(url: string): boolean {
    try {
        const parsed = new URL(url);
        if (parsed.protocol !== 'https:') return false;
        const allowedOrigin = getAllowedStorageOrigin();
        if (allowedOrigin && parsed.origin !== allowedOrigin) {
            return false;
        }
        return parsed.pathname.includes('/storage/v1/object/public/');
    } catch {
        return false;
    }
}

function extractStoragePath(url: string): string | null {
    const marker = '/storage/v1/object/public/product-images/';
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    const rawPath = url.substring(idx + marker.length);
    if (!rawPath || rawPath.includes('..') || rawPath.startsWith('/')) return null;
    return rawPath;
}

function revalidateProductPaths() {
    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/other-treats');
    revalidatePath('/custom-cakes');
}

function parseProductFormData(formData: FormData) {
    const name = sanitizeText(formData.get('name') as string | null, MAX_NAME_LENGTH);
    const description = sanitizeText(formData.get('description') as string | null, MAX_DESCRIPTION_LENGTH);
    const sizeVariantRaw = sanitizeText(formData.get('size_variant') as string | null, MAX_SIZE_VARIANT_LENGTH);

    const imageUrlRaw = String(formData.get('image_url') ?? '').trim();
    const galleryRaw = String(formData.get('gallery_images') ?? '');
    const galleryList = galleryRaw
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean)
        .slice(0, MAX_GALLERY_COUNT);

    if (imageUrlRaw && !isAllowedImageUrl(imageUrlRaw)) {
        return { error: 'Main image URL must be a valid Supabase storage image URL.' as const };
    }
    for (const url of galleryList) {
        if (!isAllowedImageUrl(url)) {
            return { error: 'Gallery image URLs must be valid Supabase storage image URLs.' as const };
        }
    }

    const basePriceRaw = Number(formData.get('base_price') ?? 0);
    const premiumPriceStr = String(formData.get('premium_price') ?? '').trim();
    const premiumPrice = premiumPriceStr ? Number(premiumPriceStr) : null;

    const categoryIdRaw = String(formData.get('category_id') ?? '').trim();
    const productTypeRaw = String(formData.get('product_type') ?? '').trim().toLowerCase().replace(/\s+/g, '_');

    const tagsRaw = String(formData.get('tags') ?? '');
    const tags = tagsRaw
        ? tagsRaw
              .split(',')
              .map((t) => sanitizeText(t, MAX_TAG_LENGTH))
              .filter(Boolean)
              .slice(0, MAX_TAGS_COUNT)
        : [];

    const isAvailable = formData.get('is_available') === 'on';
    const customizable = formData.get('customizable') === 'on';

    const minNoticeStr = String(formData.get('min_notice_days') ?? '').trim();
    const minNoticeDays = minNoticeStr ? Math.max(0, Math.min(365, parseInt(minNoticeStr, 10) || 0)) : 0;

    const stockStr = String(formData.get('stock_quantity') ?? '').trim();
    const stockQuantity = stockStr !== '' ? Math.max(0, parseInt(stockStr, 10) || 0) : null;

    const parsed = productFormSchema.safeParse({
        name,
        description,
        size_variant: sizeVariantRaw || null,
        base_price: basePriceRaw,
        premium_price: premiumPrice,
        category_id: categoryIdRaw ? categoryIdRaw : null,
        product_type: productTypeRaw,
        image_url: imageUrlRaw || null,
        gallery_images: galleryList.length > 0 ? galleryList : null,
        tags: tags.length > 0 ? tags : null,
        is_available: isAvailable,
        customizable,
        min_notice_days: minNoticeDays,
        stock_quantity: stockQuantity,
    });

    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid product input.' };
    }

    return { data: parsed.data };
}

async function resolveCustomCakeCategoryId(): Promise<string | null> {
    const admin = createAdminClient();
    const { data } = await admin
        .from('categories')
        .select('id, name')
        .ilike('name', '%custom cake%')
        .limit(1)
        .maybeSingle();
    return data?.id ?? null;
}

export async function getCategories() {
    await requireAdminAction();
    const admin = createAdminClient();
    const { data, error } = await admin
        .from('categories')
        .select('id, name, description, display_order')
        .order('display_order')
        .order('name');

    if (error) {
        console.error('Error fetching categories:', error.message);
        return [];
    }
    return data ?? [];
}

export async function createCategory(name: string) {
    await requireAdminAction();
    const parsed = categorySchema.safeParse({ name: sanitizeText(name, 50) });
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Category name is required.' };
    }

    const admin = createAdminClient();
    const { data, error } = await admin
        .from('categories')
        .insert({ name: parsed.data.name })
        .select('id, name, description, display_order')
        .single();

    if (error) {
        if (error.code === '23505') {
            return { error: 'A category with that name already exists.' };
        }
        console.error('Error creating category:', error.message);
        return { error: 'Unable to create category.' };
    }

    revalidateProductPaths();
    return { data };
}

export async function createProduct(formData: FormData) {
    await requireAdminAction();
    const parsed = parseProductFormData(formData);
    if ('error' in parsed) {
        return { error: parsed.error };
    }

    const payload = { ...parsed.data };
    if (payload.product_type === 'cake' && !payload.category_id) {
        payload.category_id = await resolveCustomCakeCategoryId();
    }

    const admin = createAdminClient();
    const { error } = await admin.from('products').insert(payload);

    if (error) {
        console.error('Error creating product:', error.message);
        return { error: 'Unable to create product. Check all required fields and try again.' };
    }

    revalidateProductPaths();
    redirect('/admin/products');
}

export async function updateProduct(id: string, formData: FormData) {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(id);
    if (!validId.success) {
        return { error: 'Invalid product identifier.' };
    }

    const parsed = parseProductFormData(formData);
    if ('error' in parsed) {
        return { error: parsed.error };
    }

    const payload = { ...parsed.data };
    if (payload.product_type === 'cake' && !payload.category_id) {
        payload.category_id = await resolveCustomCakeCategoryId();
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', validId.data);

    if (error) {
        console.error('Error updating product:', error.message);
        return { error: 'Unable to update product. Check all required fields and try again.' };
    }

    revalidateProductPaths();
    redirect('/admin/products');
}

export async function deleteProduct(id: string): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(id);
    if (!validId.success) {
        return { error: 'Invalid product identifier.' };
    }

    const admin = createAdminClient();
    const { data: product } = await admin
        .from('products')
        .select('image_url, gallery_images')
        .eq('id', validId.data)
        .single();

    const { error } = await admin.from('products').delete().eq('id', validId.data);

    if (error) {
        if (error.code === '23503') {
            return {
                error: 'Cannot delete this product because it is referenced by existing orders or reviews. Mark it unavailable instead.',
            };
        }
        console.error('Error deleting product:', error.message);
        return { error: 'Unable to delete product.' };
    }

    if (product) {
        const filesToDelete: string[] = [];
        if (product.image_url) {
            const p = extractStoragePath(product.image_url);
            if (p) filesToDelete.push(p);
        }
        if (Array.isArray(product.gallery_images)) {
            for (const url of product.gallery_images) {
                const p = extractStoragePath(url);
                if (p) filesToDelete.push(p);
            }
        }
        if (filesToDelete.length > 0) {
            await admin.storage.from('product-images').remove(filesToDelete);
        }
    }

    revalidateProductPaths();
    return { success: true };
}

export async function toggleProductAvailability(
    id: string,
    isAvailable: boolean
): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(id);
    if (!validId.success) {
        return { error: 'Invalid product identifier.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({ is_available: isAvailable, updated_at: new Date().toISOString() })
        .eq('id', validId.data);

    if (error) {
        console.error('Error updating availability:', error.message);
        return { error: 'Unable to update product availability.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function bulkUpdateProductAvailability(
    ids: string[],
    isAvailable: boolean
): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();
    const parsedIds = z.array(z.string().uuid()).min(1).max(100).safeParse(ids);
    if (!parsedIds.success) {
        return { error: 'Select at least one valid product.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({ is_available: isAvailable, updated_at: new Date().toISOString() })
        .in('id', parsedIds.data);

    if (error) {
        console.error('Bulk availability update failed:', error.message);
        return { error: 'Unable to update selected products.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function deleteUploadedProductImage(url: string): Promise<void> {
    await requireAdminAction();
    const path = extractStoragePath(url);
    if (!path) return;
    const admin = createAdminClient();
    await admin.storage.from('product-images').remove([path]);
}

export async function getProductOptions(productType: string) {
    await requireAdminAction();
    const cleanType = productType.trim().toLowerCase();
    if (!cleanType) return [];

    const admin = createAdminClient();
    const { data, error } = await admin
        .from('product_options')
        .select('id, product_type, option_category, option_name, is_premium, price_modifier, description')
        .eq('product_type', cleanType)
        .order('option_category')
        .order('option_name');

    if (error) {
        console.error('Error fetching product options:', error.message);
        return [];
    }

    return data ?? [];
}

export async function addProductOption(
    productType: string,
    category: string,
    name: string,
    priceModifier: number,
    isPremium: boolean,
    description?: string
) {
    await requireAdminAction();
    const parsed = productOptionSchema.safeParse({
        product_type: productType.trim().toLowerCase().replace(/\s+/g, '_'),
        option_category: category,
        option_name: sanitizeText(name, 60),
        price_modifier: Number.isFinite(priceModifier) ? priceModifier : 0,
        is_premium: isPremium,
        description: description ? sanitizeText(description, 200) : null,
    });

    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid option data.' };
    }

    const admin = createAdminClient();
    const { error } = await admin.from('product_options').insert(parsed.data);

    if (error) {
        console.error('Error adding product option:', error.message);
        return { error: 'Unable to add customization option.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function updateProductOption(
    optionId: string,
    name: string,
    priceModifier: number,
    isPremium: boolean,
    description?: string
) {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(optionId);
    if (!validId.success) {
        return { error: 'Invalid option identifier.' };
    }

    const sanitizedName = sanitizeText(name, 60);
    if (!sanitizedName) return { error: 'Option name is required.' };
    const safePrice = Number.isFinite(priceModifier) ? Math.max(0, Math.min(10000, priceModifier)) : 0;

    const admin = createAdminClient();
    const { error } = await admin
        .from('product_options')
        .update({
            option_name: sanitizedName,
            price_modifier: safePrice,
            is_premium: isPremium,
            description: description ? sanitizeText(description, 200) : null,
        })
        .eq('id', validId.data);

    if (error) {
        console.error('Error updating product option:', error.message);
        return { error: 'Unable to update customization option.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function deleteProductOption(optionId: string) {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(optionId);
    if (!validId.success) {
        return { error: 'Invalid option identifier.' };
    }

    const admin = createAdminClient();
    const { error } = await admin.from('product_options').delete().eq('id', validId.data);

    if (error) {
        console.error('Error deleting product option:', error.message);
        return { error: 'Unable to delete customization option.' };
    }

    revalidateProductPaths();
    return { success: true };
}
