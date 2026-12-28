'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ShoppingBag, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { motion, useReducedMotion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';
import ChatTrigger from './ChatTrigger';
import InboxTrigger from './InboxTrigger';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';

function UserAvatar({ user, avatarUrl }: { user: User; avatarUrl: string | null }) {
    const [imageLoaded, setImageLoaded] = useState(false);
    const metaFirstName =
        typeof user.user_metadata?.first_name === 'string'
            ? user.user_metadata.first_name
            : '';
    const initial = (metaFirstName || user.email || 'U')[0]?.toUpperCase() ?? 'U';

    return (
        <Link
            href="/profile"
            aria-label="Open profile"
            className="w-9 h-9 rounded-full flex items-center justify-center text-surface font-medium text-sm hover:opacity-90 transition-opacity overflow-hidden relative border border-hairline bg-rose"
        >
            {avatarUrl ? (
                <>
                    <Image
                        src={avatarUrl}
                        alt="Profile avatar"
                        fill
                        sizes="36px"
                        className={`object-cover transition-opacity duration-200 ${
                            imageLoaded ? 'opacity-100' : 'opacity-0'
                        }`}
                        onLoad={() => setImageLoaded(true)}
                    />
                    {!imageLoaded && <div className="absolute inset-0 bg-subtle" />}
                </>
            ) : (
                initial
            )}
        </Link>
    );
}

const NAV_ITEMS = [
    { name: 'Home', link: '/' },
    { name: 'Custom cakes', link: '/custom-cakes' },
    { name: 'Other treats', link: '/other-treats' },
];

export default function Navbar() {
    const pathname = usePathname();
    const prefersReduced = useReducedMotion();
    const [user, setUser] = useState<User | null>(null);
    const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
    const [scrolled, setScrolled] = useState(false);
    const [authLoading, setAuthLoading] = useState(true);

    useEffect(() => {
        const supabase = createClient();
        let active = true;

        const fetchProfile = async (userId: string) => {
            try {
                const { data } = await supabase
                    .from('profiles')
                    .select('avatar_url')
                    .eq('id', userId)
                    .single();
                if (active && data) {
                    setAvatarUrl(data.avatar_url);
                }
            } catch {
                // Keep initial avatar fallback if profile lookup fails
            }
        };

        const initAuth = async () => {
            const { data: { session } } = await supabase.auth.getSession();
            if (!active) return;
            if (session?.user) {
                setUser(session.user);
                void fetchProfile(session.user.id);
            }
            setAuthLoading(false);
        };

        void initAuth();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            const currentUser = session?.user ?? null;
            setUser((prev) => (prev?.id === currentUser?.id ? prev : currentUser));

            if (event === 'SIGNED_IN' && currentUser) {
                void fetchProfile(currentUser.id);
            } else if (event === 'SIGNED_OUT') {
                setAvatarUrl(null);
                setAuthLoading(false);
            }
        });

        const handleScroll = () => setScrolled(window.scrollY > 12);
        handleScroll();
        window.addEventListener('scroll', handleScroll, { passive: true });

        const handleProfileUpdate = async () => {
            const { data: { user: currentUser } } = await supabase.auth.getUser();
            if (currentUser?.id) {
                void fetchProfile(currentUser.id);
            }
        };
        window.addEventListener('profile-updated', handleProfileUpdate);

        return () => {
            active = false;
            subscription.unsubscribe();
            window.removeEventListener('scroll', handleScroll);
            window.removeEventListener('profile-updated', handleProfileUpdate);
        };
    }, []);

    if (
        pathname?.startsWith('/admin') ||
        pathname === '/login' ||
        pathname === '/forgot-password' ||
        pathname === '/reset-password'
    ) {
        return null;
    }

    return (
        <header
            className={`hidden lg:block sticky top-0 z-40 w-full h-16 transition-[background-color,border-color,box-shadow] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                scrolled
                    ? 'bg-surface/95 backdrop-blur-md border-b border-hairline shadow-[0_1px_2px_rgba(35,26,27,0.04)]'
                    : 'bg-canvas/85 border-b border-transparent'
            }`}
        >
            <div className="max-w-7xl mx-auto h-full px-6 lg:px-8 flex items-center justify-between gap-6">
                <Link
                    href="/"
                    className="flex items-center gap-2.5 shrink-0 focus-visible:outline-2 focus-visible:outline-rose rounded-md"
                >
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt=""
                        width={28}
                        height={28}
                        className="object-contain shrink-0"
                    />
                    <span translate="no" className="font-serif text-[22px] font-medium tracking-[-0.015em] text-ink whitespace-nowrap">
                        Sugar &amp; Icing
                    </span>
                </Link>

                <nav aria-label="Primary navigation" className="flex items-center gap-1 h-full">
                    {NAV_ITEMS.map((item) => {
                        const isActive =
                            item.link === '/'
                                ? pathname === '/'
                                : pathname?.startsWith(item.link);
                        return (
                            <Link
                                key={item.link}
                                href={item.link}
                                className={`relative h-full inline-flex items-center px-4 text-sm font-medium transition-colors ${
                                    isActive ? 'text-ink' : 'text-ink-secondary hover:text-ink'
                                }`}
                            >
                                {item.name}
                                {isActive && (
                                    <motion.span
                                        layoutId="nav-active-seal"
                                        transition={
                                            prefersReduced
                                                ? { duration: 0 }
                                                : { duration: 0.24, ease: EASE_EDITORIAL }
                                        }
                                        className="absolute bottom-0 left-4 right-4 h-[2px] bg-rose rounded-full"
                                        aria-hidden="true"
                                    />
                                )}
                            </Link>
                        );
                    })}
                </nav>

                <div className="flex items-center gap-3 shrink-0">
                    <ChatTrigger userId={user?.id} />
                    <InboxTrigger userId={user?.id} />
                    <CartTriggerButton pathname={pathname} />

                    <div className="h-5 w-px bg-hairline mx-1" aria-hidden="true" />

                    {authLoading ? (
                        <div className="w-9 h-9 rounded-full bg-subtle" />
                    ) : user ? (
                        <UserAvatar user={user} avatarUrl={avatarUrl} />
                    ) : (
                        <Link
                            href="/login"
                            className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 text-sm font-medium text-ink-secondary hover:text-ink transition-colors rounded-[10px]"
                        >
                            <UserIcon className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            <span>Sign in</span>
                        </Link>
                    )}
                </div>
            </div>
        </header>
    );
}

function CartTriggerButton({ pathname }: { pathname?: string }) {
    const count = useCart((s) => s.items.length);
    const isLoading = useCart((s) => s.isLoading);
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        let active = true;
        const rafId = window.requestAnimationFrame(() => {
            if (active) setMounted(true);
        });
        return () => {
            active = false;
            window.cancelAnimationFrame(rafId);
        };
    }, []);

    const displayCount = mounted && !isLoading ? count : 0;

    return (
        <Link
            href="/cart"
            className={`relative inline-flex items-center justify-center w-9 h-9 rounded-[10px] transition-colors ${
                pathname === '/cart'
                    ? 'bg-blush text-rose'
                    : 'text-ink-secondary hover:text-ink hover:bg-subtle'
            }`}
            aria-label={displayCount > 0 ? `Open cart (${displayCount} items)` : 'Open cart'}
        >
            <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} aria-hidden="true" />
            {displayCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-rose text-surface text-[10px] font-semibold min-w-[16px] h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                    {displayCount}
                </span>
            )}
        </Link>
    );
}
