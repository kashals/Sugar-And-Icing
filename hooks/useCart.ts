import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { createClient } from '@/lib/supabase/client';
import type { CartItem } from '@/types';
import type { Json } from '@/types/supabase';
import { createStableMetadataKey, normalizeItemMetadata } from '@/lib/pricing';

const supabase = createClient();

interface CartState {
    items: CartItem[];
    ownerUserId: string | null;
    isOpen: boolean;
    isLoading: boolean;
    setLoading: (loading: boolean) => void;
    addItem: (item: CartItem) => Promise<void>;
    removeItem: (itemId: string) => Promise<void>;
    updateQuantity: (itemId: string, quantity: number) => Promise<void>;
    clearCart: () => Promise<void>;
    clearLocalCart: () => void;
    addItems: (items: CartItem[]) => Promise<void>;
    toggleCart: () => void;
    setIsOpen: (isOpen: boolean) => void;
    totalItems: () => number;
    subtotal: () => number;
    syncWithUser: () => Promise<void>;
    mergeLocalCart: (userId: string) => Promise<void>;
}

let activeMergePromise: Promise<void> | null = null;

function getMetadataKey(meta: unknown): string {
    return createStableMetadataKey(
        meta && typeof meta === 'object' ? (meta as Record<string, unknown>) : null
    );
}

