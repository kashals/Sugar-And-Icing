'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { Home, Cookie, ShoppingBag, CakeSlice, User } from 'lucide-react';
import { useCart } from '@/hooks/useCart';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';

export default function BottomNav() {
    const pathname = usePathname();
    const count = useCart((s) => s.items.length);
    const isLoading = useCart((s) => s.isLoading);
    const [mounted, setMounted] = useState(false);
    const [unreadCount, setUnreadCount] = useState(0);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

    useEffect(() => {
        const supabase = createClient();
        let active = true;
        const rafId = window.requestAnimationFrame(() => {
            if (active) setMounted(true);
        });

        const fetchData = async () => {
            const { data: { user: currentUser } } = await supabase.auth.getUser();
            if (!active) return;

            if (currentUser) {
                const [{ count: unread }, { data }] = await Promise.all([
                    supabase
                        .from('notifications')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', currentUser.id)
                        .eq('read', false),
                    supabase
                        .from('profiles')
                        .select('avatar_url')
                        .eq('id', currentUser.id)
                        .maybeSingle(),
                ]);
                if (!active) return;
                setUnreadCount(unread ?? 0);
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
    }, []);

    const itemCount = mounted && !isLoading ? count : 0;

    if (
        pathname?.startsWith('/rate-order') ||
        pathname?.startsWith('/admin') ||
        pathname?.startsWith('/messages')
    ) {
        return null;
    }

    const leftItems = [
        { href: '/', label: 'Home', icon: Home },
        { href: '/custom-cakes', label: 'Cakes', icon: CakeSlice },
    ];

    const rightItems = [
        { href: '/other-treats', label: 'Treats', icon: Cookie, isProfile: false },
        { href: '/profile', label: 'Account', icon: User, isProfile: true },
    ];

    return (
        <nav
            aria-label="Mobile navigation"
            className="fixed bottom-3.5 inset-x-0 z-40 flex justify-center px-4 lg:hidden pointer-events-none pb-[env(safe-area-inset-bottom)]"
        >
            <div className="pointer-events-auto bg-surface/95 backdrop-blur-md border border-hairline shadow-[0_14px_34px_-10px_rgba(35,26,27,0.22)] rounded-2xl px-3 py-1.5 flex items-center relative max-w-md w-full">
                <div className="flex-1 flex justify-around">
                    {leftItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                            item.href === '/'
                                ? pathname === '/'
                                : Boolean(pathname?.startsWith(item.href));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-label={item.label}
                                className={`min-w-[52px] min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-[10px] transition-colors ${
                                    isActive ? 'text-rose' : 'text-ink-muted hover:text-ink'
                                }`}
                            >
                                <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.1 : 1.7} aria-hidden="true" />
                                <span className="text-[11px] font-medium leading-none">{item.label}</span>
                            </Link>
                        );
                    })}
                </div>

                <div className="flex-1 flex justify-center relative">
                    <Link
                        href="/cart"
                        aria-label={itemCount > 0 ? `Cart (${itemCount} items)` : 'Cart'}
                        className="flex flex-col items-center justify-end min-w-[56px] min-h-[48px] pb-0.5 group"
                    >
                        <div className="absolute -top-7 left-1/2 -translate-x-1/2">
                            <div
                                className={`w-14 h-14 rounded-full shadow-[0_10px_22px_-6px_rgba(35,26,27,0.38)] ring-4 ring-canvas flex items-center justify-center relative transition-colors active:scale-95 ${
                                    pathname === '/cart' ? 'bg-rose text-surface' : 'bg-ink text-surface group-hover:bg-rose'
                                }`}
                            >
                                <ShoppingBag className="w-6 h-6" strokeWidth={1.9} aria-hidden="true" />
                                {itemCount > 0 && (
                                    <span className="absolute -top-1 -right-1 bg-rose text-surface text-[10px] font-semibold min-w-[20px] h-5 px-1 rounded-full flex items-center justify-center tabular-nums border-2 border-surface">
                                        {itemCount > 99 ? '99+' : itemCount}
                                    </span>
                                )}
                            </div>
                        </div>
                        <span className={`text-[11px] font-medium leading-none mt-auto ${pathname === '/cart' ? 'text-rose' : 'text-ink'}`}>
                            Cart
                        </span>
                    </Link>
                </div>

                <div className="flex-1 flex justify-around">
                    {rightItems.map((item) => {
                        const Icon = item.icon;
                        const isActive =
                            Boolean(pathname?.startsWith(item.href)) ||
                            (item.isProfile && (pathname === '/login' || pathname === '/orders' || pathname === '/inbox'));

                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                aria-label={item.label}
                                className={`min-w-[52px] min-h-[48px] flex flex-col items-center justify-center gap-1 rounded-[10px] transition-colors ${
                                    isActive ? 'text-rose' : 'text-ink-muted hover:text-ink'
                                }`}
                            >
                                <span className="relative flex items-center justify-center">
                                    {item.isProfile && avatarUrl ? (
                                        <span
                                            className={`w-[22px] h-[22px] rounded-full relative overflow-hidden block ${
                                                isActive ? 'ring-2 ring-rose' : 'border border-hairline'
                                            }`}
                                        >
                                            <Image src={avatarUrl} alt="" fill sizes="22px" className="object-cover" />
                                        </span>
                                    ) : (
                                        <Icon className="w-[19px] h-[19px]" strokeWidth={isActive ? 2.1 : 1.7} aria-hidden="true" />
                                    )}

                                    {mounted && item.isProfile && unreadCount > 0 && (
                                        <span
                                            className="absolute -top-0.5 -right-1 w-2 h-2 bg-rose rounded-full ring-2 ring-surface"
                                            aria-hidden="true"
                                        />
                                    )}
                                </span>
                                <span className="text-[11px] font-medium leading-none">{item.label}</span>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </nav>
    );
}
