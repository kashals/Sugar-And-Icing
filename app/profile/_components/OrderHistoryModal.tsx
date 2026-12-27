import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Search, Filter, ChevronDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import SharedSearchBar from '@/app/components/ui/SharedSearchBar';
import SharedFilterDropdown from '@/app/components/ui/SharedFilterDropdown';
import SharedPagination from '@/app/components/ui/SharedPagination';

import { CartItem, Order, OrderItem } from '@/types';
import dynamic from 'next/dynamic';
import RateOrderModal from '@/app/components/RateOrderModal';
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
    { id: 'to_pay', label: 'To Pay', status: 'pending_payment' },
    { id: 'paid', label: 'Paid', status: 'paid' },
    { id: 'preparing', label: 'Preparing', status: 'processing' },
    { id: 'ready', label: 'Ready to Pickup', status: 'shipped' },
    { id: 'completed', label: 'Completed', status: ['delivered', 'completed'] },
    { id: 'cancelled', label: 'Cancelled', status: 'cancelled' },
];

export default function OrderHistoryModal({ isOpen, onClose, orders }: OrderHistoryModalProps) {
    const router = useRouter();
    const [activeTab, setActiveTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [sortOption, setSortOption] = useState('newest');
    const ITEMS_PER_PAGE = 5;

    // Reset page when filters change
    if (activeTab !== 'all' || searchQuery || sortOption !== 'newest') {
        // This causes infinite loop if we set state directly in render. 
        // Better to use useEffect for resets or just slice based on current filtered list length.
        // Actually, let's use useEffect to reset page.
    }

    const filteredOrders = orders.filter(order => {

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
            order.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
            Boolean(
                order.order_items?.some((item) => {
                    const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                    const pName = prod?.name ?? item.product_name ?? '';
                    return pName.toLowerCase().includes(searchQuery.toLowerCase());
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

    if (!isOpen) return null;

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 h-screen w-screen bg-espresso/55 backdrop-blur-[2px] z-[60] flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.98, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.98, opacity: 0 }}
                            onClick={(e) => e.stopPropagation()}
                            className="bg-canvas w-full max-w-5xl h-[85vh] rounded-[20px] shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] flex flex-col overflow-hidden border border-hairline overscroll-contain"
                        >
                            <div className="bg-surface px-7 py-5 flex items-center justify-between border-b border-hairline">
                                <div>
                                    <h2 className="text-3xl font-serif font-medium text-ink">Order history</h2>
                                    <p className="text-sm text-ink-secondary mt-0.5">Track your past and active purchases</p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close order history"
                                    onClick={onClose}
                                    className="w-10 h-10 hover:bg-subtle rounded-[10px] border border-hairline flex items-center justify-center text-ink-secondary hover:text-ink transition-colors"
                                >
                                    <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                                </button>
                            </div>

                            <div className="bg-surface border-b border-hairline px-6 overflow-x-auto scrollbar-hide">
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

                            <div className="bg-gray-50 p-6 pb-2">
                                <div className="flex gap-4 items-center">
                                    <SharedSearchBar
                                        searchQuery={searchQuery}
                                        setSearchQuery={setSearchQuery}
                                        placeholder="Search by Order ID or Product Name"
                                        className="bg-white border-gray-200"
                                    />
                                    <SharedFilterDropdown
                                        options={[
                                            { label: 'Latest First', value: 'newest' },
                                            { label: 'Oldest First', value: 'oldest' },
                                            { label: 'Price: High to Low', value: 'price_high' },
                                            { label: 'Price: Low to High', value: 'price_low' }
                                        ]}
                                        activeValue={sortOption}
                                        onFilterChange={setSortOption}
                                    />
                                </div>
                            </div>

                            <div className="flex-1 overflow-y-auto p-6 pt-4 space-y-4">
                                {paginatedOrders.length > 0 ? (
                                    paginatedOrders.map(order => (
                                        <HistoryOrderCard key={order.id} order={order} router={router} onOpenRate={() => { onClose(); window.dispatchEvent(new CustomEvent('open-rate', { detail: order })); }} />
                                    ))
                                ) : (
                                    <div className="flex flex-col items-center justify-center h-full text-gray-400 opacity-60">
                                        <div className="w-20 h-20 bg-gray-200 rounded-full flex items-center justify-center mb-4">
                                            <Filter className="w-8 h-8 text-gray-400" />
                                        </div>
                                        <p className="font-medium">No orders found</p>
                                    </div>
                                )}
                            </div>

                            {/* Rate Order Modal - mounted here so each order can open it */}
                            {/* Modal will be controlled from HistoryOrderCard via custom event */}


                            {/* Pagination Controls */}
                            <div className="bg-white border-t border-gray-100 p-4 flex justify-center pb-6">
                                <SharedPagination
                                    currentPage={page}
                                    totalPages={totalPages}
                                    onPageChange={setPage}
                                />
                            </div>

                        </motion.div>
                    </motion.div>
                </>
            )
            }
        </AnimatePresence >
    );
}

function HistoryOrderCard({ order, router, onOpenRate }: { order: Order, router: AppRouterInstance, onOpenRate?: () => void }) {
    const { addItems } = useCart();
    const [isBuyingAgain, setIsBuyingAgain] = useState(false);
    const [isRated, setIsRated] = useState(false);

    const supabase = createClient();

    const checkRated = async () => {
        try {
            const productIds = (order.order_items ?? [])
                .map((it) => {
                    if (Array.isArray(it.products) && it.products[0]?.id) return it.products[0].id;
                    if (it.products && !Array.isArray(it.products) && it.products.id) return it.products.id;
                    if (it.product_id) return it.product_id;
                    if (it.productId) return it.productId;
                    return null;
                })
                .filter((id): id is string => id !== null);

            if (productIds.length === 0) {
                setIsRated(false);
                return;
            }

            const { data, error } = await supabase
                .from('reviews')
                .select('product_id')
                .in('product_id', productIds)
                .eq('order_id', order.id);

            if (error) {
                setIsRated(false);
                return;
            }

            const reviewedProductIds = (data ?? [])
                .map((r) => r.product_id)
                .filter((id): id is string => Boolean(id));

            const allReviewed = productIds.length > 0 && productIds.every((pid) => reviewedProductIds.includes(pid));
            setIsRated(allReviewed);
        } catch {
            setIsRated(false);
        }
    };

    useEffect(() => {
        void checkRated();
        const handler = () => {
            void checkRated();
        };
        window.addEventListener('reviews-updated', handler);
        return () => window.removeEventListener('reviews-updated', handler);
    }, [order.id, supabase]);


    // set status and label color

    const getStatusLabel = (status: string) => {
        switch (status) {
            case 'pending_payment': return { text: 'To Pay', color: 'text-orange-600 bg-orange-50 border-orange-100' };
            case 'paid': return { text: 'Preparing', color: 'text-indigo-600 bg-indigo-50 border-indigo-100' };
            case 'processing': return { text: 'Preparing', color: 'text-indigo-600 bg-indigo-50 border-indigo-100' };
            case 'shipped': return { text: 'Ready to Pickup', color: 'text-blue-600 bg-blue-50 border-blue-100' };
            case 'delivered': return { text: 'Completed', color: 'text-green-600 bg-green-50 border-green-100' };
            case 'cancelled': return { text: 'Cancelled', color: 'text-gray-500 bg-gray-100 border-gray-200' };
            case 'refunded': return { text: 'Refunded', color: 'text-red-600 bg-red-50 border-red-100' };
            default: return { text: status.replace('_', ' '), color: 'text-gray-600 bg-gray-50 border-gray-200' };
        }
    };

    const statusConfig = getStatusLabel(order.status);

    const getImageUrl = (item: OrderItem): string | null => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        if (product?.image_url) return product.image_url;
        if (product?.gallery_images && product.gallery_images.length > 0) return product.gallery_images[0];
        if (typeof item.metadata?.image_url === 'string') return item.metadata.image_url;
        if (typeof item.metadata?.image === 'string') return item.metadata.image;
        return null;
    };

    const getItemName = (item: OrderItem): string => {
        const product = Array.isArray(item.products) ? item.products[0] : item.products;
        return product?.name ?? item.product_name ?? 'Unknown Item';
    };

    const handleContactSeller = () => {
        const message = `Hey i wanted to enquire about my purchase with the order id : Order #${order.id.slice(0, 8).toUpperCase()}`;
        const encodedMessage = encodeURIComponent(message);
        const phoneNumber = '60108091351';
        window.open(`https://wa.me/${phoneNumber}?text=${encodedMessage}`, '_blank');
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
        <div className="bg-surface rounded-2xl border border-hairline overflow-hidden hover:border-border-strong transition-colors">
            <div className="px-6 py-4 border-b border-hairline flex items-center justify-between text-sm bg-surface">
                <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-medium text-ink">Order #{order.id.slice(0, 8).toUpperCase()}</span>
                    <span className="text-ink-muted text-xs tabular-nums">{new Date(order.created_at).toLocaleDateString()}</span>
                </div>
                <div className={`px-2.5 py-0.5 rounded-md text-xs font-medium border ${statusConfig.color}`}>
                    {statusConfig.text}
                </div>
            </div>

            {/* Items List */}
            <div className="divide-y divide-gray-50">
                {order.order_items?.map((item, idx) => (
                    <OrderItemRow key={idx} item={item} getImageUrl={getImageUrl} getItemName={getItemName} />
                ))}
            </div>

            {/* Footer: Total & Actions */}
            <div className="bg-gray-50/50 px-6 py-4 border-t border-gray-100 flex items-center justify-between">
                <div className="flex flex-col">
                    <span className="text-xs text-gray-500">Order Total</span>
                    <span className="text-lg font-bold text-sai-pink">RM {order.total_amount?.toFixed(2)}</span>
                </div>

                {/* Actions Row */}
                <div className="flex gap-3">
                    {order.status === 'pending_payment' && (
                        <button
                            onClick={() => router.push(`/checkout?orderId=${order.id}`)}
                            className="px-5 py-2.5 bg-white border border-sai-pink text-sai-pink text-sm font-medium rounded-xl hover:bg-pink-50 transition-colors shadow-sm"
                        >
                            Pay Now
                        </button>
                    )}
                    {['delivered', 'completed'].includes(order.status) && (
                        <>
                            {!isRated ? (
                                <button onClick={() => { if (onOpenRate) onOpenRate(); }} className="px-5 py-2.5 bg-white border border-sai-pink text-sai-pink text-sm font-medium rounded-xl hover:bg-pink-50 transition-colors shadow-sm">
                                    Rate Order
                                </button>
                            ) : (
                                <button disabled className="px-5 py-2.5 bg-white border border-gray-200 text-gray-400 text-sm font-medium rounded-xl shadow-sm cursor-not-allowed">Rated</button>
                            )}
                        </>
                    )}

                    <button
                        onClick={handleContactSeller}
                        className="px-5 py-2.5 bg-white border border-gray-200 text-sai-charcoal text-sm font-medium rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-colors shadow-sm"
                    >
                        Contact Seller
                    </button>

                    {['completed', 'cancelled'].includes(order.status) && (
                        <button
                            onClick={handleBuyAgain}
                            disabled={isBuyingAgain}
                            className="px-5 py-2.5 bg-white border border-gray-200 text-sai-charcoal text-sm font-medium rounded-xl hover:bg-gray-50 hover:border-gray-300 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isBuyingAgain ? 'Adding...' : 'Buy Again'}
                        </button>
                    )}
                </div>
            </div>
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

    // primary fields - show outside
    const primaryKeys = ['base_flavour', 'frosting', 'flavour', 'base', 'cake_flavour'];
    // secondary fields - show in dropdown
    const secondaryKeys = ['dietary', 'dietary_options', 'design_notes', 'notes', 'message', 'special_instructions'];

    const primaryEntries = Object.entries(metadata).filter(([key, val]) =>
        primaryKeys.some(pk => key.toLowerCase().includes(pk.toLowerCase())) && val && String(val).trim() !== ''
    );

    const secondaryEntries = Object.entries(metadata).filter(([key]) =>
        secondaryKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))
    );

    // anything else that's not primary or secondary
    const otherEntries = Object.entries(metadata).filter(([key]) =>
        !primaryKeys.some(pk => key.toLowerCase().includes(pk.toLowerCase())) &&
        !secondaryKeys.some(sk => key.toLowerCase().includes(sk.toLowerCase()))
    );

    const hasSecondaryDetails = secondaryEntries.length > 0;

    return (
        <div className="p-6 hover:bg-gray-50/30 transition-colors">
            <div className="flex gap-6">
                {/* Image */}
                <div className="w-20 h-20 bg-gray-100 rounded-xl border border-gray-100 overflow-hidden flex-shrink-0 relative">
                    {getImageUrl(item) ? (
                        <img src={getImageUrl(item)!} alt="Product" className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-gray-400 bg-gray-50">
                            No Img
                        </div>
                    )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <h4 className="text-base font-medium text-sai-charcoal line-clamp-2">
                        {getItemName(item)}
                    </h4>

                    {/* Primary metadata - always visible */}
                    {(primaryEntries.length > 0 || otherEntries.length > 0) && (
                        <div className="flex flex-wrap gap-2 mt-2">
                            {primaryEntries.map(([key, val]) => (
                                <span key={key} className="text-xs px-2 py-1 bg-pink-50 text-pink-700 rounded-md border border-pink-100">
                                    {String(val)}
                                </span>
                            ))}
                            {otherEntries.map(([key, val]) => (
                                <span key={key} className="text-xs px-2 py-1 bg-gray-50 text-gray-600 rounded-md border border-gray-100">
                                    {String(val)}
                                </span>
                            ))}
                        </div>
                    )}

                    <div className="flex items-center gap-3 mt-1">
                        <span className="text-sm text-gray-500">x{item.quantity}</span>

                        {/* View Details toggle - always show */}
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                setShowDetails(!showDetails);
                            }}
                            className="text-xs text-gray-400 hover:text-gray-600 flex items-center gap-1"
                        >
                            <ChevronDown className={`w-3 h-3 transition-transform ${showDetails ? 'rotate-180' : ''}`} />
                            {showDetails ? 'Hide' : 'View Details'}
                        </button>
                    </div>
                </div>

                {/* Price */}
                <div className="text-right flex flex-col justify-center">
                    <div className="text-sm font-medium text-sai-charcoal">
                        RM {(item.price_at_purchase || 0).toFixed(2)}
                        <span className="text-xs text-gray-400 font-normal">/ pc</span>
                    </div>
                </div>
            </div>

            {/* Collapsible Details */}
            <AnimatePresence>
                {showDetails && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="mt-4 ml-26 pl-6 border-l-2 border-gray-100 space-y-2">
                            {Object.keys(metadata).length > 0 ? (
                                Object.entries(metadata).map(([key, val]) => (
                                    <TruncatedDetail key={key} label={key} value={String(val) || '-'} />
                                ))
                            ) : (
                                <p className="text-sm text-gray-400 italic">No additional details</p>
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
        <div className="text-sm">
            <span className="text-gray-400 capitalize">{label.replace(/_/g, ' ')}: </span>
            <span className="text-gray-600 break-words">
                {isLong && !expanded ? (
                    <>
                        {value.slice(0, 80)}...
                        <button
                            onClick={() => setExpanded(true)}
                            className="text-sai-pink hover:underline ml-1"
                        >
                            more
                        </button>
                    </>
                ) : (
                    <>
                        {value}
                        {isLong && (
                            <button
                                onClick={() => setExpanded(false)}
                                className="text-sai-pink hover:underline ml-1"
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