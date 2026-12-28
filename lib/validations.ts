import { z } from 'zod';
import { ALL_ORDER_STATUSES } from '@/lib/pricing';
import { CHAT_LIMITS, PRODUCT_LIMITS, hasAtMostTwoDecimals } from '@/lib/input-guards';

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
    paymentMethod: z.enum(['card', 'fpx', 'grabpay', 'wallet', 'stripe']).optional(),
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
    paymentIntentId: z.string().regex(/^pi_[A-Za-z0-9_]{8,128}$/, 'Invalid payment reference.'),
});

export const deleteAccountSchema = z.object({
    confirmText: z.literal('DELETE'),
});

export const uuidSchema = z.string().uuid('Invalid identifier.');

export const orderStatusSchema = z.enum(ALL_ORDER_STATUSES);

export const productOptionCategorySchema = z.enum(['size', 'base', 'frosting', 'topping', 'dietary']);

export const categorySchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, 'Category name must be at least 2 characters.')
        .max(PRODUCT_LIMITS.CATEGORY_NAME_MAX, `Category name must be ${PRODUCT_LIMITS.CATEGORY_NAME_MAX} characters or fewer.`),
});

const LOCAL_IMAGE_PATH_REGEX = /^\/images\/[a-zA-Z0-9/_-]+\.(?:png|jpe?g|webp|gif|avif)$/i;

export function isAllowedChatReferenceImageUrl(val: string): boolean {
    if (LOCAL_IMAGE_PATH_REGEX.test(val) && !val.includes('..')) return true;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return false;
    try {
        const expectedOrigin = new URL(supabaseUrl).origin;
        const parsed = new URL(val);
        return (
            parsed.protocol === 'https:' &&
            parsed.origin === expectedOrigin &&
            parsed.pathname.startsWith('/storage/v1/object/public/')
        );
    } catch {
        return false;
    }
}

export const chatReferenceImageUrlSchema = z
    .string()
    .trim()
    .max(500, 'Image URL is too long.')
    .refine(isAllowedChatReferenceImageUrl, {
        message: 'Reference image must be a valid bakery or uploaded image URL.',
    });

export const productImageUrlSchema = z
    .string()
    .trim()
    .max(500, 'Image URL is too long.')
    .refine(
        (val) => {
            if (LOCAL_IMAGE_PATH_REGEX.test(val) && !val.includes('..')) return true;
            try {
                const parsed = new URL(val);
                return parsed.protocol === 'https:';
            } catch {
                return false;
            }
        },
        { message: 'Image must be a valid uploaded image URL or local product image path.' }
    );

const currencyAmountSchema = (max: number, label: string) =>
    z
        .number()
        .finite(`${label} must be a valid number.`)
        .min(PRODUCT_LIMITS.PRICE_MIN, `${label} cannot be negative.`)
        .max(max, `${label} cannot exceed RM ${max.toLocaleString()}.`)
        .refine(hasAtMostTwoDecimals, `${label} can have at most 2 decimal places.`);

export const productFormSchema = z.object({
    name: z
        .string()
        .trim()
        .min(1, 'Product name is required.')
        .max(PRODUCT_LIMITS.NAME_MAX, `Product name must be ${PRODUCT_LIMITS.NAME_MAX} characters or fewer.`),
    description: z
        .string()
        .trim()
        .max(PRODUCT_LIMITS.DESCRIPTION_MAX, `Description must be ${PRODUCT_LIMITS.DESCRIPTION_MAX} characters or fewer.`)
        .optional()
        .default(''),
    size_variant: z
        .string()
        .trim()
        .max(PRODUCT_LIMITS.SIZE_VARIANT_MAX, `Size label must be ${PRODUCT_LIMITS.SIZE_VARIANT_MAX} characters or fewer.`)
        .nullable()
        .optional(),
    base_price: currencyAmountSchema(PRODUCT_LIMITS.PRICE_MAX, 'Price'),
    premium_price: currencyAmountSchema(PRODUCT_LIMITS.PRICE_MAX, 'Special price').nullable().optional(),
    category_id: z.string().uuid().nullable().optional(),
    product_type: z
        .string()
        .trim()
        .toLowerCase()
        .min(1)
        .max(50)
        .regex(/^[a-z0-9_]+$/, 'Treat type can only contain letters, numbers, and underscores.'),
    image_url: productImageUrlSchema.nullable().optional(),
    gallery_images: z.array(productImageUrlSchema).max(PRODUCT_LIMITS.GALLERY_MAX).nullable().optional(),
    tags: z
        .array(z.string().trim().min(1).max(PRODUCT_LIMITS.TAG_MAX_LENGTH))
        .max(PRODUCT_LIMITS.TAGS_MAX)
        .nullable()
        .optional(),
    is_available: z.boolean(),
    customizable: z.boolean(),
    min_notice_days: z
        .number()
        .int('Minimum notice must be a whole number of days.')
        .min(PRODUCT_LIMITS.MIN_NOTICE_MIN)
        .max(PRODUCT_LIMITS.MIN_NOTICE_MAX, `Minimum notice cannot exceed ${PRODUCT_LIMITS.MIN_NOTICE_MAX} days.`),
    stock_quantity: z
        .number()
        .int('Stock must be a whole number.')
        .min(PRODUCT_LIMITS.STOCK_MIN)
        .max(PRODUCT_LIMITS.STOCK_MAX, `Stock cannot exceed ${PRODUCT_LIMITS.STOCK_MAX.toLocaleString()}.`)
        .nullable()
        .optional(),
});