export const useCart = create<CartState>()(
    persist(
        (set, get) => ({
            items: [],
            ownerUserId: null,
            isOpen: false,
            isLoading: true,
            setLoading: (isLoading) => set({ isLoading }),

            addItem: async (newItem) => {
                const normalizedMeta = normalizeItemMetadata(newItem.metadata) as unknown as Record<string, unknown>;
                const itemToStore: CartItem = { ...newItem, metadata: normalizedMeta };
                const newKey = getMetadataKey(normalizedMeta);

                const state = get();
                const existingIndex = state.items.findIndex(
                    (item) => item.productId === itemToStore.productId && getMetadataKey(item.metadata) === newKey
                );

                const updatedItems = [...state.items];
                if (existingIndex > -1) {
                    updatedItems[existingIndex] = {
                        ...updatedItems[existingIndex],
                        quantity: updatedItems[existingIndex].quantity + itemToStore.quantity,
                        price: itemToStore.price,
                    };
                } else {
                    updatedItems.push(itemToStore);
                }

                set({ items: updatedItems });

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    try {
                        const { data: existingRows } = await supabase
                            .from('cart_items')
                            .select('id, quantity, metadata')
                            .eq('user_id', user.id)
                            .eq('product_id', itemToStore.productId);

                        const match = existingRows?.find((row) => getMetadataKey(row.metadata) === newKey);

                        if (match) {
                            await supabase
                                .from('cart_items')
                                .update({ quantity: match.quantity + itemToStore.quantity, unit_price: itemToStore.price })
                                .eq('id', match.id);
                        } else {
                            await supabase.from('cart_items').insert({
                                user_id: user.id,
                                product_id: itemToStore.productId,
                                quantity: itemToStore.quantity,
                                unit_price: itemToStore.price,
                                metadata: normalizedMeta as unknown as Json,
                            });
                        }

                        await get().syncWithUser();
                    } catch (error) {
                        console.error('Cart sync error:', error instanceof Error ? error.message : 'unknown');
                    }
                }
            },

            addItems: async (newItems) => {
                const state = get();
                const updatedItems = [...state.items];

                for (const raw of newItems) {
                    const normalizedMeta = normalizeItemMetadata(raw.metadata) as unknown as Record<string, unknown>;
                    const key = getMetadataKey(normalizedMeta);
                    const idx = updatedItems.findIndex(
                        (item) => item.productId === raw.productId && getMetadataKey(item.metadata) === key
                    );
                    if (idx > -1) {
                        updatedItems[idx] = {
                            ...updatedItems[idx],
                            quantity: updatedItems[idx].quantity + raw.quantity,
                        };
                    } else {
                        updatedItems.push({ ...raw, metadata: normalizedMeta });
                    }
                }

                set({ items: updatedItems });

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    try {
                        for (const raw of newItems) {
                            const normalizedMeta = normalizeItemMetadata(raw.metadata) as unknown as Record<string, unknown>;
                            const key = getMetadataKey(normalizedMeta);
                            const { data: existingRows } = await supabase
                                .from('cart_items')
                                .select('id, quantity, metadata')
                                .eq('user_id', user.id)
                                .eq('product_id', raw.productId);

                            const match = existingRows?.find((row) => getMetadataKey(row.metadata) === key);

                            if (match) {
                                await supabase
                                    .from('cart_items')
                                    .update({ quantity: match.quantity + raw.quantity, unit_price: raw.price })
                                    .eq('id', match.id);
                            } else {
                                await supabase.from('cart_items').insert({
                                    user_id: user.id,
                                    product_id: raw.productId,
                                    quantity: raw.quantity,
                                    unit_price: raw.price,
                                    metadata: normalizedMeta as unknown as Json,
                                });
                            }
                        }

                        await get().syncWithUser();
                    } catch (error) {
                        console.error('Cart bulk sync error:', error instanceof Error ? error.message : 'unknown');
                    }
                }
            },

            removeItem: async (itemId) => {
                set((state) => ({
                    items: state.items.filter((item) => item.id !== itemId),
                }));

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    await supabase.from('cart_items').delete().eq('id', itemId).eq('user_id', user.id);
                }
            },

            updateQuantity: async (itemId, quantity) => {
                set((state) => {
                    if (quantity <= 0) {
                        return { items: state.items.filter((item) => item.id !== itemId) };
                    }
                    return {
                        items: state.items.map((item) =>
                            item.id === itemId ? { ...item, quantity } : item
                        ),
                    };
                });

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    if (quantity <= 0) {
                        await supabase.from('cart_items').delete().eq('id', itemId).eq('user_id', user.id);
                    } else {
                        await supabase
                            .from('cart_items')
                            .update({ quantity })
                            .eq('id', itemId)
                            .eq('user_id', user.id);
                    }
                }
            },

            clearCart: async () => {
                set({ items: [] });
                const { data: { session } } = await supabase.auth.getSession();
                if (session?.user) {
                    await supabase.from('cart_items').delete().eq('user_id', session.user.id);
                }
            },

            clearLocalCart: () => set({ items: [], ownerUserId: null }),

            toggleCart: () => set((state) => ({ isOpen: !state.isOpen })),

            setIsOpen: (isOpen) => set({ isOpen }),

            totalItems: () => get().items.length,

            subtotal: () => get().items.reduce((total, item) => total + item.price * item.quantity, 0),

            syncWithUser: async () => {
                const { data: { user } } = await supabase.auth.getUser();
                if (!user) return;

                const { data: cartItems, error } = await supabase
                    .from('cart_items')
                    .select('id, product_id, unit_price, quantity, metadata, products(name, image_url, description, product_type, is_available)')
                    .eq('user_id', user.id)
                    .order('created_at', { ascending: true });

                if (error) {
                    console.error('Error syncing cart:', error.message);
                    return;
                }

                if (cartItems) {
                    const items: CartItem[] = [];
                    for (const row of cartItems) {
                        const prod = Array.isArray(row.products) ? row.products[0] : row.products;
                        if (!prod || !row.product_id) continue;
                        items.push({
                            id: row.id,
                            productId: row.product_id,
                            name: prod.name,
                            price: Number(row.unit_price),
                            image_url: prod.image_url,
                            quantity: row.quantity,
                            description: prod.description,
                            category: prod.product_type,
                            metadata: (row.metadata && typeof row.metadata === 'object'
                                ? (row.metadata as Record<string, unknown>)
                                : {}) as Record<string, unknown>,
                        });
                    }
                    set({ items, ownerUserId: user.id });
                }
            },

            mergeLocalCart: async (userId: string) => {
                if (activeMergePromise) {
                    await activeMergePromise;
                    return;
                }

                const { items: localItems, ownerUserId } = get();
                if (ownerUserId !== null && ownerUserId !== userId) {
                    set({ items: [], ownerUserId: userId, isLoading: true });
                    try {
                        await get().syncWithUser();
                    } finally {
                        set({ isLoading: false });
                    }
                    return;
                }
                if (localItems.length === 0 || ownerUserId === userId) {
                    set({ ownerUserId: userId });
                    await get().syncWithUser();
                    return;
                }

                activeMergePromise = (async () => {
                    set({ items: [], ownerUserId: userId, isLoading: true });
                    try {
                        for (const item of localItems) {
                            const normalizedMeta = normalizeItemMetadata(item.metadata) as unknown as Record<string, unknown>;
                            const key = getMetadataKey(normalizedMeta);
                            const { data: existingRows } = await supabase
                                .from('cart_items')
                                .select('id, quantity, metadata')
                                .eq('user_id', userId)
                                .eq('product_id', item.productId);

                            const match = existingRows?.find((row) => getMetadataKey(row.metadata) === key);

                            if (match) {
                                await supabase
                                    .from('cart_items')
                                    .update({ quantity: match.quantity + item.quantity })
                                    .eq('id', match.id);
                            } else {
                                await supabase.from('cart_items').insert({
                                    user_id: userId,
                                    product_id: item.productId,
                                    quantity: item.quantity,
                                    unit_price: item.price,
                                    metadata: normalizedMeta as unknown as Json,
                                });
                            }
                        }

                        await get().syncWithUser();
                    } catch (error) {
                        console.error('Error merging cart:', error instanceof Error ? error.message : 'unknown');
                    } finally {
                        set({ isLoading: false });
                        activeMergePromise = null;
                    }
                })();

                await activeMergePromise;
            },
        }),
        {
            name: 'sai-bakery-cart',
            storage: createJSONStorage(() => localStorage),
            onRehydrateStorage: () => (state) => {
                state?.setLoading(false);
            },
        }
    )
);
