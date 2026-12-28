'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdminAction } from '@/lib/auth/requireAdmin';
import {
    PRODUCT_LIMITS,
    sanitizePlainText,
    sanitizeTagInput,
} from '@/lib/input-guards';
import {
    extractProductStoragePath,
    isAllowedProductImageUrl,
    normalizeProductImageUrl,
    sanitizeDraftPayload,
} from '@/lib/product-media';
import {
    categorySchema,
    productDraftPayloadSchema,
    productFormSchema,
    productOptionSchema,
    productOptionUpdateSchema,
    productTypeSchema,
    uuidSchema,
    type ProductDraftPayload,
} from '@/lib/validations';
import type { Json } from '@/types/supabase';

export interface ProductDraftRecord {
    id: string;
    title: string;
    payload: ProductDraftPayload;
    created_at: string;
    updated_at: string;
}

async function isProductImageReferenced(
    admin: ReturnType<typeof createAdminClient>,
    url: string,
    excludeProductId?: string
): Promise<boolean> {
    const canonical = normalizeProductImageUrl(url);
    if (!canonical) return true;

    let mainQuery = admin.from('products').select('id').eq('image_url', canonical).limit(1);
    let galleryQuery = admin.from('products').select('id').contains('gallery_images', [canonical]).limit(1);

    if (excludeProductId) {
        mainQuery = mainQuery.neq('id', excludeProductId);
        galleryQuery = galleryQuery.neq('id', excludeProductId);
    }

    const [byMain, byGallery] = await Promise.all([mainQuery, galleryQuery]);
    if (byMain.error || byGallery.error) {
        console.error(
            'Image reference check failed:',
            byMain.error?.message ?? byGallery.error?.message
        );
        return true;
    }

    return Boolean((byMain.data?.length ?? 0) > 0 || (byGallery.data?.length ?? 0) > 0);
}

function revalidateProductPaths() {
    revalidatePath('/');
    revalidatePath('/admin/products');
    revalidatePath('/admin/inventory');
    revalidatePath('/admin');
    revalidatePath('/other-treats');
    revalidatePath('/custom-cakes');
}

