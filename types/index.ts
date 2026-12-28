export interface Product {
    id: string;
    name: string;
    description: string | null;
    price?: number;
    base_price: number;
    premium_price: number | null;
    image_url: string | null;
    gallery_images: string[] | null;
    category_id: string;
    product_type: string;
    size_variant: string | null;
    is_available: boolean;
    customizable: boolean;
    min_notice_days: number;
    stock_quantity: number | null;
    tags: string[] | null;
    average_rating: number;
    review_count: number;
    times_sold: number;
    created_at: string;
}

export interface Profile {
    id: string;
    first_name: string | null;
    username?: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
    avatar_url: string | null;
    role: 'customer' | 'admin';
    dob: string | null;
    preferred_contact_method: string | null;
    favorite_flavors: string[] | null;
    dietary_restrictions: string[] | null;
    notification_preferences: {
        order_updates: boolean;
        marketing: boolean;
        reminders: boolean;
    } | null;
}

export interface OrderItemProductSummary {
    id?: string;
    name?: string | null;
    description?: string | null;
    image_url?: string | null;
    gallery_images?: string[] | null;
    product_type?: string | null;
}

export interface OrderItem {
    id: string;
    order_id: string;
    product_id: string | null;
    productId?: string | null;
    product_name?: string | null;
    quantity: number;
    price_at_purchase: number;
    metadata: Record<string, unknown> | null;
    products?: OrderItemProductSummary | OrderItemProductSummary[] | null;
}

export interface Order {
    id: string;
    user_id: string | null;
    status: string;
    total_amount: number;
    payment_status?: 'pending' | 'paid' | 'failed';
    payment_method: string | null;
    delivery_type?: string | null;
    delivery_method?: 'pickup' | 'delivery';
    delivery_address?: Record<string, unknown> | null;
    delivery_address_snapshot?: Record<string, unknown> | null;
    delivery_date?: string | null;
    delivery_slot?: string | null;
    pickup_date?: string | null;
    pickup_time?: string | null;
    receipt_url?: string | null;
    notes?: string | null;
    created_at: string;
    updated_at?: string | null;
    delivered_at?: string | null;
    completed_at?: string | null;
    order_items?: OrderItem[];
    items_count?: number;
}

export interface Review {
    id: string;
    user_id: string;
    product_id: string;
    rating: number;
    comment: string | null;
    created_at: string;
    profiles?: {
        first_name: string | null;
        username?: string | null;
    };
}

export interface CartItem {
    id: string;
    productId: string;
    name: string;
    price: number;
    image_url: string | null;
    quantity: number;
    description: string | null;
    category: string;
    metadata?: Record<string, unknown>;
}

export interface Notification {
    id: string;
    user_id: string;
    title: string;
    message: string;
    read: boolean;
    created_at: string;
    type: 'order' | 'system' | 'promo';
}
