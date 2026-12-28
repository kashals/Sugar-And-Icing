'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronDown, Loader2, RefreshCw, Star, MessageCircle, DollarSign, CheckCircle2, Clock } from 'lucide-react';
import { useProfile } from '@/hooks/useProfile';
import { useCart } from '@/hooks/useCart';
import { createClient } from '@/lib/supabase/client';
import { getAutoCompleteCountdown, getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';
import { isAllowedProductImageUrl } from '@/lib/product-media';
import MobileTopBar from '@/app/components/MobileTopBar';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import AlertModal from '@/app/components/AlertModal';
import { useToast } from '@/app/components/ui/ToastProvider';
import { buttonClass } from '@/app/components/ui/Button';
import type { CartItem, Order, OrderItem } from '@/types';
import LoginRequired from './_components/LoginRequired';

const TABS = [
    { id: 'all', label: 'All' },
    { id: 'to_pay', label: 'To Pay', status: 'pending_payment' },
    { id: 'paid', label: 'Paid', status: 'paid' },
    { id: 'preparing', label: 'Preparing', status: ['processing', 'preparing'] },
    { id: 'to_receive', label: 'To Receive', status: ['shipped', 'ready_to_pickup', 'out_for_delivery', 'delivered'] },
    { id: 'completed', label: 'Completed', status: 'completed' },
    { id: 'cancelled', label: 'Cancelled', status: ['cancelled', 'refunded'] },
];

const ITEMS_PER_PAGE = 5;

export default function OrdersPage() {
    const { user, orders, isLoadingData, isCheckingAuth, isLoadingOrders } = useProfile();
    const router = useRouter();
    const [activeTab, setActiveTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [sortOption, setSortOption] = useState('newest');
    const [page, setPage] = useState(1);
    const [reviewedByOrder, setReviewedByOrder] = useState<Map<string, Set<string>>>(() => new Map());
    const [reviewsVersion, setReviewsVersion] = useState(0);

    useEffect(() => {
        const handler = () => setReviewsVersion((v) => v + 1);
        window.addEventListener('reviews-updated', handler);
        return () => window.removeEventListener('reviews-updated', handler);
    }, []);

    useEffect(() => {
        const orderIds = orders
            .filter((o) => o.status === 'delivered' || o.status === 'completed')
            .map((o) => o.id);
        if (orderIds.length === 0) {
            return;
        }
        let active = true;
        const supabase = createClient();
        void (async () => {
            const { data, error } = await supabase
                .from('reviews')
                .select('order_id, product_id')
                .in('order_id', orderIds);
            if (!active || error || !data) return;
            const next = new Map<string, Set<string>>();
            for (const row of data) {
                if (!row.order_id || !row.product_id) continue;
                let set = next.get(row.order_id);
                if (!set) {
                    set = new Set<string>();
                    next.set(row.order_id, set);
                }
                set.add(row.product_id);
            }
            setReviewedByOrder(next);
        })();
        return () => {
            active = false;
        };
    }, [orders, reviewsVersion]);

    useEffect(() => {
        const handleResize = () => {
            if (window.innerWidth >= 1024) {
                router.replace('/profile?tab=dashboard&open=orders');
            }
        };
        handleResize();
        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, [router]);

    const filteredOrders = useMemo(() => {
        if (!orders) return [];

        const result = orders.filter((order) => {
            let statusMatch = true;
            if (activeTab !== 'all') {
                const currentTab = TABS.find((t) => t.id === activeTab);
                if (currentTab?.status) {
                    statusMatch = Array.isArray(currentTab.status)
                        ? currentTab.status.includes(order.status)
                        : order.status === currentTab.status;
                } else {
                    statusMatch = false;
                }
            }

            const searchLower = searchQuery.toLowerCase();
            const searchMatch =
                order.id.toLowerCase().includes(searchLower) ||
                Boolean(
                    order.order_items?.some((item) => {
                        const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                        const pName = prod?.name ?? item.product_name ?? '';
                        return pName.toLowerCase().includes(searchLower);
                    })
                );

            return statusMatch && searchMatch;
        });

        return result.sort((a, b) => {
            switch (sortOption) {
                case 'oldest':
                    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                case 'price_high':
                    return (b.total_amount || 0) - (a.total_amount || 0);
                case 'price_low':
                    return (a.total_amount || 0) - (b.total_amount || 0);
                case 'newest':
                default:
                    return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
            }
        });
    }, [orders, activeTab, searchQuery, sortOption]);

    const totalPages = Math.max(1, Math.ceil(filteredOrders.length / ITEMS_PER_PAGE));
    const safePage = Math.min(page, totalPages);
    const paginatedOrders = useMemo(
        () => filteredOrders.slice((safePage - 1) * ITEMS_PER_PAGE, safePage * ITEMS_PER_PAGE),
        [filteredOrders, safePage]
    );

    if (isCheckingAuth || (isLoadingData && !user) || (isLoadingOrders && orders.length === 0)) {
        return (
            <div className="min-h-screen bg-canvas pb-32 lg:pt-12">
                <MobileTopBar title="Order history" backHref="/profile" />
                <div className="max-w-2xl mx-auto px-4 pt-6 space-y-5 animate-pulse">
                    <div className="h-8 w-44 bg-subtle rounded-md" />
                    <div className="flex gap-2.5">
                        <div className="flex-1 h-10 bg-subtle rounded-[10px]" />
                        <div className="w-28 h-10 bg-subtle rounded-[10px]" />
                    </div>
                    <div className="space-y-3">
                        {[1, 2, 3].map((i) => (
                            <div key={i} className="bg-surface rounded-2xl border border-hairline p-5 space-y-3">
                                <div className="flex justify-between">
                                    <div className="h-4 w-32 bg-subtle rounded" />
                                    <div className="h-4 w-16 bg-subtle rounded" />
                                </div>
                                <div className="h-6 w-24 bg-subtle rounded" />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    if (!user) {
        return <LoginRequired />;
    }

    return (
        <div className="min-h-screen bg-canvas pb-32 lg:pt-12">
            <MobileTopBar title="Order history" backHref="/profile" />

            <div className="max-w-2xl mx-auto space-y-5 px-4 pt-6 lg:pt-0">
                <div className="flex flex-col gap-4">
                    <h1 className="text-3xl font-serif font-semibold text-ink">Order history</h1>

                    <div className="flex gap-2.5 items-center">
                        <SharedSearchBar
                            searchQuery={searchQuery}
                            setSearchQuery={(v) => { setSearchQuery(v); setPage(1); }}
                            placeholder="Search orders..."
                        />
                        <SharedFilterDropdown
                            options={[
                                { label: 'Latest first', value: 'newest' },
                                { label: 'Oldest first', value: 'oldest' },
                                { label: 'Price: high to low', value: 'price_high' },
                                { label: 'Price: low to high', value: 'price_low' },
                            ]}
                            activeValue={sortOption}
                            onFilterChange={(v) => { setSortOption(v); setPage(1); }}
                        />
                    </div>

                    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0">
                        {TABS.map((tab) => (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => { setActiveTab(tab.id); setPage(1); }}
                                className={buttonClass({
                                    variant: activeTab === tab.id ? 'dark' : 'secondary',
                                    size: 'md',
                                })}
                            >
                                {tab.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="space-y-3">
                    {paginatedOrders.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-16 px-6 bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] text-center">
                            <div className="w-12 h-12 bg-subtle border border-hairline rounded-[10px] flex items-center justify-center mb-3">
                                <ShoppingBag className="w-5 h-5 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                            </div>
                            <h3 className="text-lg font-serif font-medium text-ink">
                                {searchQuery.trim()
                                    ? `No results for "${searchQuery.trim()}"`
                                    : 'No orders found'}
                            </h3>
                            <p className="text-sm text-ink-secondary mt-1 max-w-xs mx-auto">
                                Adjust your filters or search to find another order.
                            </p>
                            <button
                                type="button"
                                onClick={() => { setActiveTab('all'); setSearchQuery(''); }}
                                className={buttonClass({ variant: 'secondary', size: 'sm', className: 'mt-5' })}
                            >
                                Clear filters
                            </button>
                        </div>
                    ) : (
                        paginatedOrders.map((order) => (
                            <MobileOrderCard
                                key={order.id}
                                order={order}
                                reviewedProductIds={reviewedByOrder.get(order.id)}
                            />
                        ))
                    )}
                </div>

                <SharedPagination
                    currentPage={safePage}
                    totalPages={totalPages}
                    onPageChange={setPage}
                />
            </div>
        </div>
    );
}

function MobileOrderCard({
    order,
    reviewedProductIds,
}: {
    order: Order;
    reviewedProductIds?: Set<string>;
}) {
    const router = useRouter();
    const toast = useToast();
    const { addItems } = useCart();
    const [expanded, setExpanded] = useState(order.status === 'delivered');
    const [isBuyingAgain, setIsBuyingAgain] = useState(false);
    const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

    const isRated = useMemo(() => {
        if (!reviewedProductIds || reviewedProductIds.size === 0) return false;
        const distinctProductIds = Array.from(
            new Set(
                (order.order_items ?? [])
                    .map((it) => {
                        if (Array.isArray(it.products) && it.products[0]?.id) return it.products[0].id;
                        if (it.products && !Array.isArray(it.products) && it.products.id) return it.products.id;
                        if (it.product_id) return it.product_id;
                        if (it.productId) return it.productId;
                        return null;
                    })
                    .filter((id): id is string => id !== null)
            )
        );
        return distinctProductIds.length > 0 && distinctProductIds.every((pid) => reviewedProductIds.has(pid));
    }, [order.order_items, reviewedProductIds]);

    const autoCompleteCountdown =
        order.status === 'delivered'
            ? getAutoCompleteCountdown(order.delivered_at ?? order.updated_at)
            : null;

    const handleConfirmReceived = async (): Promise<boolean> => {
        try {
            const res = await fetch(`/api/account/orders/${order.id}/complete`, {
                method: 'POST',
            });
            const data = (await res.json().catch(() => ({}))) as { error?: string };
            if (!res.ok) {
                toast.error(data.error ?? 'Unable to confirm order receipt.');
                return true;
            }
            toast.success('Order confirmed as received.');
            window.dispatchEvent(new Event('orders-updated'));
            return true;
        } catch {
            toast.error('Unable to confirm order receipt right now.');
            return true;
        }
    };

    const getImageUrl = (item: OrderItem): string | null => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        if (product?.image_url) return product.image_url;
        if (product?.gallery_images && product.gallery_images.length > 0) return product.gallery_images[0];
        if (typeof item.metadata?.image_url === 'string' && isAllowedProductImageUrl(item.metadata.image_url)) {
            return item.metadata.image_url;
        }
        if (typeof item.metadata?.image === 'string' && isAllowedProductImageUrl(item.metadata.image)) {
            return item.metadata.image;
        }
        return null;
    };

    const getItemName = (item: OrderItem): string => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        return product?.name ?? item.product_name ?? 'Bakery Item';
    };

    const handlePayNow = () => router.push(`/checkout?orderId=${order.id}`);

    const handleRateOrder = () => {
        if (window.innerWidth < 1024) {
            router.push(`/rate-order/${order.id}`);
        } else {
            window.dispatchEvent(new CustomEvent('open-rate', { detail: order }));
        }
    };

    const handleContactSeller = () => {
        const message = `Hi, I have a question about order #${order.id.slice(0, 8).toUpperCase()}`;
        window.open(`https://wa.me/60108091351?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    };

    const handleBuyAgain = async () => {
        setIsBuyingAgain(true);
        try {
            const itemsToAdd: CartItem[] = [];
            (order.order_items ?? []).forEach((item) => {
                const product = Array.isArray(item.products) ? item.products[0] : item.products;
                const prodId = product?.id ?? item.product_id;
                if (!prodId) return;
                const metadataStr = JSON.stringify(item.metadata ?? {});
                const uniqueId = `${prodId}::${encodeURIComponent(metadataStr).slice(0, 24)}`;
                itemsToAdd.push({
                    id: uniqueId,
                    productId: prodId,
                    name: product?.name ?? item.product_name ?? 'Bakery Item',
                    price: Number(item.price_at_purchase),
                    image_url: product?.image_url ?? null,
                    quantity: item.quantity,
                    description: product?.description ?? null,
                    category: product?.product_type ?? 'treat',
                    metadata: item.metadata ?? {},
                });
            });

            if (itemsToAdd.length > 0) {
                await addItems(itemsToAdd);
                router.push('/cart');
            }
        } finally {
            setIsBuyingAgain(false);
        }
    };

    return (
        <article
            className={`bg-surface rounded-2xl border shadow-[var(--shadow-card)] transition-[border-color,box-shadow] duration-200 overflow-hidden ${
                expanded ? 'border-blush-border' : 'border-hairline hover:border-border-strong'
            }`}
        >
            <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded(!expanded)}
                className="w-full text-left p-4 sm:p-5 flex gap-3.5 items-start hover:bg-canvas/40 transition-colors"
            >
                <div
                    className={`w-10 h-10 rounded-[10px] flex items-center justify-center shrink-0 border transition-colors ${
                        expanded ? 'bg-rose text-surface border-transparent' : 'bg-subtle text-ink-muted border-hairline'
                    }`}
                >
                    <ShoppingBag className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                </div>

                <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-start gap-2 mb-1">
                        <h2 className="font-mono text-xs font-semibold text-ink truncate">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                        </h2>
                        <span className="text-xs text-ink-muted whitespace-nowrap tabular-nums">
                            {new Date(order.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}
                        </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 mt-2">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderStatusBadgeClass(order.status)}`}>
                            {getOrderStatusLabel(order.status)}
                        </span>
                        <span className="text-sm font-semibold text-ink tabular-nums">
                            RM {(order.total_amount || 0).toFixed(2)}
                        </span>
                    </div>

                    <span className="inline-flex items-center gap-1 mt-2.5 text-xs font-medium text-rose">
                        {expanded ? 'Hide details' : 'View details'}
                        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                    </span>
                </div>
            </button>

            {expanded && (
                <div className="border-t border-hairline bg-canvas/60 p-4 sm:p-5 space-y-4">
                    <div className="space-y-3">
                        {(order.order_items ?? []).map((item, idx) => (
                            <div key={item.id ?? idx} className="flex gap-3 items-start pb-3 border-b border-hairline last:border-0 last:pb-0">
                                <div className="w-14 h-14 bg-subtle rounded-[10px] border border-hairline overflow-hidden shrink-0">
                                    {getImageUrl(item) ? (
                                        <img src={getImageUrl(item)!} alt={getItemName(item)} className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-[10px] text-ink-muted">
                                            No img
                                        </div>
                                    )}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex justify-between items-start gap-2">
                                        <p className="text-sm font-medium text-ink line-clamp-2">{getItemName(item)}</p>
                                        <span className="text-sm font-semibold text-ink whitespace-nowrap tabular-nums">
                                            RM {(Number(item.price_at_purchase) || 0).toFixed(2)}
                                        </span>
                                    </div>
                                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums">Qty {item.quantity}</p>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-hairline text-ink">
                        <span className="text-sm font-medium text-ink-secondary">Total</span>
                        <span className="text-base font-semibold text-rose tabular-nums">
                            RM {(order.total_amount || 0).toFixed(2)}
                        </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                        {order.status === 'pending_payment' && (
                            <button
                                type="button"
                                onClick={handlePayNow}
                                className={buttonClass({ variant: 'primary', size: 'md', className: 'col-span-2' })}
                            >
                                <DollarSign className="w-4 h-4" aria-hidden="true" />
                                Pay now
                            </button>
                        )}

                        {order.status === 'delivered' && (
                            <div className="col-span-2 rounded-xl border border-[#C5E5D2] bg-[#EDF7F1]/70 p-3 space-y-2.5">
                                <div className="flex items-start gap-2 text-xs text-[#15633B]">
                                    <Clock className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                                    <span>
                                        Confirm once you have received your items.{' '}
                                        {autoCompleteCountdown ?? 'Auto-completes 3 days after delivery.'}
                                    </span>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setIsConfirmModalOpen(true)}
                                    className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-[10px] bg-[#15633B] text-surface text-sm font-medium hover:bg-[#125331] transition-colors"
                                >
                                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                    Order received
                                </button>
                            </div>
                        )}

                        {order.status === 'completed' && (
                            <button
                                type="button"
                                onClick={handleRateOrder}
                                disabled={isRated}
                                className={buttonClass({ variant: isRated ? 'secondary' : 'soft', size: 'md' })}
                            >
                                <Star className="w-4 h-4" aria-hidden="true" />
                                {isRated ? 'Rated' : 'Rate'}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={handleContactSeller}
                            className={buttonClass({
                                variant: 'secondary',
                                size: 'md',
                                className: order.status === 'completed' ? '' : 'col-span-2',
                            })}
                        >
                            <MessageCircle className="w-4 h-4" aria-hidden="true" />
                            Contact
                        </button>

                        {['completed', 'cancelled'].includes(order.status) && (
                            <button
                                type="button"
                                onClick={() => void handleBuyAgain()}
                                disabled={isBuyingAgain}
                                className={buttonClass({ variant: 'dark', size: 'md', className: 'col-span-2' })}
                            >
                                {isBuyingAgain ? (
                                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                                ) : (
                                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                                )}
                                Buy again
                            </button>
                        )}
                    </div>
                </div>
            )}

            <AlertModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                title="Confirm order received"
                message="Confirm that you have received your order in good condition. This marks the order as completed."
                type="confirm"
                confirmText="Order received"
                onConfirm={handleConfirmReceived}
            />
        </article>
    );
}
