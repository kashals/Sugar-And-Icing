import { useState, useEffect, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { User } from '@supabase/supabase-js';
import { UserProfile, SpecialOccasion } from '@/lib/services/authService';
import { Order } from '@/types';
import { RecentlyViewedItem, Tab } from '@/hooks/useProfile';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { useSearchParams } from 'next/navigation';
import { getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';
import OrderHistoryModal from './OrderHistoryModal';

interface DashboardViewProps {
    user: User | null;
    profile: UserProfile | null;
    occasions: SpecialOccasion[];
    recentlyViewed: RecentlyViewedItem[];
    orders: Order[];
    totalOrders: number;
    router: AppRouterInstance;
    setActiveTab: (tab: Tab) => void;
}

export default function DashboardView({
    user,
    profile,
    occasions,
    recentlyViewed,
    orders,
    totalOrders,
    router,
    setActiveTab,
}: DashboardViewProps) {
    const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
    const [isMobile, setIsMobile] = useState(false);

    const searchParams = useSearchParams();
    const shouldAutoOpenOrders = searchParams.get('open') === 'orders';
    const [dismissedAutoOpen, setDismissedAutoOpen] = useState(false);

    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 1023px)');
        const update = () => setIsMobile(mediaQuery.matches);
        update();
        mediaQuery.addEventListener('change', update);
        return () => mediaQuery.removeEventListener('change', update);
    }, []);

    useEffect(() => {
        if (shouldAutoOpenOrders && !isMobile && !dismissedAutoOpen) {
            const newUrl = new URL(window.location.href);
            newUrl.searchParams.delete('open');
            window.history.replaceState({}, '', newUrl.toString());
        }
    }, [shouldAutoOpenOrders, isMobile, dismissedAutoOpen]);

    const modalOpen = isHistoryModalOpen || (shouldAutoOpenOrders && !isMobile && !dismissedAutoOpen);
    const latestOrder = orders.length > 0 ? orders[0] : null;

    const handleViewOrders = () => {
        if (window.innerWidth >= 1024) {
            setIsHistoryModalOpen(true);
        } else {
            router.push('/orders');
        }
    };

    const upcomingOccasion = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const future = occasions
            .map((o) => {
                const [y, m, d] = o.date.split('-').map(Number);
                const dateObj = new Date(y, m - 1, d);
                if (o.type === 'Birthday' || o.type === 'Anniversary') {
                    dateObj.setFullYear(today.getFullYear());
                    if (dateObj < today) {
                        dateObj.setFullYear(today.getFullYear() + 1);
                    }
                }
                const diffDays = Math.ceil((dateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                return { ...o, targetDate: dateObj, diffDays };
            })
            .filter((o) => o.targetDate >= today)
            .sort((a, b) => a.targetDate.getTime() - b.targetDate.getTime());

        return future[0] ?? null;
    }, [occasions]);

    return (
        <div className="space-y-6">
            <OrderHistoryModal
                isOpen={modalOpen}
                onClose={() => {
                    setIsHistoryModalOpen(false);
                    setDismissedAutoOpen(true);
                }}
                orders={orders}
            />

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <section className="bg-surface rounded-2xl p-6 border border-hairline flex flex-col">
                    <div className="flex items-center justify-between mb-5">
                        <h2 className="font-sans text-sm font-semibold text-ink">Order history</h2>
                        <button
                            type="button"
                            onClick={handleViewOrders}
                            className="text-xs font-medium text-rose hover:text-rose-hover hover:underline"
                        >
                            View all
                        </button>
                    </div>

                    <div className="mb-5">
                        <div className="text-4xl font-sans font-semibold text-ink tabular-nums">{totalOrders}</div>
                        <p className="text-xs text-ink-muted mt-1">Total orders placed</p>
                    </div>

                    <div className="mt-auto bg-canvas border border-hairline rounded-xl p-4">
                        {latestOrder ? (
                            <button
                                type="button"
                                onClick={handleViewOrders}
                                className="w-full text-left space-y-2"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-mono text-ink-muted">
                                        #{latestOrder.id.slice(0, 8).toUpperCase()}
                                    </span>
                                    <span className={`text-[11px] font-medium px-2 py-0.5 rounded-md border ${getOrderStatusBadgeClass(latestOrder.status)}`}>
                                        {getOrderStatusLabel(latestOrder.status)}
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between">
                                    <span className="text-base font-semibold text-ink tabular-nums">
                                        RM {Number(latestOrder.total_amount ?? 0).toFixed(2)}
                                    </span>
                                    <span className="text-xs text-ink-muted tabular-nums">
                                        {new Date(latestOrder.created_at).toLocaleDateString()}
                                    </span>
                                </div>
                            </button>
                        ) : (
                            <p className="text-sm text-ink-muted">No orders placed yet.</p>
                        )}
                    </div>
                </section>

                <section className="bg-surface rounded-2xl p-6 border border-hairline flex flex-col">
                    <h2 className="font-sans text-sm font-semibold text-ink mb-5">Account details</h2>

                    <div className="space-y-3 text-sm mb-6">
                        <div className="flex justify-between items-center pb-3 border-b border-hairline">
                            <span className="text-ink-muted">Member since</span>
                            <span className="font-medium text-ink tabular-nums">
                                {user?.created_at
                                    ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                                    : '-'}
                            </span>
                        </div>
                        <div className="flex justify-between items-center pb-3 border-b border-hairline">
                            <span className="text-ink-muted">Email status</span>
                            <span className="font-medium text-[#15633B]">Verified</span>
                        </div>
                        <div className="flex justify-between items-center">
                            <span className="text-ink-muted">Phone</span>
                            <span className={`font-medium tabular-nums ${(profile?.phone || user?.user_metadata?.phone) ? 'text-ink' : 'text-ink-muted'}`}>
                                {profile?.phone || user?.user_metadata?.phone || 'Not set'}
                            </span>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={() => setActiveTab('edit-profile')}
                        className="mt-auto w-full min-h-[44px] bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors"
                    >
                        Edit profile
                    </button>
                </section>

                <section className="bg-surface rounded-2xl p-6 border border-hairline flex flex-col">
                    <h2 className="font-sans text-sm font-semibold text-ink mb-5">Start an order</h2>
                    <p className="text-sm text-ink-secondary leading-relaxed mb-6">
                        Browse ready-to-order brownies and cupcakes, or request a quote for a custom cake.
                    </p>
                    <div className="mt-auto space-y-2.5">
                        <Link
                            href="/other-treats"
                            className="w-full min-h-[44px] px-4 bg-rose hover:bg-rose-hover text-surface rounded-[10px] text-sm font-medium transition-colors flex items-center justify-center"
                        >
                            Browse daily treats
                        </Link>
                        <Link
                            href="/custom-cakes"
                            className="w-full min-h-[44px] px-4 bg-canvas hover:bg-subtle border border-border-strong text-ink rounded-[10px] text-sm font-medium transition-colors flex items-center justify-center"
                        >
                            Custom cake quote
                        </Link>
                    </div>
                </section>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <section className={`rounded-2xl p-6 border flex flex-col ${upcomingOccasion ? 'bg-blush/80 border-blush-border' : 'bg-surface border-hairline'}`}>
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-sans text-sm font-semibold text-ink">Cake calendar</h2>
                        {upcomingOccasion && (
                            <span className="text-xs font-medium px-2.5 py-0.5 rounded-md bg-surface border border-blush-border text-rose tabular-nums">
                                {upcomingOccasion.diffDays === 0 ? 'Today' : `In ${upcomingOccasion.diffDays} days`}
                            </span>
                        )}
                    </div>

                    {upcomingOccasion ? (
                        <>
                            <p className="font-serif text-2xl font-medium text-ink mb-1">
                                {upcomingOccasion.name}&apos;s {upcomingOccasion.type}
                            </p>
                            <p className="text-sm text-ink-secondary mb-6">
                                {upcomingOccasion.targetDate.toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                    year: 'numeric',
                                })}
                            </p>
                            <Link
                                href="/custom-cakes"
                                className="mt-auto w-full min-h-[44px] bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors flex items-center justify-center"
                            >
                                Plan a cake
                            </Link>
                        </>
                    ) : (
                        <>
                            <p className="font-serif text-2xl font-medium text-ink mb-1">No upcoming dates</p>
                            <p className="text-sm text-ink-secondary mb-6">
                                Save birthdays or anniversaries to keep reminders here.
                            </p>
                            <button
                                type="button"
                                onClick={() => setActiveTab('edit-profile')}
                                className="mt-auto w-full min-h-[44px] bg-surface text-ink border border-border-strong rounded-[10px] text-sm font-medium hover:bg-subtle transition-colors"
                            >
                                Add an occasion
                            </button>
                        </>
                    )}
                </section>

                <section className="bg-surface rounded-2xl p-6 border border-hairline flex flex-col">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-sans text-sm font-semibold text-ink">Preferences</h2>
                        <button
                            type="button"
                            onClick={() => setActiveTab('edit-profile')}
                            className="text-xs font-medium text-rose hover:text-rose-hover hover:underline"
                        >
                            Edit
                        </button>
                    </div>
                    <div className="space-y-4">
                        <div>
                            <p className="text-xs font-medium text-ink-muted mb-2">Dietary</p>
                            <div className="flex flex-wrap gap-1.5">
                                {profile?.dietary_restrictions && profile.dietary_restrictions.length > 0 ? (
                                    profile.dietary_restrictions.map((tag: string) => (
                                        <span key={tag} className="px-2.5 py-1 bg-canvas border border-hairline rounded-md text-xs font-medium text-ink-secondary">
                                            {tag}
                                        </span>
                                    ))
                                ) : (
                                    <span className="text-sm text-ink-muted">None set</span>
                                )}
                            </div>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-ink-muted mb-1">Favorite flavor</p>
                            <p className="text-sm text-ink">
                                {profile?.favorite_flavors && profile.favorite_flavors.length > 0
                                    ? profile.favorite_flavors.join(', ')
                                    : <span className="text-ink-muted">Not selected</span>}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs font-medium text-ink-muted mb-1">Favorite frosting</p>
                            <p className="text-sm text-ink">
                                {profile?.favorite_frosting || <span className="text-ink-muted">Not selected</span>}
                            </p>
                        </div>
                    </div>
                </section>

                <section className="bg-surface rounded-2xl p-6 border border-hairline">
                    <h2 className="font-sans text-sm font-semibold text-ink mb-4">Recently viewed</h2>
                    {recentlyViewed.length > 0 ? (
                        <div className="space-y-3">
                            {recentlyViewed.slice(0, 3).map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                        if (isMobile) {
                                            router.push(`/products/${item.slug || item.id}`);
                                        } else {
                                            router.push(`/other-treats?product_id=${item.id}`);
                                        }
                                    }}
                                    className="w-full flex gap-3 items-center text-left group p-1.5 -mx-1.5 rounded-xl hover:bg-canvas transition-colors"
                                >
                                    <div className="w-12 h-12 bg-subtle rounded-[10px] overflow-hidden relative flex-shrink-0 border border-hairline">
                                        {item.image_url ? (
                                            <Image src={item.image_url} alt={item.name} fill sizes="48px" className="object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-[10px] text-ink-muted">
                                                No img
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-ink truncate group-hover:text-rose transition-colors">
                                            {item.name}
                                        </p>
                                        <p className="text-xs text-ink-muted tabular-nums">
                                            RM {Number(item.price).toFixed(2)}
                                        </p>
                                    </div>
                                </button>
                            ))}
                        </div>
                    ) : (
                        <p className="text-sm text-ink-muted">Items you browse will appear here.</p>
                    )}
                </section>
            </div>
        </div>
    );
}
