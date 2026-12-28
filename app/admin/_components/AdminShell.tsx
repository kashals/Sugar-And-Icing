'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, PanelLeftOpen } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { getSafeAdminReturnPath } from '@/lib/utils';
import { AdminSidebar, type AdminIdentity } from './AdminSidebar';
import { AdminMobileMenu } from './AdminMobileMenu';

function AdminMobileBackLink({ fallbackHref }: { fallbackHref: string }) {
    const searchParams = useSearchParams();
    const safeReturn = getSafeAdminReturnPath(searchParams.get('from'));
    return (
        <Link
            href={safeReturn ?? fallbackHref}
            aria-label="Go back"
            className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle hover:text-rose transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
        >
            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
        </Link>
    );
}

function getSectionTitle(pathname: string): string {
    if (pathname === '/admin') return 'Overview';
    if (pathname.startsWith('/admin/orders/new')) return 'New order';
    if (pathname.startsWith('/admin/orders/')) return 'Order details';
    if (pathname.startsWith('/admin/orders')) return 'Orders';
    if (pathname.startsWith('/admin/messages')) return 'Messages';
    if (pathname.startsWith('/admin/products/new')) return 'New product';
    if (pathname.startsWith('/admin/products/')) return 'Edit product';
    if (pathname.startsWith('/admin/products')) return 'Products';
    if (pathname.startsWith('/admin/inventory')) return 'Inventory';
    if (pathname.startsWith('/admin/customers/')) return 'Customer';
    if (pathname.startsWith('/admin/customers')) return 'Customers';
    if (pathname.startsWith('/admin/analytics')) return 'Analytics';
    if (pathname.startsWith('/admin/settings')) return 'Settings';
    return 'Admin';
}

function getParentHref(pathname: string): string | null {
    if (pathname === '/admin' || pathname === '/admin/') return null;
    if (pathname.startsWith('/admin/orders/')) return '/admin/orders';
    if (pathname.startsWith('/admin/products/')) return '/admin/products';
    if (pathname.startsWith('/admin/customers/')) return '/admin/customers';
    return '/admin';
}