export const productDraftPayloadSchema = z.object({
    topCategory: z.enum(['custom_cake', 'other_treats']).default('other_treats'),
    name: z.string().max(PRODUCT_LIMITS.NAME_MAX).default(''),
    description: z.string().max(PRODUCT_LIMITS.DESCRIPTION_MAX).default(''),
    basePrice: z.string().max(16).default(''),
    premiumPrice: z.string().max(16).default(''),
    sizeVariant: z.string().max(PRODUCT_LIMITS.SIZE_VARIANT_MAX).default(''),
    selectedCategoryId: z.string().uuid().or(z.literal('')).default(''),
    productType: z
        .string()
        .trim()
        .toLowerCase()
        .max(50)
        .regex(/^[a-z0-9_]*$/)
        .default('other'),
    customTypeLabel: z.string().max(40).default(''),
    useCustomType: z.boolean().default(false),
    minNoticeDays: z.string().max(4).default('0'),
    trackStock: z.boolean().default(false),
    stockQuantity: z.string().max(6).default('10'),
    isAvailable: z.boolean().default(true),
    customizable: z.boolean().default(false),
    tags: z.array(z.string().trim().min(1).max(PRODUCT_LIMITS.TAG_MAX_LENGTH)).max(PRODUCT_LIMITS.TAGS_MAX).default([]),
    mainImageUrls: z.array(productImageUrlSchema).max(1).default([]),
    galleryUrls: z.array(productImageUrlSchema).max(PRODUCT_LIMITS.GALLERY_MAX).default([]),
});

export type ProductDraftPayload = z.infer<typeof productDraftPayloadSchema>;

export const productOptionSchema = z.object({
    product_type: z
        .string()
        .trim()
        .toLowerCase()
        .min(1)
        .max(50)
        .regex(/^[a-z0-9_]+$/),
    option_category: productOptionCategorySchema,
    option_name: z
        .string()
        .trim()
        .min(1, 'Option name is required.')
        .max(PRODUCT_LIMITS.OPTION_NAME_MAX, `Option name must be ${PRODUCT_LIMITS.OPTION_NAME_MAX} characters or fewer.`),
    price_modifier: currencyAmountSchema(PRODUCT_LIMITS.OPTION_PRICE_MAX, 'Extra price'),
    is_premium: z.boolean(),
    description: z
        .string()
        .trim()
        .max(PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX, `Description must be ${PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX} characters or fewer.`)
        .nullable()
        .optional(),
});

export const manualOrderItemSchema = z.object({
    product_id: z.string().uuid().nullable().optional(),
    product_name: z.string().trim().min(1).max(PRODUCT_LIMITS.ORDER_ITEM_NAME_MAX),
    quantity: z.number().int().min(1).max(PRODUCT_LIMITS.ORDER_QTY_MAX),
    price_at_purchase: currencyAmountSchema(PRODUCT_LIMITS.PRICE_MAX, 'Unit price'),
    notes: z.string().trim().max(PRODUCT_LIMITS.ORDER_ITEM_NOTES_MAX).optional(),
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
    payment_method: z.enum(['manual', 'bank_transfer', 'cash', 'duitnow']),
    items: z.array(manualOrderItemSchema).min(1).max(30),
});

export const stripeRefundReasonSchema = z.enum([
    'requested_by_customer',
    'duplicate',
    'fraudulent',
]);

export const productTypeSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(1)
    .max(50)
    .regex(/^[a-z0-9_]+$/);

export const productOptionUpdateSchema = z.object({
    optionId: z.string().uuid(),
    option_name: z
        .string()
        .trim()
        .min(1, 'Option name is required.')
        .max(PRODUCT_LIMITS.OPTION_NAME_MAX, `Option name must be ${PRODUCT_LIMITS.OPTION_NAME_MAX} characters or fewer.`),
    price_modifier: currencyAmountSchema(PRODUCT_LIMITS.OPTION_PRICE_MAX, 'Extra price'),
    is_premium: z.boolean(),
    description: z
        .string()
        .trim()
        .max(PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX, `Description must be ${PRODUCT_LIMITS.OPTION_DESCRIPTION_MAX} characters or fewer.`)
        .nullable()
        .optional(),
});

