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
    const { totalItems } = useCart();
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
                if (!active) return;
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
    }, []);

    const itemCount = mounted ? totalItems() : 0;

    if (pathname?.startsWith('/rate-order') || pathname?.startsWith('/admin')) {
        return null;
    }

    const navItems = [
        { href: '/', label: 'Home', icon: Home },
        { href: '/custom-cakes', label: 'Cakes', icon: CakeSlice },
        { href: '/other-treats', label: 'Treats', icon: Cookie },
        { href: '/cart', label: 'Cart', icon: ShoppingBag, isCart: true },
        { href: '/profile', label: 'Account', icon: User, isProfile: true },
    ];

    return (
        <nav
            aria-label="Mobile navigation"
            className="fixed bottom-0 inset-x-0 z-40 lg:hidden bg-surface/95 backdrop-blur-md border-t border-hairline pb-[env(safe-area-inset-bottom)]"
        >
            <div className="grid grid-cols-5 max-w-lg mx-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive =
                        item.href === '/'
                            ? pathname === '/'
                            : pathname?.startsWith(item.href) ||
                              (item.isProfile && pathname === '/login');

                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-label={item.isCart ? `Cart (${itemCount} items)` : item.label}
                            className={`relative min-h-[56px] flex flex-col items-center justify-center gap-1 transition-colors ${
                                isActive ? 'text-rose' : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                            {isActive && (
                                <span
                                    className="absolute top-0 inset-x-4 h-[2px] bg-rose rounded-full"
                                    aria-hidden="true"
                                />
                            )}
                            <span className="relative flex items-center justify-center">
                                {item.isProfile && avatarUrl ? (
                                    <span
                                        className={`w-5 h-5 rounded-full relative overflow-hidden block ${
                                            isActive ? 'ring-2 ring-rose' : ''
                                        }`}
                                    >
                                        <Image src={avatarUrl} alt="" fill sizes="20px" className="object-cover" />
                                    </span>
                                ) : (
                                    <Icon className="w-[18px] h-[18px]" strokeWidth={isActive ? 2 : 1.5} aria-hidden="true" />
                                )}

                                {item.isCart && itemCount > 0 && (
                                    <span className="absolute -top-1.5 -right-2.5 bg-rose text-surface text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                                        {itemCount}
                                    </span>
                                )}

                                {mounted && item.isProfile && unreadCount > 0 && (
                                    <span className="absolute -top-0.5 -right-1 w-2 h-2 bg-rose rounded-full ring-2 ring-surface" aria-hidden="true" />
                                )}
                            </span>
                            <span className="text-[11px] font-medium leading-none">{item.label}</span>
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
