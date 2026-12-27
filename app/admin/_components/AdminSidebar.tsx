'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
    LayoutDashboard,
    Cake,
    ShoppingBag,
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

const topNavItems = [
    { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { name: 'Products', href: '/admin/products', icon: Cake },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingBag },
    { name: 'Customers', href: '/admin/customers', icon: Users },
    { name: 'Inventory', href: '/admin/inventory', icon: Package },
    { name: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
];

export function AdminSidebar({
    admin,
    onClose,
    onNavigate,
}: {
    admin: AdminIdentity;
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
        <div className="flex flex-col w-full h-full bg-white pt-6">
            <div className="flex items-center justify-between mb-8 px-5">
                <Link href="/admin" onClick={onNavigate} className="flex items-center gap-2.5 min-w-0">
                    <Image
                        src="/images/logo/icon-pink.svg"
                        alt="Sugar And Icing"
                        width={36}
                        height={36}
                        className="object-contain shrink-0"
                    />
                    <div className="flex flex-col min-w-0">
                        <span className="font-serif font-bold text-[16px] tracking-tight leading-tight text-sai-charcoal truncate">
                            Sugar And Icing
                        </span>
                        <span className="text-[11px] font-semibold text-neutral-500">Admin Portal</span>
                    </div>
                </Link>
                {onClose && (
                    <button
                        type="button"
                        onClick={onClose}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center text-neutral-500 hover:bg-neutral-100 hover:text-sai-charcoal rounded-lg transition-colors"
                        aria-label="Collapse sidebar"
                    >
                        <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                    </button>
                )}
            </div>

            <nav aria-label="Admin navigation" className="flex-1 space-y-1 overflow-y-auto">
                {topNavItems.map((item) => {
                    const isActive =
                        pathname === item.href || (item.href !== '/admin' && pathname.startsWith(`${item.href}`));
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            onClick={onNavigate}
                            className={cn(
                                'flex items-center gap-3 px-6 py-3 text-sm font-semibold transition-colors border-l-4 min-h-[44px]',
                                isActive
                                    ? 'bg-sai-pink-light/60 text-sai-pink-dark border-sai-pink-dark'
                                    : 'border-transparent text-neutral-600 hover:bg-neutral-50 hover:text-sai-charcoal'
                            )}
                        >
                            <item.icon
                                className={cn('h-4 w-4 shrink-0', isActive ? 'text-sai-pink-dark' : 'text-neutral-500')}
                                strokeWidth={isActive ? 2.5 : 2}
                                aria-hidden="true"
                            />
                            {item.name}
                        </Link>
                    );
                })}
            </nav>

            <div className="mt-auto border-t border-neutral-100 pt-3">
                <Link
                    href="/admin/settings"
                    onClick={onNavigate}
                    className={cn(
                        'flex items-center gap-3 px-6 py-3 text-sm font-semibold transition-colors border-l-4 min-h-[44px]',
                        isSettingsActive
                            ? 'bg-sai-pink-light/60 text-sai-pink-dark border-sai-pink-dark'
                            : 'border-transparent text-neutral-600 hover:bg-neutral-50 hover:text-sai-charcoal'
                    )}
                >
                    <Settings
                        className={cn('h-4 w-4 shrink-0', isSettingsActive ? 'text-sai-pink-dark' : 'text-neutral-500')}
                        aria-hidden="true"
                    />
                    Settings
                </Link>

                <Link
                    href="/"
                    onClick={onNavigate}
                    className="flex items-center gap-3 px-6 py-3 text-sm font-medium text-neutral-600 hover:bg-neutral-50 hover:text-sai-charcoal transition-colors border-l-4 border-transparent min-h-[44px]"
                >
                    <ExternalLink className="h-4 w-4 shrink-0 text-neutral-500" aria-hidden="true" />
                    View Storefront
                </Link>

                <div className="p-4 mt-1 border-t border-neutral-100">
                    <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-neutral-200 bg-neutral-50/70">
                        <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-full bg-sai-pink-light flex items-center justify-center overflow-hidden shrink-0">
                                {admin.avatarUrl ? (
                                    <Image
                                        src={admin.avatarUrl}
                                        alt={admin.name}
                                        width={36}
                                        height={36}
                                        className="w-full h-full object-cover"
                                    />
                                ) : (
                                    <span className="text-sai-pink-dark font-bold text-xs">
                                        {getInitials(admin.name, undefined, admin.email)}
                                    </span>
                                )}
                            </div>
                            <div className="flex flex-col min-w-0">
                                <span className="text-xs font-bold text-sai-charcoal truncate">{admin.name}</span>
                                <span className="text-[11px] text-neutral-500 truncate">{admin.email}</span>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => void handleSignOut()}
                            disabled={signingOut}
                            aria-label="Sign out"
                            title="Sign out"
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-neutral-500 hover:text-red-600 hover:bg-red-50 transition-colors shrink-0 disabled:opacity-50"
                        >
                            {signingOut ? (
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <LogOut className="h-4 w-4" aria-hidden="true" />
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
