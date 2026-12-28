import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';
import {
    validateSession,
    signOut,
    loadAllUserData,
    updateUserProfile,
    UserProfile,
    Address,
    SpecialOccasion,
} from '@/lib/services/authService';
import type { Order, OrderItem } from '@/types';

export type Tab = 'dashboard' | 'edit-profile' | 'settings';

export interface FormData {
    username?: string;
    first_name: string;
    last_name: string;
    phone: string;
    dob: string;
    preferred_contact_method: string;
    favorite_flavors: string[];
    favorite_frosting: string;
    dietary_restrictions: string[];
    notification_preferences: {
        order_updates: boolean;
        marketing: boolean;
        reminders: boolean;
    };
}

export interface Status {
    type: 'success' | 'error';
    message: string;
}

export interface RecentlyViewedItem {
    id: string;
    name: string;
    image_url: string;
    price: number;
    viewed_at: string;
    slug: string;
}

export function useProfile() {
    const router = useRouter();
    const [isCheckingAuth, setIsCheckingAuth] = useState(true);
    const [isLoadingData, setIsLoadingData] = useState(false);
    const [user, setUser] = useState<User | null>(null);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isUpdating, setIsUpdating] = useState(false);
    const [activeTab, setActiveTab] = useState<Tab>('dashboard');
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [occasions, setOccasions] = useState<SpecialOccasion[]>([]);
    const [recentlyViewed, setRecentlyViewed] = useState<RecentlyViewedItem[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [isLoadingOrders, setIsLoadingOrders] = useState(true);
    const [totalOrders, setTotalOrders] = useState(0);
    const [status, setStatus] = useState<Status | null>(null);

    const [formData, setFormData] = useState<FormData>({
        username: '',
        first_name: '',
        last_name: '',
        phone: '',
        dob: '',
        preferred_contact_method: 'whatsapp',
        favorite_flavors: [],
        favorite_frosting: '',
        dietary_restrictions: [],
        notification_preferences: {
            order_updates: true,
            marketing: false,
            reminders: true,
        },
    });

    const initializeProfile = useCallback(async (background = false) => {
        try {
            if (!background) setIsCheckingAuth(true);

            const session = await validateSession();

            if (!session) {
                if (!background) router.push('/login');
                setIsLoadingOrders(false);
                return;
            }

            if (!background) {
                setIsCheckingAuth(false);
                setIsLoadingData(true);
            }

            setUser(session.user);

            const [profileData, addressesData, occasionsData] = await loadAllUserData(session.user.id);

            if (profileData?.deactivated_at) {
                useCart.getState().clearLocalCart();
                clearChatThreadCache();
                const supabase = createClient();
                await supabase.auth.signOut();
                window.location.assign('/login?error=deactivated');
                return;
            }

            setProfile(profileData);
            setAddresses(addressesData);
            setOccasions(occasionsData);

            if (occasionsData.length > 0) {
                const { checkAndCreateOccasionReminders } = await import('@/lib/services/notificationService');
                await checkAndCreateOccasionReminders(session.user.id, occasionsData);
            }
        } catch (error) {
            console.error('Profile initialization failed:', error instanceof Error ? error.message : 'unknown');
        } finally {
            if (!background) {
                setIsCheckingAuth(false);
                setIsLoadingData(false);
            }
        }
    }, [router]);

    const loadOrdersForUser = useCallback(async (userId: string) => {
        try {
            const supabase = createClient();
            const { data, count, error } = await supabase
                .from('orders')
                .select('*, order_items(*, products(id, name, image_url, gallery_images, product_type, description))', { count: 'exact' })
                .eq('user_id', userId)
                .order('updated_at', { ascending: false, nullsFirst: false })
                .order('created_at', { ascending: false })
                .limit(50);

            if (error) throw error;

            const formattedOrders: Order[] = (data ?? []).map((row) => {
                const rawItems = (row.order_items ?? []) as unknown as OrderItem[];
                return {
                    id: row.id,
                    user_id: row.user_id,
                    status: row.status,
                    total_amount: Number(row.total_amount) || 0,
                    payment_method: row.payment_method,
                    delivery_type: row.delivery_type,
                    delivery_address_snapshot: row.delivery_address_snapshot as Record<string, unknown> | null,
                    delivery_date: row.delivery_date,
                    delivery_slot: row.delivery_slot,
                    receipt_url: row.receipt_url,
                    created_at: row.created_at ?? new Date().toISOString(),
                    updated_at: row.updated_at,
                    delivered_at: row.delivered_at,
                    completed_at: row.completed_at,
                    order_items: rawItems,
                    items_count: rawItems.reduce((sum, item) => sum + (item.quantity || 0), 0),
                };
            });

            setOrders(formattedOrders);
            setTotalOrders(count ?? formattedOrders.length);
        } catch (error) {
            console.error('Failed to load orders:', error instanceof Error ? error.message : 'unknown');
        } finally {
            setIsLoadingOrders(false);
        }
    }, []);

    const loadRecentlyViewedForUser = useCallback(async (userId: string) => {
        try {
            const { getRecentlyViewed } = await import('@/lib/services/recentlyViewedService');
            const data = await getRecentlyViewed(userId, 10);

            const formatted: RecentlyViewedItem[] = data.map((item) => ({
                id: item.product_id,
                name: item.products?.name ?? 'Unknown Product',
                image_url: item.products?.image_url ?? '',
                price: item.products?.base_price ?? 0,
                viewed_at: item.viewed_at,
                slug: item.products?.id ?? item.product_id,
            }));

            setRecentlyViewed(formatted);
        } catch {
            // Non-critical section
        }
    }, []);

    const populateFormData = useCallback((profileData: UserProfile | null, authUser: User | null) => {
        const meta = (authUser?.user_metadata ?? {}) as Record<string, unknown>;
        const str = (key: string) => (typeof meta[key] === 'string' ? meta[key] : '');
        setFormData({
            username: profileData?.username || str('username'),
            first_name:
                profileData?.first_name && profileData.first_name.length > 0
                    ? profileData.first_name
                    : str('first_name') || str('display_name') || (authUser?.email?.split('@')[0] ?? ''),
            last_name: profileData?.last_name ?? '',
            phone: profileData?.phone || str('phone'),
            dob: profileData?.dob ?? '',
            preferred_contact_method: profileData?.preferred_contact_method || 'whatsapp',
            favorite_flavors: profileData?.favorite_flavors ?? [],
            favorite_frosting: profileData?.favorite_frosting ?? '',
            dietary_restrictions: profileData?.dietary_restrictions ?? [],
            notification_preferences: profileData?.notification_preferences ?? {
                order_updates: true,
                marketing: false,
                reminders: true,
            },
        });
    }, []);

    useEffect(() => {
        void initializeProfile();
    }, [initializeProfile]);

    useEffect(() => {
        if (!user?.id) return;
        const userId = user.id;
        const supabase = createClient();

        void loadRecentlyViewedForUser(userId);
        void fetch('/api/account/orders/sync-lifecycle', { method: 'POST' })
            .catch(() => undefined)
            .finally(() => {
                void loadOrdersForUser(userId);
            });

        const channel = supabase
            .channel(`orders-channel-${userId}`)
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'orders',
                    filter: `user_id=eq.${userId}`,
                },
                () => {
                    void loadOrdersForUser(userId);
                }
            );

        if (typeof window !== 'undefined' && typeof window.WebSocket !== 'undefined') {
            channel.subscribe();
        }

        const handleProfileUpdate = () => {
            void initializeProfile(true);
        };
        const handleOrdersUpdate = () => {
            void loadOrdersForUser(userId);
        };
        window.addEventListener('profile-updated', handleProfileUpdate);
        window.addEventListener('orders-updated', handleOrdersUpdate);

        return () => {
            void supabase.removeChannel(channel);
            window.removeEventListener('profile-updated', handleProfileUpdate);
            window.removeEventListener('orders-updated', handleOrdersUpdate);
        };
    }, [user?.id, initializeProfile, loadOrdersForUser, loadRecentlyViewedForUser]);

    useEffect(() => {
        if (profile || user) {
            populateFormData(profile, user);
        }
    }, [profile, user, populateFormData]);

    useEffect(() => {
        if (!status) return;
        const timer = setTimeout(() => setStatus(null), 3000);
        return () => clearTimeout(timer);
    }, [status]);

    function handleReset() {
        if (profile) {
            populateFormData(profile, user);
            setStatus(null);
        }
    }

    async function handleUpdateProfile(e: React.FormEvent) {
        e.preventDefault();
        if (!user) return;
        setIsUpdating(true);
        setStatus(null);

        try {
            const updates = {
                ...formData,
                dob: formData.dob === '' ? null : formData.dob,
            };

            await updateUserProfile(user.id, updates);

            const [updatedProfile, updatedAddresses, updatedOccasions] = await loadAllUserData(user.id);

            setProfile(updatedProfile);
            setAddresses(updatedAddresses);
            setOccasions(updatedOccasions);

            setStatus({ type: 'success', message: 'Profile updated successfully.' });
        } catch (error) {
            const message =
                error instanceof Error && error.message.includes('date')
                    ? 'Invalid date format provided.'
                    : 'Failed to update profile. Please try again.';
            setStatus({ type: 'error', message });
        } finally {
            setIsUpdating(false);
        }
    }

    async function handleSignOut() {
        try {
            useCart.getState().clearLocalCart();
            clearChatThreadCache();
            await signOut();
            router.push('/login');
        } catch {
            setStatus({ type: 'error', message: 'Unable to sign out. Please try again.' });
        }
    }

    return {
        isCheckingAuth,
        isLoadingData,
        user,
        profile,
        isUpdating,
        activeTab,
        addresses,
        occasions,
        recentlyViewed,
        orders,
        isLoadingOrders,
        totalOrders,
        status,
        formData,
        setActiveTab,
        setFormData,
        setProfile,
        handleUpdateProfile,
        handleReset,
        handleSignOut,
        initializeProfile,
        router,
    };
}
