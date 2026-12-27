'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import Image from 'next/image';
import { AdminSidebar, type AdminIdentity } from './AdminSidebar';

export function AdminShell({
    admin,
    children,
}: {
    admin: AdminIdentity;
    children: React.ReactNode;
}) {
    const [isDesktopOpen, setIsDesktopOpen] = useState(true);
    const [isMobileOpen, setIsMobileOpen] = useState(false);

    return (
        <div className="flex min-h-screen bg-neutral-50">
            <aside
                className={`hidden lg:flex flex-col shrink-0 bg-white border-r border-neutral-200 transition-[width] duration-200 overflow-hidden sticky top-0 h-screen ${
                    isDesktopOpen ? 'w-[260px]' : 'w-0 border-r-0'
                }`}
            >
                <div className="w-[260px] h-full">
                    <AdminSidebar admin={admin} onClose={() => setIsDesktopOpen(false)} />
                </div>
            </aside>

            {isMobileOpen && (
                <div className="fixed inset-0 z-50 lg:hidden flex">
                    <div
                        className="fixed inset-0 bg-black/40 backdrop-blur-xs"
                        onClick={() => setIsMobileOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative z-10 w-[260px] max-w-[85vw] h-full bg-white shadow-xl">
                        <AdminSidebar
                            admin={admin}
                            onClose={() => setIsMobileOpen(false)}
                            onNavigate={() => setIsMobileOpen(false)}
                        />
                    </aside>
                </div>
            )}

            <div className="flex-1 min-w-0 flex flex-col">
                <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-neutral-200 px-4 sm:px-6 h-16 flex items-center justify-between lg:hidden">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setIsMobileOpen((prev) => !prev)}
                            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-sai-charcoal hover:bg-neutral-100 transition-colors"
                            aria-label={isMobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        >
                            {isMobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
                        </button>
                        <div className="flex items-center gap-2">
                            <Image src="/images/logo/icon-pink.svg" alt="Sugar And Icing" width={28} height={28} />
                            <span className="font-serif font-bold text-base text-sai-charcoal">Admin</span>
                        </div>
                    </div>
                </header>

                {!isDesktopOpen && (
                    <div className="hidden lg:flex items-center px-6 pt-5">
                        <button
                            type="button"
                            onClick={() => setIsDesktopOpen(true)}
                            className="inline-flex items-center gap-2 min-h-[40px] px-3 bg-white border border-neutral-200 rounded-xl text-sm font-medium text-sai-charcoal hover:bg-neutral-50 transition-colors"
                            aria-label="Open sidebar"
                        >
                            <Menu className="w-4 h-4" aria-hidden="true" />
                            Menu
                        </button>
                    </div>
                )}

                <main className="flex-1 p-4 sm:p-6 lg:p-8 min-w-0">
                    {children}
                </main>
            </div>
        </div>
    );
}
