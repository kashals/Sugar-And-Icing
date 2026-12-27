import { z } from 'zod';
import { ALL_ORDER_STATUSES } from '@/lib/pricing';

export const emailSchema = z.string().trim().toLowerCase().email('Please enter a valid email address.').max(254);

export const nameSchema = z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(50, 'Name must be 50 characters or fewer.')
    .regex(/^[a-zA-Z\s'-]+$/, 'Name can only contain letters, spaces, apostrophes, and hyphens.');

export const phoneSchema = z
    .string()
    .trim()
    .transform((val) => val.replace(/[\s-]/g, ''))
    .refine(
        (val) => {
            if (/^(\+?60|60)1[0-9]{8,9}$/.test(val)) return true;
            if (/^01[0-9]{8,9}$/.test(val)) return true;
            if (/^\+[1-9][0-9]{7,14}$/.test(val)) return true;
            return false;
        },
        { message: 'Enter a valid Malaysian (+601...) or international (+...) phone number.' }
    )
    .transform((val) => {
        if (/^01[0-9]{8,9}$/.test(val)) return `+60${val.slice(1)}`;
        if (/^601[0-9]{8,9}$/.test(val)) return `+${val}`;
        return val;
    });

export const passwordSchema = z
    .string()
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.')
    .regex(/[a-zA-Z]/, 'Password must contain at least one letter.')
    .regex(/[0-9]/, 'Password must contain at least one number.');

export const usernameSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(3, 'Username must be at least 3 characters.')
    .max(30, 'Username must be at most 30 characters.')
    .regex(/^[a-z0-9._]+$/, 'Username can only contain letters, numbers, dots, and underscores.')
    .refine((val) => !/^[._]|[._]$/.test(val), 'Username cannot start or end with a dot or underscore.')
    .refine((val) => !/([._])\1/.test(val), 'Username cannot contain consecutive dots or underscores.');

export const addressSchema = z.object({
    label: z.string().trim().min(1, 'Label is required.').max(50),
    addressLine1: z.string().trim().min(5, 'Address must be at least 5 characters.').max(200),
    addressLine2: z.string().trim().max(200).optional(),
    city: z.string().trim().min(2, 'City is required.').max(100),
    state: z.string().trim().min(2, 'State is required.').max(100),
    postcode: z.string().trim().regex(/^\d{5}$/, 'Postcode must be 5 digits.'),
    isDefault: z.boolean().optional(),
});

export const addressSnapshotSchema = z.object({
    id: z.string().optional(),
    label: z.string().max(50).optional().nullable(),
    address_line1: z.string().min(1).max(200),
    address_line2: z.string().max(200).optional().nullable(),
    city: z.string().min(1).max(100),
    state: z.string().min(1).max(100),
    postcode: z.string().regex(/^\d{5}$/),
    first_name: z.string().max(100).optional().nullable(),
    last_name: z.string().max(100).optional().nullable(),
    phone: z.string().max(30).optional().nullable(),
    email: z.string().max(254).optional().nullable(),
});

export const orderUpdateSchema = z.object({
    deliveryType: z.enum(['pickup', 'delivery']),
    deliveryAddressSnapshot: addressSnapshotSchema.nullable().optional(),
    deliveryDate: z.string().min(1).max(64).nullable().optional(),
    deliverySlot: z.string().min(1).max(64).nullable().optional(),
    paymentMethod: z.enum(['card', 'fpx', 'grabpay', 'wallet', 'stripe', 'manual']).optional(),
});

export const paymentItemSchema = z.object({
    productId: z.string().uuid('Invalid product identifier.'),
    quantity: z.number().int().min(1).max(100),
    metadata: z.record(z.string(), z.unknown()).optional(),
});

export const paymentSchema = z.object({
    orderId: z.string().uuid().nullable().optional(),
    deliveryType: z.enum(['pickup', 'delivery']).optional(),
    turnstileToken: z.string().min(1, 'Security verification is required.'),
    items: z.array(paymentItemSchema).min(1).max(50).optional(),
});

export const paymentVerifySchema = z.object({
    orderId: z.string().uuid().optional(),
    paymentIntentId: z.string().min(5).max(255),
});

export const deleteAccountSchema = z.object({
    confirmText: z.literal('DELETE'),
});

export const uuidSchema = z.string().uuid('Invalid identifier.');

export const orderStatusSchema = z.enum(ALL_ORDER_STATUSES);

export const productOptionCategorySchema = z.enum(['size', 'base', 'frosting', 'topping', 'dietary']);

export const categorySchema = z.object({
    name: z.string().trim().min(2, 'Category name must be at least 2 characters.').max(50),
});

export const productFormSchema = z.object({
    name: z.string().trim().min(1, 'Product name is required.').max(100),
    description: z.string().trim().max(1000).optional().default(''),
    size_variant: z.string().trim().max(50).nullable().optional(),
    base_price: z.number().finite().min(0).max(100000),
    premium_price: z.number().finite().min(0).max(100000).nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    product_type: z
        .string()
        .trim()
        .toLowerCase()
        .min(1)
        .max(50)
        .regex(/^[a-z0-9_]+$/, 'Product type may only contain lowercase letters, numbers, and underscores.'),
    image_url: z.string().url().nullable().optional(),
    gallery_images: z.array(z.string().url()).max(5).nullable().optional(),
    tags: z.array(z.string().trim().min(1).max(30)).max(10).nullable().optional(),
    is_available: z.boolean(),
    customizable: z.boolean(),
    min_notice_days: z.number().int().min(0).max(365),
    stock_quantity: z.number().int().min(0).max(100000).nullable().optional(),
});

export const productOptionSchema = z.object({
    product_type: z
        .string()
        .trim()
        .toLowerCase()
        .min(1)
        .max(50)
        .regex(/^[a-z0-9_]+$/),
    option_category: productOptionCategorySchema,
    option_name: z.string().trim().min(1, 'Option name is required.').max(60),
    price_modifier: z.number().finite().min(0).max(10000),
    is_premium: z.boolean(),
    description: z.string().trim().max(200).nullable().optional(),
});

export const manualOrderItemSchema = z.object({
    product_id: z.string().uuid().nullable().optional(),
    product_name: z.string().trim().min(1).max(120),
    quantity: z.number().int().min(1).max(100),
    price_at_purchase: z.number().finite().min(0).max(100000),
    notes: z.string().trim().max(500).optional(),
});

export const manualOrderSchema = z.object({
    user_id: z.string().uuid().nullable().optional(),
    customer_first_name: z.string().trim().min(1).max(60),
    customer_last_name: z.string().trim().max(60).optional().default(''),
    customer_phone: z.string().trim().min(6).max(30),
    customer_email: z.string().trim().email().optional().or(z.literal('')),
    delivery_type: z.enum(['pickup', 'delivery']),
    delivery_date: z.string().min(1).max(64),
    delivery_slot: z.string().min(1).max(64),
    address_line1: z.string().trim().max(200).optional().default(''),
    address_line2: z.string().trim().max(200).optional().default(''),
    city: z.string().trim().max(100).optional().default(''),
    state: z.string().trim().max(100).optional().default(''),
    postcode: z.string().trim().max(10).optional().default(''),
    status: z.enum(['pending_payment', 'paid', 'preparing', 'ready_to_pickup', 'completed']),
    payment_method: z.enum(['manual', 'bank_transfer', 'cash', 'duitnow', 'stripe']),
    items: z.array(manualOrderItemSchema).min(1).max(30),
});

export const storeSettingsSchema = z.object({
    store_name: z.string().trim().min(2).max(100),
    monthly_revenue_target: z.number().finite().min(0).max(10000000),
    whatsapp_number: z.string().trim().regex(/^[0-9]{8,15}$/, 'Use digits only with country code, e.g. 60108091351.'),
    business_hours: z.string().trim().min(3).max(120),
    delivery_postcodes: z.array(z.string().trim().regex(/^\d{5}$/, 'Each postcode must be 5 digits.')).min(1).max(50),
    delivery_slots: z.array(z.string().trim().min(3).max(60)).min(1).max(20),
});

export const inventoryUpdateSchema = z.object({
    productId: z.string().uuid(),
    stock_quantity: z.number().int().min(0).max(100000).nullable(),
    min_notice_days: z.number().int().min(0).max(365),
    is_available: z.boolean(),
});
