'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import type { RealtimeChannel, User } from '@supabase/supabase-js';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';

const FOCUS_THROTTLE_MS = 60_000;

async function checkOccasionReminders(userId: string) {
    try {
        const [{ fetchUserOccasions }, { checkAndCreateOccasionReminders }] = await Promise.all([
            import('@/lib/services/authService'),
            import('@/lib/services/notificationService'),
        ]);

        const occasions = await fetchUserOccasions(userId);
        if (occasions && occasions.length > 0) {
            await checkAndCreateOccasionReminders(userId, occasions);
        }
    } catch {
        // Non-critical background check
    }
}

export default function AuthSync() {
    const router = useRouter();
    const syncWithUser = useCart((state) => state.syncWithUser);

    useEffect(() => {
        const supabase = createClient();
        void syncWithUser();

        let realtimeChannel: RealtimeChannel | null = null;
        let currentUserId: string | null = null;
        let lastFocusCheck = 0;

        const setupRealtime = (user: User) => {
            if (!user.id || currentUserId === user.id) return;
            currentUserId = user.id;

            void checkOccasionReminders(user.id);

            if (realtimeChannel) {
                void supabase.removeChannel(realtimeChannel);
            }

            if (typeof window === 'undefined' || typeof window.WebSocket === 'undefined') {
                return;
            }

            realtimeChannel = supabase
                .channel(`global-user-changes-${user.id}`)
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'cart_items',
                        filter: `user_id=eq.${user.id}`,
                    },
                    () => {
                        void syncWithUser();
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: 'UPDATE',
                        schema: 'public',
                        table: 'profiles',
                        filter: `id=eq.${user.id}`,
                    },
                    async (payload) => {
                        const next = payload.new as { deactivated_at?: string | null } | null;
                        if (next?.deactivated_at) {
                            useCart.getState().clearLocalCart();
                            clearChatThreadCache();
                            await supabase.auth.signOut();
                            window.location.assign('/login?error=deactivated');
                            return;
                        }
                        window.dispatchEvent(new Event('profile-updated'));
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'addresses',
                        filter: `user_id=eq.${user.id}`,
                    },
                    () => {
                        window.dispatchEvent(new Event('profile-updated'));
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'notifications',
                        filter: `user_id=eq.${user.id}`,
                    },
                    () => {
                        window.dispatchEvent(new Event('notifications-updated'));
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: '*',
                        schema: 'public',
                        table: 'special_occasions',
                        filter: `user_id=eq.${user.id}`,
                    },
                    () => {
                        window.dispatchEvent(new Event('profile-updated'));
                        void checkOccasionReminders(user.id);
                    }
                )
                .on(
                    'postgres_changes',
                    {
                        event: 'DELETE',
                        schema: 'public',
                        table: 'profiles',
                        filter: `id=eq.${user.id}`,
                    },
                    async () => {
                        useCart.getState().clearLocalCart();
                        clearChatThreadCache();
                        await supabase.auth.signOut();
                        router.replace('/');
                        window.location.reload();
                    }
                );

            realtimeChannel.subscribe();
        };

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
                if (session?.user) {
                    if (event === 'SIGNED_IN' && useCart.getState().items.length > 0) {
                        void useCart.getState().mergeLocalCart(session.user.id);
                    } else {
                        void syncWithUser();
                    }
                    setupRealtime(session.user);
                }
            } else if (event === 'SIGNED_OUT') {
                currentUserId = null;
                if (realtimeChannel) {
                    void supabase.removeChannel(realtimeChannel);
                    realtimeChannel = null;
                }
                useCart.getState().clearLocalCart();
                clearChatThreadCache();
                router.refresh();
                router.push('/');
            }
        });

        void supabase.auth.getSession().then(({ data: { session } }) => {
            if (session?.user) {
                setupRealtime(session.user);
            }
        });

        const handleFocus = () => {
            if (!currentUserId) return;
            const now = Date.now();
            if (now - lastFocusCheck < FOCUS_THROTTLE_MS) return;
            lastFocusCheck = now;

            void syncWithUser();
            window.dispatchEvent(new Event('profile-updated'));
            window.dispatchEvent(new Event('notifications-updated'));
            void checkOccasionReminders(currentUserId);
        };

        window.addEventListener('focus', handleFocus);

        return () => {
            subscription.unsubscribe();
            if (realtimeChannel) {
                void supabase.removeChannel(realtimeChannel);
            }
            window.removeEventListener('focus', handleFocus);
        };
    }, [router, syncWithUser]);

    return null;
}
