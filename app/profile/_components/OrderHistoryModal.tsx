import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Filter, ChevronDown, CheckCircle2, Clock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';
import { buttonClass } from '@/app/components/ui/Button';
import { Modal, ModalHeader } from '@/app/components/ui/Modal';
import AlertModal from '@/app/components/AlertModal';
import { useToast } from '@/app/components/ui/ToastProvider';
import { getAutoCompleteCountdown, getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';
import { isAllowedProductImageUrl } from '@/lib/product-media';

import { CartItem, Order, OrderItem } from '@/types';
import { AppRouterInstance } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/hooks/useCart';


interface OrderHistoryModalProps {
    isOpen: boolean;
    onClose: () => void;
    orders: Order[];
}

const TABS = [
    { id: 'all', label: 'All' },
    { id: 'to_pay', label: 'To Pay', status: ['pending', 'pending_payment'] },
    { id: 'paid', label: 'Paid', status: 'paid' },
    { id: 'preparing', label: 'Preparing', status: ['processing', 'preparing'] },
    { id: 'to_receive', label: 'To Receive', status: ['ready_to_pickup', 'out_for_delivery', 'shipped', 'delivered'] },
    { id: 'completed', label: 'Completed', status: 'completed' },
    { id: 'cancelled', label: 'Cancelled', status: ['cancelled', 'refunded'] },
];

export default function OrderHistoryModal({ isOpen, onClose, orders }: OrderHistoryModalProps) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [sortOption, setSortOption] = useState('newest');
    const [reviewedByOrder, setReviewedByOrder] = useState<Map<string, Set<string>>>(() => new Map());
    const [reviewsVersion, setReviewsVersion] = useState(0);
    const ITEMS_PER_PAGE = 5;

    useEffect(() => {
        const handler = () => setReviewsVersion((v) => v + 1);
        window.addEventListener('reviews-updated', handler);
        return () => window.removeEventListener('reviews-updated', handler);
    }, []);

    useEffect(() => {
        if (!isOpen) return;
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
    }, [isOpen, orders, reviewsVersion]);

    const filteredOrders = useMemo(() => {
        const queryLower = searchQuery.toLowerCase();
        return orders.filter(order => {
            let statusMatch = true;

            if (activeTab !== 'all') {
                const currentTab = TABS.find(t => t.id === activeTab);
                if (currentTab?.status) {
                    if (Array.isArray(currentTab.status)) {
                        statusMatch = currentTab.status.includes(order.status);
                    } else {
                        statusMatch = order.status === currentTab.status;
                    }
                } else {
                    statusMatch = false;
                }
            }

            const searchMatch =
                order.id.toLowerCase().includes(queryLower) ||
                Boolean(
                    order.order_items?.some((item) => {
                        const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                        const pName = prod?.name ?? item.product_name ?? '';
                        return pName.toLowerCase().includes(queryLower);
                    })
                );

            return statusMatch && searchMatch;
        }).sort((a, b) => {
            switch (sortOption) {
                case 'oldest':
                    return new Date(a.updated_at || a.created_at).getTime() - new Date(b.updated_at || b.created_at).getTime();
                case 'price_high':
                    return b.total_amount - a.total_amount;
                case 'price_low':
                    return a.total_amount - b.total_amount;
                case 'newest':
                default:
                    return new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();
            }
        });
    }, [orders, activeTab, searchQuery, sortOption]);

    // Pagination logic
    const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);
    const paginatedOrders = filteredOrders.slice(
        (page - 1) * ITEMS_PER_PAGE,
        page * ITEMS_PER_PAGE
    );

    // Reset page when filters change
    const [prevFilterKey, setPrevFilterKey] = useState(`${activeTab}-${searchQuery}-${sortOption}`);
    if (prevFilterKey !== `${activeTab}-${searchQuery}-${sortOption}`) {
        setPage(1);
        setPrevFilterKey(`${activeTab}-${searchQuery}-${sortOption}`);
    }

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            size="2xl"
            zIndex="base"
            ariaLabel="Order history"
            panelClassName="bg-canvas h-[85vh] flex flex-col"
        >
            <ModalHeader
                title="Order history"
                description="Track your past and active purchases."
                onClose={onClose}
                closeLabel="Close order history"
                bordered
                className="bg-surface"
            />

            <div className="bg-surface border-b border-hairline px-6 overflow-x-auto scrollbar-hide shrink-0">
                <div className="flex w-max min-w-full gap-6">
                    {TABS.map((tab) => (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveTab(tab.id)}
                            className={`relative py-3.5 text-sm font-medium transition-colors whitespace-nowrap ${
                                activeTab === tab.id ? 'text-ink' : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                            {tab.label}
                            {activeTab === tab.id && (
                                <motion.div
                                    layoutId="activeTab"
                                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-rose rounded-full"
                                />
                            )}
                        </button>
                    ))}
                </div>
            </div>

            <div className="bg-canvas px-6 pt-4 pb-3 border-b border-hairline shrink-0">
                <div className="flex gap-3 items-center">
                    <SharedSearchBar
                        searchQuery={searchQuery}
                        setSearchQuery={setSearchQuery}
                        placeholder="Search by order ID or product name..."
                    />
                    <SharedFilterDropdown
                        options={[
                            { label: 'Latest first', value: 'newest' },
                            { label: 'Oldest first', value: 'oldest' },
                            { label: 'Price: high to low', value: 'price_high' },
                            { label: 'Price: low to high', value: 'price_low' }
                        ]}
                        activeValue={sortOption}
                        onFilterChange={setSortOption}
                    />
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {paginatedOrders.length > 0 ? (
                    paginatedOrders.map(order => (
                        <HistoryOrderCard
                            key={order.id}
                            order={order}
                            router={router}
                            reviewedProductIds={reviewedByOrder.get(order.id)}
                            onOpenRate={() => { onClose(); window.dispatchEvent(new CustomEvent('open-rate', { detail: order })); }}
                        />
                    ))
                ) : (
                    <div className="flex flex-col items-center justify-center h-full text-ink-muted text-center px-6">
                        <div className="w-11 h-11 bg-subtle border border-hairline rounded-[10px] flex items-center justify-center mb-3">
                            <Filter className="w-4 h-4 text-ink-muted" aria-hidden="true" />
                        </div>
                        <p className="text-sm font-medium text-ink">
                            {searchQuery.trim()
                                ? `No results for "${searchQuery.trim()}"`
                                : 'No orders found'}
                        </p>
                        {(searchQuery.trim() || activeTab !== 'all') && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearchQuery('');
                                    setActiveTab('all');
                                }}
                                className="mt-2.5 text-xs font-medium text-rose hover:underline"
                            >
                                Clear search and filters
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="bg-surface border-t border-hairline p-4 flex justify-center shrink-0">
                <SharedPagination
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                />
            </div>
        </Modal>
    );
}

function HistoryOrderCard({
    order,
    router,
    reviewedProductIds,
    onOpenRate,
}: {
    order: Order;
    router: AppRouterInstance;
    reviewedProductIds?: Set<string>;
    onOpenRate?: () => void;
}) {
    const toast = useToast();
    const { addItems } = useCart();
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
        return product?.name ?? item.product_name ?? 'Unknown Item';
    };

    const handleContactSeller = () => {
        const message = `Hi, I have a question about order #${order.id.slice(0, 8).toUpperCase()}`;
        const encodedMessage = encodeURIComponent(message);
        const phoneNumber = '60108091351';
        window.open(`https://wa.me/${phoneNumber}?text=${encodedMessage}`, '_blank', 'noopener,noreferrer');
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
        } catch (error) {
            console.error('Failed to buy again:', error);
        } finally {
            setIsBuyingAgain(false);
        }
    };

    return (
        <div className="bg-surface rounded-2xl border border-hairline shadow-[var(--shadow-card)] overflow-hidden hover:border-border-strong transition-colors">
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between text-sm bg-surface">
                <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-medium text-ink">Order #{order.id.slice(0, 8).toUpperCase()}</span>
                    <span className="text-ink-muted text-xs tabular-nums">{new Date(order.created_at).toLocaleDateString()}</span>
                </div>
                <div className={`px-2.5 py-0.5 rounded-md text-xs font-medium border ${getOrderStatusBadgeClass(order.status)}`}>
                    {getOrderStatusLabel(order.status)}
                </div>
            </div>

            <div className="divide-y divide-hairline">
                {order.order_items?.map((item, idx) => (
                    <OrderItemRow key={idx} item={item} getImageUrl={getImageUrl} getItemName={getItemName} />
                ))}
            </div>

            <div className="bg-canvas/70 px-6 py-4 border-t border-hairline space-y-3">
                {order.status === 'delivered' && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C5E5D2] bg-[#EDF7F1]/75 px-3.5 py-2.5 text-xs text-[#15633B]">
                        <span className="inline-flex items-center gap-1.5">
                            <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                            Delivered. Confirm receipt once checked. {autoCompleteCountdown ?? 'Auto-completes in 3 days.'}
                        </span>
                    </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col">
                        <span className="text-xs text-ink-muted">Order total</span>
                        <span className="text-lg font-semibold text-rose tabular-nums">RM {order.total_amount?.toFixed(2)}</span>
                    </div>

                    <div className="flex flex-wrap gap-2.5">
                        {order.status === 'pending_payment' && (
                            <button
                                type="button"
                                onClick={() => router.push(`/checkout?orderId=${order.id}`)}
                                className={buttonClass({ variant: 'primary', size: 'md' })}
                            >
                                Pay now
                            </button>
                        )}
                        {order.status === 'delivered' && (
                            <button
                                type="button"
                                onClick={() => setIsConfirmModalOpen(true)}
                                className="inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-[10px] bg-[#15633B] text-surface text-sm font-medium hover:bg-[#125331] transition-colors"
                            >
                                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                                Order received
                            </button>
                        )}
                        {order.status === 'completed' && (
                            !isRated ? (
                                <button
                                    type="button"
                                    onClick={() => { if (onOpenRate) onOpenRate(); }}
                                    className={buttonClass({ variant: 'soft', size: 'md' })}
                                >
                                    Rate order
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    disabled
                                    className={buttonClass({ variant: 'secondary', size: 'md' })}
                                >
                                    Rated
                                </button>
                            )
                        )}

                        <button
                            type="button"
                            onClick={handleContactSeller}
                            className={buttonClass({ variant: 'secondary', size: 'md' })}
                        >
                            Contact seller
                        </button>

                        {['completed', 'cancelled'].includes(order.status) && (
                            <button
                                type="button"
                                onClick={handleBuyAgain}
                                disabled={isBuyingAgain}
                                className={buttonClass({ variant: 'dark', size: 'md' })}
                            >
                                {isBuyingAgain ? 'Adding...' : 'Buy again'}
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <AlertModal
                isOpen={isConfirmModalOpen}
                onClose={() => setIsConfirmModalOpen(false)}
                title="Confirm order received"
                message="Confirm that you have received your order in good condition. This marks the order as completed."
                type="confirm"
                confirmText="Order received"
                onConfirm={handleConfirmReceived}
            />
        </div>
    );
}

function OrderItemRow({
    item,
    getImageUrl,
    getItemName,
}: {
    item: OrderItem;
    getImageUrl: (item: OrderItem) => string | null;
    getItemName: (item: OrderItem) => string;
}) {
    const [showDetails, setShowDetails] = useState(false);

    const metadata = item.metadata || {};

    const primaryKeys = ['base_flavour', 'frosting', 'flavour', 'base', 'cake_flavour'];
    const secondaryKeys = ['dietary', 'dietary_options', 'design_notes', 'notes', 'message', 'special_instructions'];

    const primaryEntries = Object.entries(metadata).filter(([key, val]) =>
        primaryKeys.some(pk => key.toLowerCase().includes(pk.toLowerCase())) && val && String(val).trim() !== ''
    );

    const secondaryEntries = Object.entries(metadata).filter(([key]) =>
        secondaryKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))
    );

    const otherEntries = Object.entries(metadata).filter(([key]) =>
        !primaryKeys.some(pk => key.toLowerCase().includes(pk.toLowerCase())) &&
        !secondaryKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))
    );

    return (
        <div className="p-5 hover:bg-canvas/40 transition-colors">
            <div className="flex gap-5">
                <div className="w-16 h-16 bg-subtle rounded-[10px] border border-hairline overflow-hidden flex-shrink-0 relative">
                    {getImageUrl(item) ? (
                        <img src={getImageUrl(item)!} alt={getItemName(item)} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-[11px] text-ink-muted">
                            No img
                        </div>
                    )}
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <h4 className="text-base font-medium text-ink line-clamp-2">
                        {getItemName(item)}
                    </h4>

                    {(primaryEntries.length > 0 || otherEntries.length > 0) && (
                        <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {primaryEntries.map(([key, val]) => (
                                <span key={key} className="text-xs px-2 py-0.5 bg-blush text-rose rounded-md border border-blush-border">
                                    {String(val)}
                                </span>
                            ))}
                            {otherEntries.map(([key, val]) => (
                                <span key={key} className="text-xs px-2 py-0.5 bg-subtle text-ink-secondary rounded-md border border-hairline">
                                    {String(val)}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center gap-3 mt-1.5">
                        <span className="text-xs text-ink-muted tabular-nums">Qty {item.quantity}</span>

                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowDetails(!showDetails);
                            }}
                            className="text-xs font-medium text-rose hover:underline flex items-center gap-1"
                        >
                            <ChevronDown className={`w-3 h-3 transition-transform ${showDetails ? 'rotate-180' : ''}`} aria-hidden="true" />
                            {showDetails ? 'Hide details' : 'View details'}
                        </button>
                    </div>
                </div>

                <div className="text-right flex flex-col justify-center shrink-0">
                    <div className="text-sm font-semibold text-ink tabular-nums">
                        RM {(item.price_at_purchase || 0).toFixed(2)}
                        <span className="text-xs text-ink-muted font-normal"> / pc</span>
                    </div>
                </div>
            </div>

            <AnimatePresence>
                {showDetails && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="mt-4 ml-12 pl-4 border-l border-hairline space-y-1.5">
                            {Object.keys(metadata).length > 0 ? (
                                Object.entries(metadata).map(([key, val]) => (
                                    <TruncatedDetail key={key} label={key} value={String(val) || '-'} />
                                ))
                            ) : (
                                <p className="text-xs text-ink-muted">No additional details</p>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function TruncatedDetail({ label, value }: { label: string; value: string }) {
    const [expanded, setExpanded] = useState(false);
    const isLong = value.length > 80;

    return (
        <div className="text-xs">
            <span className="text-ink-muted capitalize">{label.replace(/_/g, ' ')}: </span>
            <span className="text-ink-secondary break-words">
                {isLong && !expanded ? (
                    <>
                        {value.slice(0, 80)}...
                        <button
                            type="button"
                            onClick={() => setExpanded(true)}
                            className="text-rose hover:underline ml-1"
                        >
                            more
                        </button>
                    </>
                ) : (
                    <>
                        {value}
                        {isLong && (
                            <button
                                type="button"
                                onClick={() => setExpanded(false)}
                                className="text-rose hover:underline ml-1"
                            >
                                less
                            </button>
                        )}
                    </>
                )}
            </span>
        </div>
    );
}