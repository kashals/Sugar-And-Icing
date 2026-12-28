'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ExternalLink, Loader2, LogOut } from 'lucide-react';
import { signOut } from '@/lib/auth';
import { ADMIN_OPERATIONS_NAV_ITEMS, type AdminIdentity } from './AdminSidebar';

interface AdminMobileMenuProps {
    isOpen: boolean;
    onClose: () => void;
    admin: AdminIdentity;
    pendingOrdersCount: number;
    unreadMessagesCount?: number;
}

const MENU_ITEMS = [
    ...ADMIN_OPERATIONS_NAV_ITEMS.map(({ name, href }) => ({ name, href })),
    { name: 'Settings', href: '/admin/settings' },
];

export function AdminMobileMenu({
    isOpen,
    onClose,
    admin,
    pendingOrdersCount,
    unreadMessagesCount = 0,
}: AdminMobileMenuProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [signingOut, setSigningOut] = useState(false);
    const overlayRef = useRef<HTMLDivElement>(null);
    const navigatedRef = useRef(false);

    useEffect(() => {
        if (!isOpen) return;

        navigatedRef.current = false;
        const scrollY = window.scrollY;
        const html = document.documentElement;
        const body = document.body;

        const prevHtmlOverflow = html.style.overflow;
        const prevHtmlOverscroll = html.style.overscrollBehavior;
        const prevHtmlHeight = html.style.height;
        const prevHtmlScrollBehavior = html.style.scrollBehavior;
        const prevBodyOverflow = body.style.overflow;
        const prevBodyOverscroll = body.style.overscrollBehavior;
        const prevBodyPosition = body.style.position;
        const prevBodyTop = body.style.top;
        const prevBodyLeft = body.style.left;
        const prevBodyRight = body.style.right;
        const prevBodyWidth = body.style.width;

        html.style.overflow = 'hidden';
        html.style.overscrollBehavior = 'none';
        html.style.height = '100%';
        body.style.overflow = 'hidden';
        body.style.overscrollBehavior = 'none';
        body.style.position = 'fixed';
        body.style.top = `-${scrollY}px`;
        body.style.left = '0';
        body.style.right = '0';
        body.style.width = '100%';

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                onClose();
            }
        };

        const handleScrollBlock = (event: WheelEvent | TouchEvent) => {
            const overlay = overlayRef.current;
            if (!overlay || overlay.scrollHeight <= overlay.clientHeight) {
                event.preventDefault();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        window.addEventListener('wheel', handleScrollBlock, { passive: false });
        window.addEventListener('touchmove', handleScrollBlock, { passive: false });

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            window.removeEventListener('wheel', handleScrollBlock);
            window.removeEventListener('touchmove', handleScrollBlock);

            html.style.overflow = prevHtmlOverflow;
            html.style.overscrollBehavior = prevHtmlOverscroll;
            html.style.height = prevHtmlHeight;
            body.style.overflow = prevBodyOverflow;
            body.style.overscrollBehavior = prevBodyOverscroll;
            body.style.position = prevBodyPosition;
            body.style.top = prevBodyTop;
            body.style.left = prevBodyLeft;
            body.style.right = prevBodyRight;
            body.style.width = prevBodyWidth;

            if (!navigatedRef.current) {
                html.style.scrollBehavior = 'auto';
                window.scrollTo(0, scrollY);
                html.style.scrollBehavior = prevHtmlScrollBehavior;
            }
        };
    }, [isOpen, onClose]);

    const handleNavigate = (href: string) => {
        if (href !== pathname) {
            navigatedRef.current = true;
        }
        onClose();
    };

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
            navigatedRef.current = true;
            onClose();
            router.push('/login');
            router.refresh();
        } catch {
            setSigningOut(false);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <motion.div
                    ref={overlayRef}
                    id="admin-mobile-menu"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Admin navigation menu"
                    initial={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.4 }}
                    animate={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
                    exit={{ clipPath: 'inset(0% 0% 100% 0%)', opacity: 0.4 }}
                    transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                    className="fixed inset-0 z-40 bg-canvas text-ink flex flex-col justify-between pt-24 pb-[calc(env(safe-area-inset-bottom)+28px)] px-7 sm:px-10 lg:hidden overflow-y-auto overscroll-none print:hidden"
                >
                    <nav
                        aria-label="Mobile admin navigation"
                        className="flex-1 flex flex-col justify-center items-end gap-5 py-6"
                    >
                        {MENU_ITEMS.map((item, index) => {
                            const isActive =
                                item.href === '/admin'
                                    ? pathname === '/admin'
                                    : pathname.startsWith(item.href);
                            const isOrdersWithBadge =
                                item.href === '/admin/orders' && pendingOrdersCount > 0;
                            const isMessagesWithBadge =
                                item.href === '/admin/messages' && unreadMessagesCount > 0;
                            const badgeCount = isOrdersWithBadge
                                ? pendingOrdersCount
                                : isMessagesWithBadge
                                  ? unreadMessagesCount
                                  : 0;
                            const isSettings = item.href === '/admin/settings';

                            return (
                                <motion.div
                                    key={item.href}
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -6 }}
                                    transition={{
                                        duration: 0.24,
                                        delay: 0.05 + index * 0.03,
                                        ease: [0.22, 1, 0.36, 1],
                                    }}
                                    className={isSettings ? 'pt-3' : undefined}
                                >
                                    <Link
                                        href={item.href}
                                        onClick={() => handleNavigate(item.href)}
                                        aria-current={isActive ? 'page' : undefined}
                                        className={`group inline-flex items-center gap-3 text-[24px] sm:text-[28px] font-semibold uppercase tracking-[0.07em] leading-none transition-colors ${
                                            isActive
                                                ? 'text-rose'
                                                : 'text-ink/40 hover:text-ink'
                                        }`}
                                    >
                                        {badgeCount > 0 && (
                                            <span
                                                aria-label={
                                                    isOrdersWithBadge
                                                        ? `${badgeCount} pending orders`
                                                        : `${badgeCount} unread messages`
                                                }
                                                className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-rose text-surface text-xs font-semibold tracking-normal tabular-nums"
                                            >
                                                {badgeCount > 99 ? '99+' : badgeCount}
                                            </span>
                                        )}
                                        {isActive && (
                                            <span
                                                aria-hidden="true"
                                                className="w-2 h-2 rounded-full bg-rose shrink-0"
                                            />
                                        )}
                                        <span>{item.name}</span>
                                    </Link>
                                </motion.div>
                            );
                        })}
                    </nav>

                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 6 }}
                        transition={{ duration: 0.22, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
                        className="pt-6 border-t border-hairline flex items-center justify-between gap-4"
                    >
                        <div className="min-w-0">
                            <p className="text-xs font-medium text-ink truncate">{admin.name}</p>
                            <p className="text-[11px] text-ink-muted truncate">{admin.email}</p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                            <Link
                                href="/"
                                onClick={() => handleNavigate('/')}
                                aria-label="View storefront"
                                title="View storefront"
                                className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-ink hover:border-border-strong shadow-[var(--shadow-soft)] transition-colors"
                            >
                                <ExternalLink className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
                            </Link>
                            <button
                                type="button"
                                onClick={() => void handleSignOut()}
                                disabled={signingOut}
                                aria-label="Sign out"
                                title="Sign out"
                                className="w-10 h-10 inline-flex items-center justify-center rounded-full border border-hairline bg-surface text-ink-secondary hover:text-[#9A2C20] hover:border-[#F2C8C4] hover:bg-[#FDF1F0] shadow-[var(--shadow-soft)] transition-colors disabled:opacity-50"
                            >
                                {signingOut ? (
                                    <Loader2 className="w-[18px] h-[18px] animate-spin" aria-hidden="true" />
                                ) : (
                                    <LogOut className="w-[18px] h-[18px]" strokeWidth={1.7} aria-hidden="true" />
                                )}
                            </button>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
