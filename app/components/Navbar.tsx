'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { ShoppingBag, User as UserIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AnimatePresence, motion } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import {
    Navbar as AceternityNavbar,
    NavBody,
    NavItems,
} from '@/components/ui/resizable-navbar';
import { useCart } from '@/hooks/useCart';
import InboxTrigger from './InboxTrigger';

function UserAvatar({ user, avatarUrl }: { user: User; avatarUrl: string | null }) {
    const [imageLoaded, setImageLoaded] = useState(false);
    const metaFirstName =
        typeof user.user_metadata?.first_name === 'string'
            ? user.user_metadata.first_name
            : '';
    const initial = (metaFirstName || user.email || 'U')[0]?.toUpperCase() ?? 'U';

    return (
        <Link href="/profile" aria-label="Open profile">
            <div
                className={`w-9 h-9 rounded-full flex items-center justify-center text-white font-semibold text-sm hover:opacity-85 transition-opacity overflow-hidden relative ${
                    avatarUrl ? 'bg-neutral-100' : 'bg-sai-pink-dark'
                }`}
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
                        {!imageLoaded && <div className="absolute inset-0 bg-neutral-200 animate-pulse" />}
                    </>
                ) : (
                    initial
                )}
            </div>
        </Link>
    );
}

const NAV_ITEMS = [
    { name: 'Home', link: '/' },
    { name: 'Custom Cakes', link: '/custom-cakes' },
    { name: 'Other Treats', link: '/other-treats' },
];

export default function Navbar() {
    const pathname = usePathname();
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

        const handleScroll = () => setScrolled(window.scrollY > 100);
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

    if (pathname?.startsWith('/admin')) return null;

    const isLoginPage = pathname === '/login';

    return (
        <AceternityNavbar className={`top-2 text-sai-charcoal ${isLoginPage ? 'hidden lg:block' : ''}`}>
            <NavBody className="py-1 px-4 h-12">
                <Link href="/" className="relative z-20 mr-4 flex items-center space-x-3 w-[220px]">
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt="Sugar And Icing"
                        width={32}
                        height={32}
                        className="object-contain flex-shrink-0"
                    />
                    <div className="relative h-7 w-full overflow-hidden flex items-center">
                        <AnimatePresence mode="wait">
                            <motion.span
                                key={scrolled ? 'short' : 'full'}
                                initial={{ y: -16, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                exit={{ y: 16, opacity: 0 }}
                                transition={{ duration: 0.18 }}
                                className="absolute left-0 font-medium text-[#525252] whitespace-nowrap text-lg"
                            >
                                {scrolled ? 'SAI' : 'Sugar And Icing'}
                            </motion.span>
                        </AnimatePresence>
                    </div>
                </Link>

                <NavItems items={NAV_ITEMS} pathname={pathname} />

                <div className="relative z-20 flex items-center gap-4">
                    <InboxTrigger userId={user?.id} />
                    <CartTriggerButton pathname={pathname} />

                    {authLoading ? (
                        <div className="w-9 h-9 rounded-full bg-neutral-200 animate-pulse" />
                    ) : user ? (
                        <UserAvatar user={user} avatarUrl={avatarUrl} />
                    ) : (
                        <Link href="/login" className="group p-1" aria-label="Sign in">
                            <UserIcon
                                className={`w-5 h-5 transition-colors ${
                                    pathname === '/login' ? 'text-sai-pink-dark' : 'text-sai-charcoal group-hover:text-sai-pink-dark'
                                }`}
                                strokeWidth={2}
                                aria-hidden="true"
                            />
                        </Link>
                    )}
                </div>
            </NavBody>
        </AceternityNavbar>
    );
}

function CartTriggerButton({ pathname }: { pathname?: string }) {
    const { totalItems, isLoading } = useCart();
    const count = totalItems();

    return (
        <Link href="/cart" className="relative group p-1" aria-label="Open cart">
            <ShoppingBag
                className={`w-5 h-5 transition-colors ${
                    pathname === '/cart' ? 'text-sai-pink-dark' : 'text-sai-charcoal group-hover:text-sai-pink-dark'
                }`}
                strokeWidth={2}
                aria-hidden="true"
            />
            {!isLoading && count > 0 && (
                <span className="absolute -top-1 -right-1 bg-sai-pink-dark text-white text-[10px] font-bold h-4 w-4 rounded-full flex items-center justify-center">
                    {count}
                </span>
            )}
        </Link>
    );
}
