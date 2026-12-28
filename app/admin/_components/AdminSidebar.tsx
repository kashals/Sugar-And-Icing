'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
    LayoutDashboard,
    Cake,
    ShoppingBag,
    MessageSquare,
    Users,
    BarChart3,
    Settings,
    Package,
    LogOut,
    PanelLeftClose,
    ExternalLink,
    Loader2,
} from 'lucide-react';
import { cn, getInitials } from '@/lib/utils';
import { signOut } from '@/lib/auth';

export interface AdminIdentity {
    name: string;
    email: string;
    avatarUrl: string | null;
}

export const ADMIN_OPERATIONS_NAV_ITEMS = [
    { name: 'Overview', href: '/admin', icon: LayoutDashboard },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingBag },
    { name: 'Messages', href: '/admin/messages', icon: MessageSquare },
    { name: 'Products', href: '/admin/products', icon: Cake },
    { name: 'Inventory', href: '/admin/inventory', icon: Package },
    { name: 'Customers', href: '/admin/customers', icon: Users },
    { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
] as const;

export function AdminSidebar({
    admin,
    pendingOrdersCount = 0,
    unreadMessagesCount = 0,
    onClose,
    onNavigate,
}: {
    admin: AdminIdentity;
    pendingOrdersCount?: number;
    unreadMessagesCount?: number;
    onClose?: () => void;
    onNavigate?: () => void;
}) {
    const pathname = usePathname();
    const router = useRouter();
    const [signingOut, setSigningOut] = useState(false);

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
            router.push('/login');
            router.refresh();
        } catch {
            setSigningOut(false);
        }
    };

    const isSettingsActive = pathname === '/admin/settings' || pathname.startsWith('/admin/settings/');

    return (
        <div className="flex flex-col w-full h-full bg-surface py-5">
            <div className="flex items-center justify-between mb-6 px-4">
                <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt=""
                        width={26}
                        height={26}
                        className="object-contain shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                        <span translate="no" className="font-serif font-medium text-[18px] leading-tight text-ink truncate">
                            Sugar &amp; Icing
                        </span>
                        <span className="text-[11px] font-medium text-ink-muted">Operations</span>
                    </div>
                </Link>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="w-8 h-8 flex items-center justify-center text-ink-muted hover:bg-subtle hover:text-ink rounded-lg transition-colors"
                        aria-label="Collapse sidebar"
                    >
                        <PanelLeftClose className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                )}
            </div>

            <div className="px-4 mb-2">
                <p className="text-[11px] font-medium text-ink-muted px-2">Operations</p>
            </div>

            <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto px-3">
                {ADMIN_OPERATIONS_NAV_ITEMS.map((item) => {
                    const isActive =
                        pathname === item.href || (item.href !== '/admin' && pathname.startsWith(`${item.href}`));
                    const showOrdersBadge = item.href === '/admin/orders' && pendingOrdersCount > 0;
                    const showMessagesBadge = item.href === '/admin/messages' && unreadMessagesCount > 0;
                    const badgeCount = showOrdersBadge ? pendingOrdersCount : showMessagesBadge ? unreadMessagesCount : 0;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={onNavigate}
                            className={cn(
                                'flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-sm font-medium transition-colors',
                                isActive
                                    ? 'bg-blush text-rose'
                                    : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                            )}
                        >
                            <item.icon
                                className={cn('h-4 w-4 shrink-0', isActive ? 'text-rose' : 'text-ink-muted')}
                                strokeWidth={1.6}
                                aria-hidden="true"
                            />
                            <span className="flex-1 truncate">{item.name}</span>
                            {badgeCount > 0 && (
                                <span
                                    aria-label={
                                        showOrdersBadge
                                            ? `${badgeCount} pending orders`
                                            : `${badgeCount} unread messages`
                                    }
                                    className="bg-rose text-surface text-[11px] font-semibold min-w-[20px] h-5 px-1.5 rounded-full inline-flex items-center justify-center tabular-nums"
                                >
                                    {badgeCount > 99 ? '99+' : badgeCount}
                                </span>
                            )}
                        </Link>
                    );
                })}
            </nav>

            <div className="mt-auto pt-4 border-t border-hairline space-y-1 px-3">
                <p className="text-[11px] font-medium text-ink-muted px-3 pb-1">Store</p>

                <Link
                    href="/admin/settings"
                    onClick={onNavigate}
                    className={cn(
                        'flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-sm font-medium transition-colors',
                        isSettingsActive
                            ? 'bg-blush text-rose'
                            : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                    )}
                >
                    <Settings
                        className={cn('h-4 w-4 shrink-0', isSettingsActive ? 'text-rose' : 'text-ink-muted')}
                        strokeWidth={1.6}
                        aria-hidden="true"
                    />
                    Settings
                </Link>

                <Link
                    href="/"
                    onClick={onNavigate}
                    className="flex items-center gap-2.5 px-3 h-10 rounded-[10px] text-sm font-medium text-ink-secondary hover:bg-subtle hover:text-ink transition-colors"
                >
                    <ExternalLink className="h-4 w-4 shrink-0 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                    View storefront
                </Link>

                <div className="pt-3 mt-2 border-t border-hairline">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-[12px] bg-canvas border border-hairline shadow-[var(--shadow-soft)]">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-blush flex items-center justify-center overflow-hidden shrink-0">
                                {admin.avatarUrl ? (
                                    <Image
                                        src={admin.avatarUrl}
                                        alt={admin.name}
                                        width={32}
                                        height={32}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-rose font-semibold text-xs">
                                        {getInitials(admin.name, undefined, admin.email)}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-xs font-semibold text-ink truncate">{admin.name}</span>
                                <span className="text-[11px] text-ink-muted truncate">{admin.email}</span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleSignOut()}
                            disabled={signingOut}
                            aria-label="Sign out"
                            title="Sign out"
                            className="w-8 h-8 flex items-center justify-center rounded-lg text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] transition-colors shrink-0 disabled:opacity-50"
                        >
                            {signingOut ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                                <LogOut className="h-3.5 w-3.5" strokeWidth={1.6} aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