export const reviewSubmitSchema = z.object({
    orderId: z.string().uuid('Invalid order identifier.'),
    productId: z.string().uuid('Invalid product identifier.'),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).nullable().optional(),
    images: z.array(z.string().url().max(500)).max(5).nullable().optional(),
    videoUrls: z.array(z.string().url().max(500)).max(1).nullable().optional(),
    isAnonymous: z.boolean().optional().default(false),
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

export const chatTopicSchema = z.enum(['custom_cake', 'treat_quote', 'general']);

export const chatAttachmentKeySchema = z
    .string()
    .trim()
    .min(10)
    .max(200)
    .regex(/^[0-9a-f-]{36}\/[a-zA-Z0-9_-]+\.(jpg|png|webp|avif)$/i, 'Invalid attachment reference.');

export const chatSpecsSchema = z
    .object({
        size: z.string().trim().max(60).optional(),
        base: z.string().trim().max(80).optional(),
        frosting: z.string().trim().max(80).optional(),
        dietary: z.array(z.string().trim().max(40)).max(8).optional(),
        cakeMessage: z.string().trim().max(60).optional(),
        designNotes: z.string().trim().max(500).optional(),
        quantity: z.number().int().min(1).max(100).optional(),
        estimatedPrice: z.number().finite().min(0).max(10000).optional(),
        referenceImageUrl: chatReferenceImageUrlSchema.optional(),
    })
    .optional();

export const createConversationSchema = z.object({
    topic: chatTopicSchema,
    subject: z
        .string()
        .trim()
        .min(2, 'Please add a short subject.')
        .max(CHAT_LIMITS.SUBJECT_MAX, `Subject must be ${CHAT_LIMITS.SUBJECT_MAX} characters or fewer.`),
    productId: z.string().uuid().nullable().optional(),
    specs: chatSpecsSchema,
    message: z
        .string()
        .trim()
        .min(1, 'Please enter a message.')
        .max(CHAT_LIMITS.MESSAGE_MAX, `Message must be ${CHAT_LIMITS.MESSAGE_MAX} characters or fewer.`),
});

export const sendChatMessageSchema = z
    .object({
        body: z
            .string()
            .trim()
            .max(CHAT_LIMITS.MESSAGE_MAX, `Message must be ${CHAT_LIMITS.MESSAGE_MAX} characters or fewer.`)
            .optional()
            .default(''),
        attachments: z
            .array(chatAttachmentKeySchema)
            .max(CHAT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE, `You can send up to ${CHAT_LIMITS.MAX_ATTACHMENTS_PER_MESSAGE} photos per message.`)
            .optional()
            .default([]),
    })
    .refine((data) => data.body.length > 0 || data.attachments.length > 0, {
        message: 'Type a message or attach a photo before sending.',
    });

export const createQuoteOfferSchema = z.object({
    title: z
        .string()
        .trim()
        .min(2, 'Item name is required.')
        .max(CHAT_LIMITS.OFFER_TITLE_MAX, `Item name must be ${CHAT_LIMITS.OFFER_TITLE_MAX} characters or fewer.`),
    description: z
        .string()
        .trim()
        .max(CHAT_LIMITS.OFFER_DESCRIPTION_MAX, `Notes must be ${CHAT_LIMITS.OFFER_DESCRIPTION_MAX} characters or fewer.`)
        .optional()
        .default(''),
    quantity: z
        .number()
        .int('Quantity must be a whole number.')
        .min(CHAT_LIMITS.OFFER_QTY_MIN)
        .max(CHAT_LIMITS.OFFER_QTY_MAX),
    quotedPrice: z
        .number()
        .finite('Enter a valid price.')
        .min(CHAT_LIMITS.OFFER_PRICE_MIN, `Minimum offer price is RM ${CHAT_LIMITS.OFFER_PRICE_MIN}.00.`)
        .max(CHAT_LIMITS.OFFER_PRICE_MAX, `Maximum offer price is RM ${CHAT_LIMITS.OFFER_PRICE_MAX.toLocaleString()}.`)
        .refine(hasAtMostTwoDecimals, 'Price can have at most 2 decimal places.'),
    deliveryType: z.enum(['pickup', 'delivery']),
    expiresInHours: z.number().int().refine((v) => v === 24 || v === 72 || v === 168, {
        message: 'Select a valid offer expiry.',
    }),
});

export const respondOfferSchema = z.object({
    action: z.enum(['accept', 'decline']),
});

export const updateConversationStatusSchema = z.object({
    status: z.enum(['open', 'closed']),
});

export const convertOfferOfflineSchema = z.object({
    paymentMethod: z.enum(['cash', 'duitnow', 'bank_transfer']),
    deliveryDate: z.string().min(1).max(64),
    deliverySlot: z.string().min(1).max(64),
    markPaid: z.boolean().optional().default(false),
});
