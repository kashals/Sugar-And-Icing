'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Home, FileText, ShoppingCart, CakeSlice, User } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export default function BottomNav() {
    const supabase = createClient();
    const pathname = usePathname();
    const { totalItems } = useCart();
    const [mounted, setMounted] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

    useEffect(() => {
        let active = true;
        const rafId = window.requestAnimationFrame(() => {
            if (active) setMounted(true);
        });

        const fetchData = async () => {
            const { data: { user: currentUser } } = await supabase.auth.getUser();

            if (currentUser) {
                const [{ count }, { data }] = await Promise.all([
                    supabase
                        .from('notifications')
                        .select('*', { count: 'exact', head: true })
                        .eq('user_id', currentUser.id)
                        .eq('read', false),
                    supabase
                        .from('profiles')
                        .select('avatar_url')
                        .eq('id', currentUser.id)
                        .single(),
                ]);
                setUnreadCount(count ?? 0);
                setAvatarUrl(data?.avatar_url ?? null);
            } else {
                setUnreadCount(0);
                setAvatarUrl(null);
            }
        };

        void fetchData();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') void fetchData();
            if (event === 'SIGNED_OUT') {
                setUnreadCount(0);
                setAvatarUrl(null);
            }
        });

        const refreshHandler = () => { void fetchData(); };
        window.addEventListener('profile-updated', refreshHandler);
        window.addEventListener('notifications-updated', refreshHandler);

        return () => {
            active = false;
            window.cancelAnimationFrame(rafId);
            subscription.unsubscribe();
            window.removeEventListener('profile-updated', refreshHandler);
            window.removeEventListener('notifications-updated', refreshHandler);
        };
    }, [supabase]);

    const itemCount = mounted ? totalItems() : 0;

    if (pathname?.startsWith('/rate-order') || pathname?.startsWith('/admin')) {
        return null;
    }

    const navItems: Array<{
        href: string;
        label: string;
        icon: typeof Home;
        hasBadge?: boolean;
    }> = [
        { href: '/', label: 'Home', icon: Home },
        { href: '/custom-cakes', label: 'Cakes', icon: CakeSlice },
        { href: '/cart', label: 'Cart', icon: ShoppingCart },
        { href: '/other-treats', label: 'Treats', icon: FileText },
        { href: '/profile', label: 'Profile', icon: User, hasBadge: true },
    ];

    return (
        <nav
            aria-label="Mobile navigation"
            className="fixed bottom-4 left-0 right-0 z-[1000] flex justify-center px-4 lg:hidden"
        >
            <div className="bg-white/95 backdrop-blur-md border border-neutral-200 shadow-lg rounded-2xl px-4 py-2 flex items-center relative max-w-md w-full">
                <div className="flex-1 flex justify-around gap-2">
                    {navItems.slice(0, 2).map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href;
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
                            >
                                <Icon
                                    className={`w-5 h-5 ${isActive ? 'text-sai-pink-dark' : 'text-neutral-500'}`}
                                    strokeWidth={isActive ? 2.5 : 2}
                                    aria-hidden="true"
                                />
                                <span className={`text-[10px] font-medium ${isActive ? 'text-sai-pink-dark' : 'text-neutral-600'}`}>
                                    {item.label}
                                </span>
                            </Link>
                        );
                    })}
                </div>

                <div className="flex-1 flex justify-center relative">
                    <Link
                        href="/cart"
                        aria-label={`Cart (${itemCount} items)`}
                        className="flex flex-col items-center gap-1 min-w-[44px]"
                    >
                        <div className="absolute -top-8 left-1/2 -translate-x-1/2">
                            <div className="w-14 h-14 rounded-full bg-sai-charcoal shadow-lg flex items-center justify-center relative transition-transform active:scale-95">
                                <ShoppingCart className="w-6 h-6 text-white" strokeWidth={2.2} aria-hidden="true" />
                                {itemCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-sai-pink-dark text-white text-[10px] font-bold h-5 w-5 rounded-full flex items-center justify-center">
                                        {itemCount}
                                    </span>
                                )}
                            </div>
                        </div>
                        <div className="h-6" />
                        <span className="text-[10px] font-medium text-sai-charcoal">Cart</span>
                    </Link>
                </div>

                <div className="flex-1 flex justify-around gap-2">
                    {navItems.slice(3, 5).map((item) => {
                        const Icon = item.icon;
                        const isActive = pathname === item.href || (item.href === '/profile' && pathname === '/login');
                        const isProfileItem = item.label === 'Profile';

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className="min-w-[44px] min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors"
                            >
                                <div className="relative">
                                    {isProfileItem && avatarUrl ? (
                                        <div className={`w-6 h-6 rounded-full relative overflow-hidden ${isActive ? 'ring-2 ring-sai-pink-dark' : ''}`}>
                                            <Image src={avatarUrl} alt="" fill className="object-cover" />
                                        </div>
                                    ) : (
                                        <Icon
                                            className={`w-5 h-5 ${isActive ? 'text-sai-pink-dark' : 'text-neutral-500'}`}
                                            strokeWidth={isActive ? 2.5 : 2}
                                            aria-hidden="true"
                                        />
                                    )}

                                    {mounted && item.hasBadge && unreadCount > 0 && (
                                        <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-sai-pink-dark border-2 border-white rounded-full" />
                                    )}
                                </div>

                                <span className={`text-[10px] font-medium ${isActive ? 'text-sai-pink-dark' : 'text-neutral-600'}`}>
                                    {item.label}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
}
