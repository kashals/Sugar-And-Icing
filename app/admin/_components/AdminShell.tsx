'use client';

import { useState, useEffect } from 'react';
import { Menu, X } from 'lucide-react';
import Image from 'next/image';
import { AdminSidebar, type AdminIdentity } from './AdminSidebar';

export function AdminShell({
    admin,
    pendingOrdersCount = 0,
    children,
}: {
    admin: AdminIdentity;
    pendingOrdersCount?: number;
    children: React.ReactNode;
}) {
    const [isDesktopOpen, setIsDesktopOpen] = useState(true);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    useEffect(() => {
        if (!isMobileOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsMobileOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isMobileOpen]);

    return (
        <div className="flex min-h-screen bg-admin-bg text-ink">
            <aside
                className={`hidden lg:flex flex-col shrink-0 bg-surface border-r border-hairline overflow-hidden sticky top-0 h-screen ${
                    isDesktopOpen ? 'w-[252px]' : 'w-0 border-r-0'
                }`}
            >
                <div className="w-[252px] h-full">
                    <AdminSidebar
                        admin={admin}
                        pendingOrdersCount={pendingOrdersCount}
                        onClose={() => setIsDesktopOpen(false)}
                    />
                </div>
            </aside>

            {isMobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-espresso/45 backdrop-blur-[2px]"
                        onClick={() => setIsMobileOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative z-10 w-[252px] max-w-[85vw] h-full bg-surface border-r border-hairline shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] overscroll-contain">
                        <AdminSidebar
                            admin={admin}
                            pendingOrdersCount={pendingOrdersCount}
                            onClose={() => setIsMobileOpen(false)}
                            onNavigate={() => setIsMobileOpen(false)}
                        />
                    </aside>
                </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col">
                <header className="sticky top-0 z-30 bg-surface/95 backdrop-blur-md border-b border-hairline px-4 sm:px-6 h-14 flex items-center justify-between lg:hidden">
                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen((prev) => !prev)}
                            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-[10px] text-ink hover:bg-subtle transition-colors"
                            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        >
                            {isMobileOpen ? <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" /> : <Menu className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />}
                        </button>
                        <div className="flex items-center gap-2">
                            <Image src="/images/logo/icon-pink.svg" alt="" width={24} height={24} />
                            <span className="font-serif font-medium text-lg text-ink">Sugar &amp; Icing</span>
                        </div>
                    </div>
                </header>

                {!isDesktopOpen && (
                    <div className="hidden lg:flex items-center px-6 pt-5">
                        <button
                            type="button"
                            onClick={() => setIsDesktopOpen(true)}
                            className="inline-flex items-center gap-2 h-9 px-3 bg-surface border border-hairline rounded-[10px] text-xs font-medium text-ink hover:bg-subtle transition-colors"
                            aria-label="Open sidebar"
                        >
                            <Menu className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            Menu
                        </button>
                    </div>
                )}

                <main className="flex-1 p-5 sm:p-6 lg:p-8 min-w-0">
                    {children}
                </main>
            </div>
        </div>
    );
}
