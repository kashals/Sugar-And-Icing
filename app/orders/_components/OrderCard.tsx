import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import type { Order, OrderItem } from '@/types';
import { getOrderStatusBadgeClass, getOrderStatusLabel } from '@/lib/pricing';

interface OrderCardProps {
    order: Order;
}

function getItemImageUrl(item: OrderItem): string | null {
    const product = Array.isArray(item.products) ? item.products[0] : item.products;
    if (product?.image_url) return product.image_url;
    if (product?.gallery_images && product.gallery_images.length > 0) return product.gallery_images[0];
    const metaImg = item.metadata?.image_url;
    return typeof metaImg === 'string' ? metaImg : null;
}

export default function OrderCard({ order }: OrderCardProps) {
    const [expanded, setExpanded] = useState(false);

    return (
        <div className="border border-neutral-200 rounded-2xl p-4 md:p-6 mb-4 hover:border-pink-200 transition-colors bg-white">
            <div className="flex items-start justify-between mb-4">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="font-serif font-bold text-sai-charcoal">
                            Order #{order.id.slice(0, 8).toUpperCase()}
                        </span>
                        <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${getOrderStatusBadgeClass(order.status)}`}
                        >
                            {getOrderStatusLabel(order.status)}
                        </span>
                    </div>
                    <p className="text-xs text-neutral-500">
                        {new Date(order.created_at).toLocaleDateString(undefined, {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                        })}
                    </p>
                </div>
                <div className="text-right">
                    <p className="font-bold text-sai-pink-dark">RM {Number(order.total_amount).toFixed(2)}</p>
                    <p className="text-xs text-neutral-500">
                        {order.items_count ?? order.order_items?.length ?? 1} item(s)
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-3 pt-4 border-t border-neutral-100">
                <button
                    type="button"
                    onClick={() => setExpanded((prev) => !prev)}
                    className="flex-1 min-h-[40px] py-2 text-xs font-semibold text-sai-charcoal bg-neutral-50 rounded-lg hover:bg-neutral-100 transition-colors flex items-center justify-center gap-1"
                >
                    {expanded ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" /> : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
                    {expanded ? 'Hide Details' : 'View Details'}
                </button>
            </div>

            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        <div className="pt-4 space-y-3">
                            {(order.order_items ?? []).map((item) => {
                                const imgUrl = getItemImageUrl(item);
                                const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                                const label = prod?.name ?? item.product_name ?? 'Bakery item';
                                return (
                                    <div key={item.id} className="flex gap-3 text-sm">
                                        <div className="w-12 h-12 bg-neutral-100 rounded-md overflow-hidden flex-shrink-0 border border-neutral-200">
                                            {imgUrl ? (
                                                <img src={imgUrl} className="w-full h-full object-cover" alt={label} />
                                            ) : (
                                                <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">
                                                    No Img
                                                </div>
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <div className="flex justify-between items-start gap-2">
                                                <div>
                                                    <p className="font-medium text-sai-charcoal truncate">{label}</p>
                                                    {item.metadata && Object.keys(item.metadata).length > 0 && (
                                                        <p className="text-xs text-neutral-500 mt-0.5 truncate">
                                                            {Object.values(item.metadata)
                                                                .map((v) => (Array.isArray(v) ? v.join(', ') : String(v ?? '')))
                                                                .filter(Boolean)
                                                                .join(', ')}
                                                        </p>
                                                    )}
                                                </div>
                                                <span className="text-sai-charcoal/80 font-medium whitespace-nowrap text-xs">
                                                    RM {(Number(item.price_at_purchase) || 0).toFixed(2)} x {item.quantity}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
