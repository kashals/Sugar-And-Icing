import { useState, useEffect, useRef, useCallback } from 'react';
import { createClient } from '@/lib/supabase/client';
import { fetchUserProfile, type Address, type UserProfile } from '@/lib/services/authService';
import { useCart } from '@/hooks/useCart';
import { useSearchParams, useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import type { CartItem } from '@/types';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';

interface ExistingOrderItem {
    id: string;
    product_id: string | null;
    product_name: string;
    price_at_purchase: number;
    quantity: number;
    metadata: Record<string, unknown> | null;
    products?: {
        image_url: string | null;
        description: string | null;
        product_type: string;
    } | Array<{
        image_url: string | null;
        description: string | null;
        product_type: string;
    }> | null;
}

interface ExistingOrder {
    id: string;
    status: string;
    total_amount: number;
    delivery_type: string | null;
    delivery_date: string | null;
    delivery_slot: string | null;
    order_items: ExistingOrderItem[];
}

export interface CheckoutContact {
    first_name: string;
    last_name: string;
    email: string;
    phone: string;
}

export function useCheckout(turnstileToken: string | null) {
    const supabase = createClient();
    const router = useRouter();
    const searchParams = useSearchParams();
    const rawUrlOrderId = searchParams.get('orderId');
    const urlOrderId =
        rawUrlOrderId && rawUrlOrderId !== 'undefined' && rawUrlOrderId !== 'null'
            ? rawUrlOrderId
            : null;

    const { items, subtotal, clearCart } = useCart();
    const [clientSecret, setClientSecret] = useState<string | null>(null);
    const [userLoading, setUserLoading] = useState(true);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [allowedPostcodes, setAllowedPostcodes] = useState<string[]>(['50470']);
    const [deliverySlots, setDeliverySlots] = useState<string[]>([]);

    const [isProcessing, setIsProcessing] = useState(false);
    const [existingOrder, setExistingOrder] = useState<ExistingOrder | null>(null);
    const [createdOrderId, setCreatedOrderId] = useState<string | null>(null);
    const [snapshotItems, setSnapshotItems] = useState<CartItem[] | null>(null);
    const [snapshotTotal, setSnapshotTotal] = useState<number | null>(null);

    const [contact, setContact] = useState<CheckoutContact>({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
    });
    const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
    const [selectedAddress, setSelectedAddress] = useState<string>('');
    const [deliveryDate, setDeliveryDate] = useState<string>('');
    const [deliverySlot, setDeliverySlot] = useState<string>('');

    const refreshAddresses = useCallback(async () => {
        if (!user) return;
        const { data } = await supabase
            .from('addresses')
            .select('*')
            .eq('user_id', user.id)
            .order('is_default', { ascending: false });
        setAddresses(data ?? []);
    }, [supabase, user]);

    useEffect(() => {
        let active = true;
        async function loadInitialData() {
            try {
                const [{ data: { user: currentUser } }, settingsRes] = await Promise.all([
                    supabase.auth.getUser(),
                    supabase
                        .from('store_settings')
                        .select('delivery_postcodes, delivery_slots')
                        .eq('id', 1)
                        .maybeSingle(),
                ]);
                if (!active) return;
                setUser(currentUser);

                if (settingsRes.data) {
                    const settings = settingsRes.data as {
                        delivery_postcodes?: string[] | null;
                        delivery_slots?: string[] | null;
                    };
                    if (Array.isArray(settings.delivery_postcodes) && settings.delivery_postcodes.length > 0) {
                        setAllowedPostcodes(settings.delivery_postcodes);
                    }
                    if (Array.isArray(settings.delivery_slots) && settings.delivery_slots.length > 0) {
                        setDeliverySlots(settings.delivery_slots);
                    }
                }

                if (currentUser) {
                    const [loadedProfile, addrRes, orderRes] = await Promise.all([
                        fetchUserProfile(currentUser.id).catch(() => null),
                        supabase
                            .from('addresses')
                            .select('*')
                            .eq('user_id', currentUser.id)
                            .order('is_default', { ascending: false }),
                        urlOrderId
                            ? supabase
                                  .from('orders')
                                  .select('id, status, total_amount, delivery_type, delivery_date, delivery_slot, order_items(id, product_id, product_name, price_at_purchase, quantity, metadata, products(image_url, description, product_type))')
                                  .eq('id', urlOrderId)
                                  .eq('user_id', currentUser.id)
                                  .single()
                            : Promise.resolve(null),
                    ]);

                    if (!active) return;
                    setProfile(loadedProfile);
                    setAddresses(addrRes.data ?? []);
                    setContact({
                        first_name: loadedProfile?.first_name ?? '',
                        last_name: loadedProfile?.last_name ?? '',
                        email: currentUser.email ?? '',
                        phone: loadedProfile?.phone ?? '',
                    });

                    if (orderRes) {
                        const { data: orderData, error: orderError } = orderRes;
                        if (orderError || !orderData) {
                            setError('Order not found.');
                        } else {
                            const typedOrder = orderData as unknown as ExistingOrder;
                            setExistingOrder(typedOrder);
                            if (typedOrder.delivery_type === 'delivery' || typedOrder.delivery_type === 'pickup') {
                                setDeliveryType(typedOrder.delivery_type);
                            }
                            if (typedOrder.delivery_date) {
                                setDeliveryDate(typedOrder.delivery_date.split('T')[0] ?? '');
                            }
                            if (typedOrder.delivery_slot) {
                                setDeliverySlot(typedOrder.delivery_slot);
                            }
                            if ((TERMINAL_ORDER_STATUSES as readonly string[]).includes(typedOrder.status) || typedOrder.status === 'paid' || typedOrder.status === 'preparing' || typedOrder.status === 'ready_to_pickup' || typedOrder.status === 'out_for_delivery' || typedOrder.status === 'shipped' || typedOrder.status === 'delivered') {
                                setError(`This order is already ${typedOrder.status.replace(/_/g, ' ')}.`);
                            }
                        }
                    }
                }
            } catch {
                if (active) setError('Failed to load checkout details.');
            } finally {
                if (active) setUserLoading(false);
            }
        }
        void loadInitialData();
        return () => {
            active = false;
        };
    }, [supabase, urlOrderId]);

    const inFlightRef = useRef(false);
    const consumedTokenRef = useRef<string | null>(null);
    const deliveryTypeRef = useRef(deliveryType);
    deliveryTypeRef.current = deliveryType;

    useEffect(() => {
        if (userLoading || !user || !turnstileToken || error) return;
        if (clientSecret && (createdOrderId || urlOrderId)) return;
        if (inFlightRef.current) return;
        if (consumedTokenRef.current === turnstileToken) return;
        if (!urlOrderId && items.length === 0) return;

        inFlightRef.current = true;
        consumedTokenRef.current = turnstileToken;

        const cartSnapshot = urlOrderId ? null : [...items];
        const totalSnapshot = urlOrderId ? null : subtotal();

        async function initPayment() {
            setPaymentLoading(true);
            try {
                const payload = urlOrderId
                    ? {
                          orderId: urlOrderId,
                          deliveryType: deliveryTypeRef.current,
                          turnstileToken,
                      }
                    : {
                          deliveryType: deliveryTypeRef.current,
                          turnstileToken,
                          items: (cartSnapshot ?? []).map((item) => ({
                              productId: item.productId,
                              quantity: item.quantity,
                              metadata: item.metadata ?? {},
                          })),
                      };

                const res = await fetch('/api/payment', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });

                const data = (await res.json().catch(() => ({}))) as {
                    error?: string;
                    clientSecret?: string;
                    orderId?: string;
                };

                if (!res.ok || data.error || !data.clientSecret || !data.orderId) {
                    setError(data.error ?? 'Failed to initialize payment.');
                    return;
                }

                if (!urlOrderId && cartSnapshot) {
                    setSnapshotItems(cartSnapshot);
                    setSnapshotTotal(totalSnapshot);
                    void clearCart();
                }

                setClientSecret(data.clientSecret);
                setCreatedOrderId(data.orderId);

                if (!urlOrderId && typeof window !== 'undefined') {
                    window.history.replaceState(
                        null,
                        '',
                        `/checkout?orderId=${encodeURIComponent(data.orderId)}`
                    );
                }
            } catch {
                setError('Unable to reach payment service. Please try again.');
            } finally {
                inFlightRef.current = false;
                setPaymentLoading(false);
            }
        }

        void initPayment();
    }, [userLoading, user, turnstileToken, urlOrderId, items, subtotal, clearCart, error, clientSecret, createdOrderId]);

    useEffect(() => {
        if (addresses.length === 0) {
            setSelectedAddress('');
            return;
        }
        const currentValid = addresses.find(
            (addr) => addr.id === selectedAddress && allowedPostcodes.includes(addr.postcode)
        );
        if (currentValid) return;

        const defaultDeliverable = addresses.find(
            (addr) => addr.is_default && allowedPostcodes.includes(addr.postcode)
        );
        const firstDeliverable = addresses.find((addr) => allowedPostcodes.includes(addr.postcode));
        setSelectedAddress(defaultDeliverable?.id ?? firstDeliverable?.id ?? '');
    }, [addresses, selectedAddress, allowedPostcodes]);

    const displayItems: CartItem[] = existingOrder
        ? existingOrder.order_items.map((item) => {
              const product = Array.isArray(item.products) ? item.products[0] : item.products;
              return {
                  id: item.id,
                  productId: item.product_id ?? item.id,
                  name: item.product_name,
                  price: item.price_at_purchase,
                  quantity: item.quantity,
                  image_url: product?.image_url ?? null,
                  description: product?.description ?? null,
                  category: product?.product_type ?? 'other',
                  metadata: item.metadata ?? {},
              };
          })
        : (snapshotItems ?? items);

    const displayTotal = existingOrder
        ? Number(existingOrder.total_amount)
        : snapshotTotal !== null
          ? snapshotTotal
          : subtotal();

    const resetError = useCallback(() => {
        setError(null);
        consumedTokenRef.current = null;
        inFlightRef.current = false;
    }, []);

    return {
        loading: userLoading,
        paymentLoading,
        error,
        clientSecret,
        orderId: urlOrderId ?? createdOrderId ?? null,
        user,
        profile,
        addresses,
        allowedPostcodes,
        deliverySlots,
        cartItems: displayItems,
        cartTotal: displayTotal,
        contact,
        deliveryType,
        selectedAddress,
        deliveryDate,
        deliverySlot,
        isProcessing,
        setContact,
        setDeliveryType,
        setSelectedAddress,
        setDeliveryDate,
        setDeliverySlot,
        setIsProcessing,
        refreshAddresses,
        resetError,
    };
}
