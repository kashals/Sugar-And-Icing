import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import { MapPin, Calendar, Clock, CreditCard, ShoppingBag, Package, ExternalLink } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { formatCurrency, getInitials } from '@/lib/utils';
import { StatusSelect } from '../_components/StatusSelect';
import { PrintReceiptButton } from '../_components/PrintReceiptButton';

export const metadata = {
    title: 'Order Receipt - Admin',
};

interface AddressSnapshot {
    first_name?: string | null;
    last_name?: string | null;
    email?: string | null;
    phone?: string | null;
    address_line1?: string | null;
    address_line2?: string | null;
    city?: string | null;
    state?: string | null;
    postcode?: string | null;
}

function renderMetadataEntries(metadata: unknown): Array<{ key: string; value: string }> {
    if (!metadata || typeof metadata !== 'object') return [];
    const entries: Array<{ key: string; value: string }> = [];
    for (const [k, v] of Object.entries(metadata as Record<string, unknown>)) {
        if (v === null || v === undefined) continue;
        if (Array.isArray(v)) {
            if (v.length === 0) continue;
            entries.push({ key: k.replace(/_/g, ' '), value: v.join(', ') });
        } else {
            const str = String(v).trim();
            if (!str) continue;
            entries.push({ key: k.replace(/_/g, ' '), value: str });
        }
    }
    return entries;
}

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
    await requireAdminPage();
    const { id } = await params;
    const supabase = await createClient();

    const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', id)
        .single();

    if (orderError || !order) {
        notFound();
    }

    const [{ data: profile }, { data: items }] = await Promise.all([
        order.user_id
            ? supabase.from('profiles').select('id, first_name, last_name, email, username, avatar_url, phone').eq('id', order.user_id).single()
            : Promise.resolve({ data: null }),
        supabase
            .from('order_items')
            .select('id, product_name, quantity, price_at_purchase, metadata, products(image_url, gallery_images)')
            .eq('order_id', id),
    ]);

    const address =
        order.delivery_address_snapshot && typeof order.delivery_address_snapshot === 'object'
            ? (order.delivery_address_snapshot as unknown as AddressSnapshot)
            : null;

    const firstName = profile?.first_name ?? address?.first_name ?? '';
    const lastName = profile?.last_name ?? address?.last_name ?? '';
    const email = profile?.email ?? address?.email ?? '';
    const customerName = [firstName, lastName].filter(Boolean).join(' ').trim() || email || 'Guest Customer';
    const initials = getInitials(firstName || undefined, lastName || undefined, email || undefined);
    const shortId = order.id.split('-')[0].toUpperCase();

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-12">
            <div className="border-b border-neutral-200 pb-5 print:hidden">
                <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Order #{shortId}</h1>
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 mt-1 text-sm font-medium text-neutral-500">
                    <Link href="/admin" className="hover:text-sai-charcoal transition-colors">Dashboard</Link>
                    <span className="text-neutral-300" aria-hidden="true">/</span>
                    <Link href="/admin/orders" className="hover:text-sai-charcoal transition-colors">Orders</Link>
                    <span className="text-neutral-300" aria-hidden="true">/</span>
                    <span className="text-sai-pink-dark">#{shortId}</span>
                </nav>
            </div>

            <div className="flex flex-col lg:flex-row gap-6">
                <div className="flex-1 min-w-0">
                    <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
                        <div className="p-6 sm:p-8 border-b border-neutral-100 bg-neutral-50/40">
                            <div className="flex flex-wrap justify-between items-start gap-4 mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="bg-sai-pink-light p-2.5 rounded-xl">
                                        <ShoppingBag className="h-5 w-5 text-sai-pink-dark" aria-hidden="true" />
                                    </div>
                                    <div>
                                        <h2 className="text-2xl font-serif font-bold text-sai-charcoal">Order Receipt</h2>
                                        <p className="text-xs text-neutral-500 font-mono mt-0.5 break-all">{order.id}</p>
                                        <p className="text-xs text-neutral-600 mt-1 flex items-center gap-1.5">
                                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                                            {format(new Date(order.created_at), "MMMM d, yyyy 'at' h:mm a")}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 print:hidden">
                                    <StatusSelect orderId={order.id} currentStatus={order.status} />
                                    <PrintReceiptButton />
                                </div>
                            </div>

                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 bg-white border border-neutral-200 rounded-xl">
                                <div className="flex items-center gap-4 min-w-0">
                                    <div className="h-14 w-14 rounded-full bg-sai-pink-light text-sai-pink-dark flex items-center justify-center text-lg font-bold overflow-hidden relative shrink-0">
                                        {profile?.avatar_url ? (
                                            <Image src={profile.avatar_url} alt={customerName} fill className="object-cover" />
                                        ) : (
                                            initials
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-bold text-sai-charcoal truncate">{customerName}</p>
                                        {email && <p className="text-sm text-neutral-600 truncate">{email}</p>}
                                        {(profile?.phone ?? address?.phone) && (
                                            <p className="text-xs text-neutral-500">{profile?.phone ?? address?.phone}</p>
                                        )}
                                        {profile && (
                                            <Link
                                                href={`/admin/customers/${profile.id}`}
                                                className="text-xs text-sai-pink-dark font-semibold mt-1 inline-flex items-center gap-1 hover:underline print:hidden"
                                            >
                                                View Customer <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                            </Link>
                                        )}
                                    </div>
                                </div>
                                <div className="sm:text-right shrink-0">
                                    <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block">Total</span>
                                    <span className="text-2xl font-serif font-bold text-sai-charcoal">
                                        {formatCurrency(Number(order.total_amount))}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 sm:p-8">
                            <h3 className="text-lg font-serif font-bold text-sai-charcoal mb-4 flex items-center gap-2">
                                <Package className="h-5 w-5 text-sai-pink-dark" aria-hidden="true" />
                                Order Items
                            </h3>
                            <div className="border border-neutral-200 rounded-xl overflow-x-auto">
                                <table className="w-full text-left min-w-[500px]">
                                    <thead className="bg-neutral-50 text-[11px] font-bold uppercase tracking-wider text-neutral-500 border-b border-neutral-200">
                                        <tr>
                                            <th className="py-3.5 px-5">Product</th>
                                            <th className="py-3.5 px-5 text-center">Qty</th>
                                            <th className="py-3.5 px-5 text-right">Price</th>
                                            <th className="py-3.5 px-5 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-neutral-100">
                                        {items && items.length > 0 ? (
                                            items.map((item) => {
                                                const prod = Array.isArray(item.products) ? item.products[0] : item.products;
                                                const img = prod?.image_url ?? prod?.gallery_images?.[0] ?? null;
                                                const metaEntries = renderMetadataEntries(item.metadata);

                                                return (
                                                    <tr key={item.id} className="text-sm align-top">
                                                        <td className="py-4 px-5">
                                                            <div className="flex items-start gap-3">
                                                                <div className="h-12 w-12 rounded-lg bg-neutral-100 overflow-hidden relative shrink-0 border border-neutral-200">
                                                                    {img ? (
                                                                        <Image src={img} alt={item.product_name} fill className="object-cover" />
                                                                    ) : (
                                                                        <div className="h-full w-full flex items-center justify-center text-neutral-400">
                                                                            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <div className="space-y-1">
                                                                    <p className="font-bold text-sai-charcoal">{item.product_name}</p>
                                                                    {metaEntries.map((entry) => (
                                                                        <p key={entry.key} className="text-xs text-neutral-600">
                                                                            <span className="capitalize font-medium text-neutral-700">{entry.key}:</span>{' '}
                                                                            {entry.value}
                                                                        </p>
                                                                    ))}
                                                                </div>
                                                            </div>
                                                        </td>
                                                        <td className="py-4 px-5 text-center font-semibold text-sai-charcoal">
                                                            x{item.quantity}
                                                        </td>
                                                        <td className="py-4 px-5 text-right text-neutral-600">
                                                            {formatCurrency(Number(item.price_at_purchase))}
                                                        </td>
                                                        <td className="py-4 px-5 text-right font-bold text-sai-charcoal">
                                                            {formatCurrency(Number(item.price_at_purchase) * item.quantity)}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        ) : (
                                            <tr>
                                                <td colSpan={4} className="py-10 text-center text-neutral-500 text-sm">
                                                    No line items found for this order.
                                                </td>
                                            </tr>
                                        )}
                                    </tbody>
                                    <tfoot className="bg-neutral-50 border-t border-neutral-200">
                                        <tr>
                                            <td colSpan={3} className="py-4 px-5 text-right font-bold text-neutral-600 uppercase tracking-wider text-xs">
                                                Grand Total
                                            </td>
                                            <td className="py-4 px-5 text-right text-xl font-serif font-bold text-sai-charcoal">
                                                {formatCurrency(Number(order.total_amount))}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="w-full lg:w-80 space-y-6">
                    <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
                        <div className="p-5 border-b border-neutral-100 bg-neutral-50/50">
                            <h3 className="font-bold text-sai-charcoal flex items-center gap-2 text-sm">
                                <CreditCard className="h-4 w-4 text-sai-pink-dark" aria-hidden="true" />
                                Fulfillment &amp; Payment
                            </h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1.5">
                                    Service Type
                                </span>
                                <span className="px-3 py-1 bg-sai-pink-light text-sai-pink-dark rounded-lg text-xs font-bold capitalize">
                                    {order.delivery_type || 'Pickup'}
                                </span>
                            </div>

                            <div>
                                <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1.5">
                                    Schedule
                                </span>
                                <div className="space-y-1.5 text-sm text-neutral-700">
                                    <p className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                                        {order.delivery_date ? format(new Date(order.delivery_date), 'EEEE, MMM d, yyyy') : 'Not scheduled'}
                                    </p>
                                    <p className="flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-neutral-400" aria-hidden="true" />
                                        {order.delivery_slot || 'No slot selected'}
                                    </p>
                                </div>
                            </div>

                            <div>
                                <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1.5">
                                    Payment Method
                                </span>
                                <p className="text-sm font-medium text-sai-charcoal capitalize">
                                    {(order.payment_method || 'card').replace(/_/g, ' ')}
                                </p>
                                {order.receipt_url && (
                                    <a
                                        href={order.receipt_url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sai-pink-dark hover:underline mt-2 print:hidden"
                                    >
                                        View Stripe Receipt <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
                        <div className="p-5 border-b border-neutral-100 bg-neutral-50/50">
                            <h3 className="font-bold text-sai-charcoal flex items-center gap-2 text-sm">
                                <MapPin className="h-4 w-4 text-sai-pink-dark" aria-hidden="true" />
                                Delivery Address
                            </h3>
                        </div>
                        <div className="p-5">
                            {order.delivery_type === 'delivery' && address?.address_line1 ? (
                                <div className="space-y-2 text-sm text-neutral-700">
                                    <p className="font-bold text-sai-charcoal">{customerName}</p>
                                    {address.phone && <p className="text-xs text-neutral-600">{address.phone}</p>}
                                    <p className="leading-relaxed">
                                        {address.address_line1}
                                        {address.address_line2 ? <><br />{address.address_line2}</> : null}
                                        <br />
                                        {address.postcode} {address.city}, {address.state}
                                    </p>
                                    <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address.address_line1} ${address.city ?? ''} ${address.state ?? ''} ${address.postcode ?? ''}`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs text-sai-pink-dark font-semibold hover:underline pt-1 print:hidden"
                                    >
                                        Open in Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </a>
                                </div>
                            ) : (
                                <p className="text-sm text-neutral-600">
                                    Self pickup at Lot 633, Jalan Tebing, Brickfields, 50470 Kuala Lumpur.
                                </p>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