function parseProductFormData(formData: FormData) {
    const name = sanitizePlainText(formData.get('name') as string | null, PRODUCT_LIMITS.NAME_MAX);
    const description = sanitizePlainText(
        formData.get('description') as string | null,
        PRODUCT_LIMITS.DESCRIPTION_MAX,
        { allowNewlines: true }
    );
    const sizeVariantRaw = sanitizePlainText(
        formData.get('size_variant') as string | null,
        PRODUCT_LIMITS.SIZE_VARIANT_MAX
    );

    const imageUrlRaw = String(formData.get('image_url') ?? '').trim();
    const galleryRaw = String(formData.get('gallery_images') ?? '');
    const galleryList = galleryRaw
        .split(',')
        .map((u) => u.trim())
        .filter(Boolean)
        .slice(0, PRODUCT_LIMITS.GALLERY_MAX);

    if (imageUrlRaw && !isAllowedProductImageUrl(imageUrlRaw)) {
        return { error: 'Main photo must be an uploaded product image.' as const };
    }
    for (const url of galleryList) {
        if (!isAllowedProductImageUrl(url)) {
            return { error: 'Gallery photos must be uploaded product images.' as const };
        }
    }

    const basePriceStr = String(formData.get('base_price') ?? '').trim();
    const basePriceRaw = basePriceStr === '' ? 0 : Number(basePriceStr);
    const premiumPriceStr = String(formData.get('premium_price') ?? '').trim();
    const premiumPrice = premiumPriceStr ? Number(premiumPriceStr) : null;

    if (
        !Number.isFinite(basePriceRaw) ||
        basePriceRaw < PRODUCT_LIMITS.PRICE_MIN ||
        basePriceRaw > PRODUCT_LIMITS.PRICE_MAX
    ) {
        return {
            error: `Price must be between RM 0 and RM ${PRODUCT_LIMITS.PRICE_MAX.toLocaleString()}.` as const,
        };
    }
    if (
        premiumPrice !== null &&
        (!Number.isFinite(premiumPrice) ||
            premiumPrice < PRODUCT_LIMITS.PRICE_MIN ||
            premiumPrice > PRODUCT_LIMITS.PRICE_MAX)
    ) {
        return {
            error: `Special price must be between RM 0 and RM ${PRODUCT_LIMITS.PRICE_MAX.toLocaleString()}.` as const,
        };
    }

    const categoryIdRaw = String(formData.get('category_id') ?? '').trim();
    const productTypeRaw = String(formData.get('product_type') ?? '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 50);

    const tagsRaw = String(formData.get('tags') ?? '');
    const tags = tagsRaw
        ? tagsRaw
              .split(',')
              .map((t) => sanitizeTagInput(t))
              .filter(Boolean)
              .slice(0, PRODUCT_LIMITS.TAGS_MAX)
        : [];

    const isAvailable = formData.get('is_available') === 'on';
    const customizable = formData.get('customizable') === 'on';

    const minNoticeStr = String(formData.get('min_notice_days') ?? '').trim();
    if (minNoticeStr !== '' && !/^\d+$/.test(minNoticeStr)) {
        return { error: 'Minimum notice must be a whole number of days.' as const };
    }
    const minNoticeDays = minNoticeStr ? Number.parseInt(minNoticeStr, 10) : 0;
    if (minNoticeDays < PRODUCT_LIMITS.MIN_NOTICE_MIN || minNoticeDays > PRODUCT_LIMITS.MIN_NOTICE_MAX) {
        return { error: `Minimum notice must be between 0 and ${PRODUCT_LIMITS.MIN_NOTICE_MAX} days.` as const };
    }

    const stockStr = String(formData.get('stock_quantity') ?? '').trim();
    let stockQuantity: number | null = null;
    if (stockStr !== '') {
        if (!/^\d+$/.test(stockStr)) {
            return { error: 'Stock quantity must be a whole number.' as const };
        }
        stockQuantity = Number.parseInt(stockStr, 10);
        if (stockQuantity < PRODUCT_LIMITS.STOCK_MIN || stockQuantity > PRODUCT_LIMITS.STOCK_MAX) {
            return {
                error: `Stock quantity must be between 0 and ${PRODUCT_LIMITS.STOCK_MAX.toLocaleString()}.` as const,
            };
        }
    }

    const parsed = productFormSchema.safeParse({
        name,
        description,
        size_variant: sizeVariantRaw || null,
        base_price: basePriceRaw,
        premium_price: premiumPrice,
        category_id: categoryIdRaw ? categoryIdRaw : null,
        product_type: productTypeRaw || 'other',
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
    if (typeof name !== 'string') {
        return { error: 'Category name is required.' };
    }
    const parsed = categorySchema.safeParse({
        name: sanitizePlainText(name, PRODUCT_LIMITS.CATEGORY_NAME_MAX),
    });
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

export async function listProductDrafts(): Promise<ProductDraftRecord[]> {
    const session = await requireAdminAction();
    const admin = createAdminClient();
    const { data, error } = await admin
        .from('product_drafts')
        .select('id, title, payload, created_at, updated_at')
        .eq('created_by', session.userId)
        .order('updated_at', { ascending: false })
        .limit(20);

    if (error || !data) {
        if (error) console.error('Error listing product drafts:', error.message);
        return [];
    }

    return data.map((row) => {
        const parsed = productDraftPayloadSchema.safeParse(row.payload);
        return {
            id: row.id,
            title: row.title || 'Untitled product',
            payload: parsed.success ? parsed.data : productDraftPayloadSchema.parse({}),
            created_at: row.created_at,
            updated_at: row.updated_at,
        };
    });
}

export async function getProductDraft(id: string): Promise<ProductDraftRecord | null> {
    const session = await requireAdminAction();
    const validId = uuidSchema.safeParse(id);
    if (!validId.success) return null;

    const admin = createAdminClient();
    const { data, error } = await admin
        .from('product_drafts')
        .select('id, title, payload, created_at, updated_at')
        .eq('id', validId.data)
        .eq('created_by', session.userId)
        .maybeSingle();

    if (error || !data) return null;
    const parsed = productDraftPayloadSchema.safeParse(data.payload);
    return {
        id: data.id,
        title: data.title || 'Untitled product',
        payload: parsed.success ? parsed.data : productDraftPayloadSchema.parse({}),
        created_at: data.created_at,
        updated_at: data.updated_at,
    };
}

export async function saveProductDraft(
    draftId: string | null,
    rawPayload: ProductDraftPayload
): Promise<{ id?: string; updatedAt?: string; error?: string }> {
    const session = await requireAdminAction();
    const sanitized = sanitizeDraftPayload(rawPayload);
    if (sanitized.error || !sanitized.data) {
        return { error: sanitized.error ?? 'Unable to save draft.' };
    }

    const title = sanitized.data.name || 'Untitled product';
    const now = new Date().toISOString();
    const admin = createAdminClient();

    if (draftId) {
        const validId = uuidSchema.safeParse(draftId);
        if (!validId.success) {
            return { error: 'Invalid draft identifier.' };
        }
        const { data, error } = await admin
            .from('product_drafts')
            .update({
                title,
                payload: sanitized.data as unknown as NonNullable<Json>,
                updated_at: now,
            })
            .eq('id', validId.data)
            .eq('created_by', session.userId)
            .select('id, updated_at')
            .maybeSingle();

        if (error) {
            console.error('Error updating product draft:', error.message);
            return { error: 'Unable to save draft right now.' };
        }
        if (!data) {
            return { error: 'Draft no longer exists or could not be saved.' };
        }

        revalidatePath('/admin/products');
        return { id: data.id, updatedAt: data.updated_at };
    }

    const { data, error } = await admin
        .from('product_drafts')
        .insert({
            created_by: session.userId,
            title,
            payload: sanitized.data as unknown as NonNullable<Json>,
            updated_at: now,
        })
        .select('id, updated_at')
        .single();

    if (error || !data) {
        console.error('Error saving product draft:', error?.message);
        return { error: 'Unable to save draft right now.' };
    }

    revalidatePath('/admin/products');
    return { id: data.id, updatedAt: data.updated_at };
}

export async function deleteProductDraft(
    draftId: string
): Promise<{ success?: boolean; error?: string }> {
    const session = await requireAdminAction();
    const validId = uuidSchema.safeParse(draftId);
    if (!validId.success) {
        return { error: 'Invalid draft identifier.' };
    }

    const admin = createAdminClient();
    const { data: existing } = await admin
        .from('product_drafts')
        .select('payload')
        .eq('id', validId.data)
        .eq('created_by', session.userId)
        .maybeSingle();

    const { error } = await admin
        .from('product_drafts')
        .delete()
        .eq('id', validId.data)
        .eq('created_by', session.userId);

    if (error) {
        console.error('Error deleting product draft:', error.message);
        return { error: 'Unable to delete draft.' };
    }

    if (existing?.payload) {
        const parsed = productDraftPayloadSchema.safeParse(existing.payload);
        if (parsed.success) {
            const urls = [...parsed.data.mainImageUrls, ...parsed.data.galleryUrls].filter(isAllowedProductImageUrl);
            for (const url of urls) {
                const referenced = await isProductImageReferenced(admin, url);
                if (!referenced) {
                    const path = extractProductStoragePath(url);
                    if (path) {
                        await admin.storage.from('product-images').remove([path]);
                    }
                }
            }
        }
    }

    revalidatePath('/admin/products');
    return { success: true };
}

export async function createProduct(formData: FormData) {
    const session = await requireAdminAction();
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

    const draftIdRaw = String(formData.get('draft_id') ?? '').trim();
    if (draftIdRaw && uuidSchema.safeParse(draftIdRaw).success) {
        await admin
            .from('product_drafts')
            .delete()
            .eq('id', draftIdRaw)
            .eq('created_by', session.userId);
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
                error: 'Cannot delete this product because it is tied to past orders or reviews. Hide it instead.',
            };
        }
        console.error('Error deleting product:', error.message);
        return { error: 'Unable to delete product.' };
    }

    if (product) {
        const candidateUrls: string[] = [];
        if (product.image_url) candidateUrls.push(product.image_url);
        if (Array.isArray(product.gallery_images)) {
            candidateUrls.push(...product.gallery_images);
        }
        const filesToDelete: string[] = [];
        for (const url of candidateUrls) {
            const stillReferenced = await isProductImageReferenced(admin, url);
            if (!stillReferenced) {
                const p = extractProductStoragePath(url);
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
    const parsed = z
        .object({ id: uuidSchema, isAvailable: z.boolean() })
        .safeParse({ id, isAvailable });
    if (!parsed.success) {
        return { error: 'Invalid product availability request.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({ is_available: parsed.data.isAvailable, updated_at: new Date().toISOString() })
        .eq('id', parsed.data.id);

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
    const parsed = z
        .object({
            ids: z.array(z.string().uuid()).min(1).max(100),
            isAvailable: z.boolean(),
        })
        .safeParse({ ids, isAvailable });
    if (!parsed.success) {
        return { error: 'Select at least one valid product.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({ is_available: parsed.data.isAvailable, updated_at: new Date().toISOString() })
        .in('id', parsed.data.ids);

    if (error) {
        console.error('Bulk availability update failed:', error.message);
        return { error: 'Unable to update selected products.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function bulkUpdateProductStock(
    ids: string[],
    stockQuantity: number | null
): Promise<{ success?: boolean; error?: string }> {
    await requireAdminAction();
    const parsed = z
        .object({
            ids: z.array(z.string().uuid()).min(1).max(100),
            stockQuantity: z
                .number()
                .int('Stock must be a whole number.')
                .min(PRODUCT_LIMITS.STOCK_MIN)
                .max(PRODUCT_LIMITS.STOCK_MAX)
                .nullable(),
        })
        .safeParse({ ids, stockQuantity });

    if (!parsed.success) {
        return {
            error:
                parsed.error.issues[0]?.message ??
                'Select at least one valid product and stock amount.',
        };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('products')
        .update({
            stock_quantity: parsed.data.stockQuantity,
            updated_at: new Date().toISOString(),
        })
        .in('id', parsed.data.ids);

    if (error) {
        console.error('Bulk stock update failed:', error.message);
        return { error: 'Unable to update stock for selected products.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function bulkDeleteProducts(
    ids: string[]
): Promise<{ deleted?: number; skipped?: number; deletedIds?: string[]; error?: string }> {
    await requireAdminAction();
    const parsed = z.array(z.string().uuid()).min(1).max(100).safeParse(ids);
    if (!parsed.success) {
        return { error: 'Select at least one valid product.' };
    }

    const deletedIds: string[] = [];
    let skipped = 0;

    for (const id of parsed.data) {
        const res = await deleteProduct(id);
        if (res.success) {
            deletedIds.push(id);
        } else {
            skipped += 1;
        }
    }

    revalidateProductPaths();
    return {
        deleted: deletedIds.length,
        skipped,
        deletedIds,
    };
}

export async function deleteUploadedProductImage(url: string): Promise<void> {
    await requireAdminAction();
    if (typeof url !== 'string' || !isAllowedProductImageUrl(url)) return;
    const path = extractProductStoragePath(url);
    if (!path) return;

    const admin = createAdminClient();
    const stillReferenced = await isProductImageReferenced(admin, url);
    if (stillReferenced) {
        return;
    }

    await admin.storage.from('product-images').remove([path]);
}

export async function getProductOptionCounts(): Promise<Record<string, number>> {
    await requireAdminAction();
    const admin = createAdminClient();
    const { data, error } = await admin
        .from('product_options')
        .select('product_type');

    if (error || !data) {
        return {};
    }

    const counts: Record<string, number> = {};
    for (const row of data) {
        const key = row.product_type?.trim().toLowerCase();
        if (key) {
            counts[key] = (counts[key] ?? 0) + 1;
        }
    }
    return counts;
}

export async function getProductOptions(productType: string) {
    await requireAdminAction();
    const parsedType = productTypeSchema.safeParse(productType);
    if (!parsedType.success) return [];

    const admin = createAdminClient();
    const { data, error } = await admin
        .from('product_options')
        .select('id, product_type, option_category, option_name, is_premium, price_modifier, description')
        .eq('product_type', parsedType.data)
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
    if (
        typeof productType !== 'string' ||
        typeof category !== 'string' ||
        typeof name !== 'string' ||
        typeof priceModifier !== 'number' ||
        typeof isPremium !== 'boolean' ||
        (description !== undefined && typeof description !== 'string')
    ) {
        return { error: 'Invalid choice details.' };
    }
    const parsed = productOptionSchema.safeParse({
        product_type: productType.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_'),
        option_category: category,
        option_name: sanitizePlainText(name, PRODUCT_LIMITS.OPTION_NAME_MAX),
        price_modifier: Number.isFinite(priceModifier) ? Math.round(priceModifier * 100) / 100 : -1,
        is_premium: isPremium,
        description: description
            ? sanitizePlainText(description, PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX)
            : null,
    });

    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid choice details.' };
    }

    const admin = createAdminClient();
    const { error } = await admin.from('product_options').insert(parsed.data);

    if (error) {
        console.error('Error adding product option:', error.message);
        return { error: 'Unable to add choice right now.' };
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
    if (
        typeof optionId !== 'string' ||
        typeof name !== 'string' ||
        typeof priceModifier !== 'number' ||
        typeof isPremium !== 'boolean' ||
        (description !== undefined && typeof description !== 'string')
    ) {
        return { error: 'Invalid choice details.' };
    }
    const parsed = productOptionUpdateSchema.safeParse({
        optionId,
        option_name: sanitizePlainText(name, PRODUCT_LIMITS.OPTION_NAME_MAX),
        price_modifier: Number.isFinite(priceModifier) ? Math.round(priceModifier * 100) / 100 : -1,
        is_premium: isPremium,
        description: description
            ? sanitizePlainText(description, PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX)
            : null,
    });
    if (!parsed.success) {
        return { error: parsed.error.issues[0]?.message ?? 'Invalid choice details.' };
    }

    const admin = createAdminClient();
    const { error } = await admin
        .from('product_options')
        .update({
            option_name: parsed.data.option_name,
            price_modifier: parsed.data.price_modifier,
            is_premium: parsed.data.is_premium,
            description: parsed.data.description ?? null,
        })
        .eq('id', parsed.data.optionId);

    if (error) {
        console.error('Error updating product option:', error.message);
        return { error: 'Unable to update choice right now.' };
    }

    revalidateProductPaths();
    return { success: true };
}

export async function deleteProductOption(optionId: string) {
    await requireAdminAction();
    const validId = uuidSchema.safeParse(optionId);
    if (!validId.success) {
        return { error: 'Invalid choice identifier.' };
    }

    const admin = createAdminClient();
    const { error } = await admin.from('product_options').delete().eq('id', validId.data);

    if (error) {
        console.error('Error deleting product option:', error.message);
        return { error: 'Unable to remove choice right now.' };
    }

    revalidateProductPaths();
    return { success: true };
}