export function AdminShell({
    admin,
    pendingOrdersCount = 0,
    unreadMessagesCount = 0,
    children,
}: {
    admin: AdminIdentity;
    pendingOrdersCount?: number;
    unreadMessagesCount?: number;
    children: React.ReactNode;
}) {
    const pathname = usePathname();
    const [isDesktopOpen, setIsDesktopOpen] = useState(true);
    const [openMenuPathname, setOpenMenuPathname] = useState<string | null>(null);
    const [liveUnreadMessages, setLiveUnreadMessages] = useState(unreadMessagesCount);
    const isMobileMenuOpen = openMenuPathname === pathname;

    const refreshUnreadMessages = useCallback(async () => {
        const supabase = createClient();
        const { data, error } = await supabase
            .from('chat_conversations')
            .select('admin_unread_count')
            .gt('admin_unread_count', 0);
        if (error) return;
        const total = (data ?? []).reduce(
            (sum, row) => sum + (row.admin_unread_count ?? 0),
            0
        );
        setLiveUnreadMessages(total);
    }, []);

    useEffect(() => {
        const handleRefresh = () => {
            void refreshUnreadMessages();
        };

        handleRefresh();
        window.addEventListener('chat-unread-updated', handleRefresh);
        window.addEventListener('notifications-updated', handleRefresh);

        const supabase = createClient();
        const channel = supabase
            .channel('admin-shell-unread-messages')
            .on(
                'postgres_changes',
                { event: '*', schema: 'public', table: 'chat_conversations' },
                handleRefresh
            )
            .subscribe();

        return () => {
            window.removeEventListener('chat-unread-updated', handleRefresh);
            window.removeEventListener('notifications-updated', handleRefresh);
            void supabase.removeChannel(channel);
        };
    }, [refreshUnreadMessages]);

    const closeMobileMenu = () => setOpenMenuPathname(null);
    const toggleMobileMenu = () =>
        setOpenMenuPathname((prev) => (prev === pathname ? null : pathname));

    const sectionTitle = getSectionTitle(pathname);
    const parentHref = getParentHref(pathname);
    const isFullBleedPage = pathname.startsWith('/admin/messages');

    return (
        <div className={`flex bg-admin-bg text-ink ${isFullBleedPage ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'}`}>
            <aside
                aria-hidden={!isDesktopOpen}
                className={`hidden lg:flex flex-col shrink-0 bg-surface border-r border-hairline overflow-hidden sticky top-0 h-screen print:hidden transition-[width,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                    isDesktopOpen ? 'w-[252px]' : 'w-0 border-r-transparent'
                }`}
            >
                <div
                    className={`w-[252px] h-full transition-[transform,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isDesktopOpen ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0 pointer-events-none'
                    }`}
                >
                    <AdminSidebar
                        admin={admin}
                        pendingOrdersCount={pendingOrdersCount}
                        unreadMessagesCount={liveUnreadMessages}
                        onClose={() => setIsDesktopOpen(false)}
                    />
                </div>
            </aside>

            <div className="flex-1 min-w-0 flex flex-col">
                <header
                    className={`fixed top-0 inset-x-0 z-50 px-4 sm:px-6 h-14 flex items-center justify-between lg:hidden print:hidden transition-colors duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isMobileMenuOpen
                            ? 'bg-transparent border-b border-transparent text-ink'
                            : 'bg-surface/95 backdrop-blur-md border-b border-hairline text-ink'
                    }`}
                >
                    <div className="flex items-center gap-2 min-w-0">
                        {parentHref && !isMobileMenuOpen ? (
                            <>
                                <Suspense
                                    fallback={
                                        <Link
                                            href={parentHref}
                                            aria-label="Go back"
                                            className="w-10 h-10 -ml-2 inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle hover:text-rose transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25"
                                        >
                                            <ArrowLeft className="w-[18px] h-[18px]" strokeWidth={1.8} aria-hidden="true" />
                                        </Link>
                                    }
                                >
                                    <AdminMobileBackLink fallbackHref={parentHref} />
                                </Suspense>
                                <span className="font-serif font-medium text-[19px] leading-none text-ink truncate">
                                    {sectionTitle}
                                </span>
                            </>
                        ) : (
                            <>
                                <Link
                                    href="/admin"
                                    onClick={closeMobileMenu}
                                    className="flex items-center gap-2 shrink-0"
                                >
                                    <Image src="/images/logo/icon-pink.svg" alt="" width={24} height={24} />
                                    <span
                                        translate="no"
                                        className="font-serif font-medium text-base text-ink"
                                    >
                                        Sugar &amp; Icing
                                    </span>
                                </Link>
                                <span
                                    aria-hidden="true"
                                    className={`transition-opacity duration-200 ${
                                        isMobileMenuOpen ? 'opacity-0' : 'text-border-strong opacity-100'
                                    }`}
                                >
                                    /
                                </span>
                                <span
                                    className={`text-sm font-medium truncate transition-opacity duration-200 ${
                                        isMobileMenuOpen ? 'opacity-0' : 'text-ink-secondary opacity-100'
                                    }`}
                                >
                                    {sectionTitle}
                                </span>
                            </>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={toggleMobileMenu}
                        aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        aria-expanded={isMobileMenuOpen}
                        aria-controls="admin-mobile-menu"
                        className="relative w-10 h-10 -mr-1.5 inline-flex items-center justify-center rounded-xl text-ink hover:bg-subtle transition-colors duration-200 shrink-0"
                    >
                        {!isMobileMenuOpen && liveUnreadMessages > 0 && (
                            <span
                                aria-label={`${liveUnreadMessages} unread messages`}
                                className="absolute top-2 right-1.5 w-2 h-2 rounded-full bg-rose ring-2 ring-surface"
                            />
                        )}
                        <span className="relative w-5 h-5 block" aria-hidden="true">
                            <span
                                className={`absolute left-0 right-0 top-1/2 -mt-[0.875px] h-[1.75px] rounded-full bg-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isMobileMenuOpen
                                        ? 'translate-y-0 rotate-45'
                                        : '-translate-y-[6px] rotate-0'
                                }`}
                            />
                            <span
                                className={`absolute left-0 right-0 top-1/2 -mt-[0.875px] h-[1.75px] rounded-full bg-ink transition-[transform,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isMobileMenuOpen
                                        ? 'opacity-0 scale-x-0'
                                        : 'opacity-100 scale-x-100'
                                }`}
                            />
                            <span
                                className={`absolute left-0 right-0 top-1/2 -mt-[0.875px] h-[1.75px] rounded-full bg-ink transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                                    isMobileMenuOpen
                                        ? 'translate-y-0 -rotate-45'
                                        : 'translate-y-[6px] rotate-0'
                                }`}
                            />
                        </span>
                    </button>
                </header>

                <AdminMobileMenu
                    isOpen={isMobileMenuOpen}
                    onClose={closeMobileMenu}
                    admin={admin}
                    pendingOrdersCount={pendingOrdersCount}
                    unreadMessagesCount={liveUnreadMessages}
                />

                <AnimatePresence initial={false}>
                    {!isDesktopOpen && (
                        <motion.div
                            key="desktop-sidebar-reopen"
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -10 }}
                            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                            className={`hidden lg:flex items-center print:hidden ${
                                isFullBleedPage
                                    ? 'fixed bottom-4 left-4 z-40'
                                    : 'px-8 pt-5'
                            }`}
                        >
                            <button
                                type="button"
                                onClick={() => setIsDesktopOpen(true)}
                                className={`inline-flex items-center gap-2 h-9 px-3 bg-surface border border-hairline rounded-[10px] text-xs font-medium text-ink hover:bg-subtle transition-colors ${
                                    isFullBleedPage ? 'shadow-[var(--shadow-card)]' : ''
                                }`}
                                aria-label="Open sidebar"
                            >
                                <PanelLeftOpen className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                Menu
                            </button>
                        </motion.div>
                    )}
                </AnimatePresence>

                <main
                    className={
                        isFullBleedPage
                            ? 'flex-1 min-w-0 h-[100dvh] pt-14 p-0 lg:pt-0 lg:p-0 overflow-hidden flex flex-col'
                            : 'flex-1 px-4 pt-[76px] pb-14 sm:px-6 sm:pt-20 lg:p-8 min-w-0'
                    }
                >
                    {children}
                </main>
            </div>
        </div>
    );
}
