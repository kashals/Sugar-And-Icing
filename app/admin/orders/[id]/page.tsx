import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import {
    MapPin,
    Calendar,
    Clock,
    CreditCard,
    ShoppingBag,
    Package,
    ExternalLink,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { formatCurrency, getInitials } from '@/lib/utils';
import { isSafeStripeReceiptUrl } from '@/lib/pricing';
import { autoCompleteOverdueOrders } from '@/lib/order-lifecycle';
import { reconcileOrderWithStripe } from '@/lib/stripe-sync';
import { uuidSchema } from '@/lib/validations';
import { AdminPageHeader } from '../../_components/AdminPageHeader';
import { StatusSelect } from '../_components/StatusSelect';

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
    if (!uuidSchema.safeParse(id).success) {
        notFound();
    }
    await autoCompleteOverdueOrders();
    const supabase = await createClient();

    const { data: order, error: orderError } = await supabase
        .from('orders')
        .select('*')
        .eq('id', id)
        .single();

    if (orderError || !order) {
        notFound();
    }

    if (
        order.stripe_payment_intent_id &&
        order.status.toLowerCase() !== 'cancelled' &&
        order.status.toLowerCase() !== 'refunded'
    ) {
        const synced = await reconcileOrderWithStripe(order.id);
        if (synced.success) {
            if (synced.status) order.status = synced.status;
            if (synced.receiptUrl) order.receipt_url = synced.receiptUrl;
            if (synced.paymentMethod) order.payment_method = synced.paymentMethod;
        }
    }

    const [{ data: profile }, { data: items }] = await Promise.all([
        order.user_id
            ? supabase
                  .from('profiles')
                  .select('id, first_name, last_name, email, username, avatar_url, phone')
                  .eq('id', order.user_id)
                  .single()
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
    const customerName =
        [firstName, lastName].filter(Boolean).join(' ').trim() || email || 'Guest Customer';
    const initials = getInitials(firstName || undefined, lastName || undefined, email || undefined);
    const shortId = order.id.split('-')[0].toUpperCase();

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-8">
            <AdminPageHeader
                title={`Order #${shortId}`}
                subtitle={`Placed ${format(new Date(order.created_at), "MMM d, yyyy 'at' h:mm a")}`}
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    { label: 'Orders', href: '/admin/orders' },
                    { label: `#${shortId}` },
                ]}
                className="print:hidden"
                actions={
                    <StatusSelect
                        orderId={order.id}
                        currentStatus={order.status}
                        paymentMethod={order.payment_method}
                        hasStripeIntent={Boolean(order.stripe_payment_intent_id)}
                        hasCustomerAccount={Boolean(order.user_id)}
                        deliveredAt={order.delivered_at ?? order.updated_at}
                    />
                }
            />

            <div className="flex flex-col lg:flex-row gap-6">
                <div className="flex-1 min-w-0">
                    <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
                        <div className="p-5 sm:p-6 border-b border-hairline bg-canvas/50 space-y-4">
                            <div className="flex items-start justify-between gap-4">
                                <div className="flex items-center gap-3 min-w-0">
                                    <div className="w-10 h-10 rounded-xl bg-blush text-rose flex items-center justify-center shrink-0">
                                        <ShoppingBag className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
                                    </div>
                                    <div className="min-w-0">
                                        <h2 className="text-lg font-serif font-medium text-ink">Order receipt</h2>
                                        <p className="text-xs text-ink-muted font-mono truncate">{order.id}</p>
                                    </div>
                                </div>
                                <div className="text-right shrink-0">
                                    <span className="text-xs text-ink-muted block">Total</span>
                                    <span className="text-xl sm:text-2xl font-serif font-medium text-ink tabular-nums">
                                        {formatCurrency(Number(order.total_amount))}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center justify-between gap-4 p-4 bg-surface border border-hairline rounded-xl">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="h-11 w-11 rounded-full bg-blush text-rose flex items-center justify-center text-sm font-semibold overflow-hidden relative shrink-0">
                                        {profile?.avatar_url ? (
                                            <Image
                                                src={profile.avatar_url}
                                                alt={customerName}
                                                fill
                                                className="object-cover"
                                            />
                                        ) : (
                                            initials
                                        )}
                                    </div>
                                    <div className="min-w-0">
                                        <p className="font-semibold text-sm text-ink truncate">{customerName}</p>
                                        {email && <p className="text-xs text-ink-secondary truncate">{email}</p>}
                                        {(profile?.phone ?? address?.phone) && (
                                            <p className="text-xs text-ink-muted">{profile?.phone ?? address?.phone}</p>
                                        )}
                                    </div>
                                </div>
                                {profile && (
                                    <Link
                                        href={`/admin/customers/${profile.id}`}
                                        className="text-xs text-rose font-medium inline-flex items-center gap-1 hover:underline shrink-0 print:hidden"
                                    >
                                        Profile <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="p-5 sm:p-6">
                            <h3 className="text-base font-serif font-medium text-ink mb-4 flex items-center gap-2">
                                <Package className="h-4 w-4 text-rose" strokeWidth={1.6} aria-hidden="true" />
                                Order items
                            </h3>

                            {!items || items.length === 0 ? (
                                <div className="py-10 text-center text-ink-muted text-sm border border-hairline rounded-xl">
                                    No line items found for this order.
                                </div>
                            ) : (
                                <>
                                    <div className="sm:hidden border border-hairline rounded-xl divide-y divide-hairline overflow-hidden">
                                        {items.map((item) => {
                                            const prod = Array.isArray(item.products)
                                                ? item.products[0]
                                                : item.products;
                                            const img = prod?.image_url ?? prod?.gallery_images?.[0] ?? null;
                                            const metaEntries = renderMetadataEntries(item.metadata);

                                            return (
                                                <div key={item.id} className="p-3.5 space-y-2">
                                                    <div className="flex items-start gap-3">
                                                        <div className="h-11 w-11 rounded-lg bg-canvas overflow-hidden relative shrink-0 border border-hairline">
                                                            {img ? (
                                                                <Image
                                                                    src={img}
                                                                    alt={item.product_name}
                                                                    fill
                                                                    className="object-cover"
                                                                />
                                                            ) : (
                                                                <div className="h-full w-full flex items-center justify-center text-ink-muted">
                                                                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                                                                </div>
                                                            )}
                                                        </div>
                                                        <div className="min-w-0 flex-1">
                                                            <p className="text-sm font-semibold text-ink">
                                                                {item.product_name}
                                                            </p>
                                                            <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                                                                {formatCurrency(Number(item.price_at_purchase))} x {item.quantity}
                                                            </p>
                                                        </div>
                                                        <p className="text-sm font-semibold text-ink tabular-nums shrink-0">
                                                            {formatCurrency(Number(item.price_at_purchase) * item.quantity)}
                                                        </p>
                                                    </div>
                                                    {metaEntries.length > 0 && (
                                                        <div className="pl-14 space-y-0.5">
                                                            {metaEntries.map((entry) => (
                                                                <p key={entry.key} className="text-xs text-ink-secondary">
                                                                    <span className="capitalize font-medium text-ink">
                                                                        {entry.key}:
                                                                    </span>{' '}
                                                                    {entry.value}
                                                                </p>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                        <div className="px-4 py-3 bg-canvas/60 flex items-center justify-between">
                                            <span className="text-xs font-medium text-ink-secondary">Grand total</span>
                                            <span className="text-lg font-serif font-medium text-ink tabular-nums">
                                                {formatCurrency(Number(order.total_amount))}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="hidden sm:block border border-hairline rounded-xl overflow-x-auto">
                                        <table className="w-full text-left">
                                            <thead className="bg-admin-bg text-xs font-medium text-ink-muted border-b border-hairline">
                                                <tr>
                                                    <th className="py-3 px-5">Product</th>
                                                    <th className="py-3 px-4 text-center">Qty</th>
                                                    <th className="py-3 px-4 text-right">Price</th>
                                                    <th className="py-3 px-5 text-right">Total</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-hairline">
                                                {items.map((item) => {
                                                    const prod = Array.isArray(item.products)
                                                        ? item.products[0]
                                                        : item.products;
                                                    const img = prod?.image_url ?? prod?.gallery_images?.[0] ?? null;
                                                    const metaEntries = renderMetadataEntries(item.metadata);

                                                    return (
                                                        <tr key={item.id} className="text-sm align-top">
                                                            <td className="py-4 px-5">
                                                                <div className="flex items-start gap-3">
                                                                    <div className="h-11 w-11 rounded-lg bg-canvas overflow-hidden relative shrink-0 border border-hairline">
                                                                        {img ? (
                                                                            <Image
                                                                                src={img}
                                                                                alt={item.product_name}
                                                                                fill
                                                                                className="object-cover"
                                                                            />
                                                                        ) : (
                                                                            <div className="h-full w-full flex items-center justify-center text-ink-muted">
                                                                                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                    <div className="space-y-1">
                                                                        <p className="font-semibold text-ink">
                                                                            {item.product_name}
                                                                        </p>
                                                                        {metaEntries.map((entry) => (
                                                                            <p key={entry.key} className="text-xs text-ink-secondary">
                                                                                <span className="capitalize font-medium text-ink">
                                                                                    {entry.key}:
                                                                                </span>{' '}
                                                                                {entry.value}
                                                                            </p>
                                                                        ))}
                                                                    </div>
                                                                </div>
                                                            </td>
                                                            <td className="py-4 px-4 text-center font-medium text-ink tabular-nums">
                                                                x{item.quantity}
                                                            </td>
                                                            <td className="py-4 px-4 text-right text-ink-secondary tabular-nums">
                                                                {formatCurrency(Number(item.price_at_purchase))}
                                                            </td>
                                                            <td className="py-4 px-5 text-right font-semibold text-ink tabular-nums">
                                                                {formatCurrency(Number(item.price_at_purchase) * item.quantity)}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                            <tfoot className="bg-canvas/60 border-t border-hairline">
                                                <tr>
                                                    <td
                                                        colSpan={3}
                                                        className="py-3.5 px-5 text-right font-medium text-ink-secondary text-sm"
                                                    >
                                                        Grand total
                                                    </td>
                                                    <td className="py-3.5 px-5 text-right text-lg font-serif font-medium text-ink tabular-nums">
                                                        {formatCurrency(Number(order.total_amount))}
                                                    </td>
                                                </tr>
                                            </tfoot>
                                        </table>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <div className="w-full lg:w-80 space-y-5">
                    <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-hairline bg-canvas/50">
                            <h3 className="font-semibold text-ink flex items-center gap-2 text-sm">
                                <CreditCard className="h-4 w-4 text-rose" strokeWidth={1.6} aria-hidden="true" />
                                Fulfillment and payment
                            </h3>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <span className="text-xs font-medium text-ink-muted block mb-1.5">
                                    Service type
                                </span>
                                <span className="inline-flex px-2.5 py-1 bg-blush text-rose rounded-lg text-xs font-medium capitalize">
                                    {order.delivery_type || 'Pickup'}
                                </span>
                            </div>

                            <div>
                                <span className="text-xs font-medium text-ink-muted block mb-1.5">
                                    Schedule
                                </span>
                                <div className="space-y-1.5 text-sm text-ink-secondary">
                                    <p className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                        {order.delivery_date
                                            ? format(new Date(order.delivery_date), 'EEEE, MMM d, yyyy')
                                            : 'Not scheduled'}
                                    </p>
                                    <p className="flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                        {order.delivery_slot || 'No slot selected'}
                                    </p>
                                </div>
                            </div>

                            <div>
                                <span className="text-xs font-medium text-ink-muted block mb-1">
                                    Payment method
                                </span>
                                <p className="text-sm font-medium text-ink capitalize">
                                    {(order.payment_method || 'card').replace(/_/g, ' ')}
                                </p>
                                {isSafeStripeReceiptUrl(order.receipt_url) && (
                                    <a
                                        href={order.receipt_url!}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs font-medium text-rose hover:underline mt-2 print:hidden"
                                    >
                                        View Stripe receipt <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
                        <div className="px-5 py-3.5 border-b border-hairline bg-canvas/50">
                            <h3 className="font-semibold text-ink flex items-center gap-2 text-sm">
                                <MapPin className="h-4 w-4 text-rose" strokeWidth={1.6} aria-hidden="true" />
                                Delivery address
                            </h3>
                        </div>
                        <div className="p-5">
                            {order.delivery_type === 'delivery' && address?.address_line1 ? (
                                <div className="space-y-2 text-sm text-ink-secondary">
                                    <p className="font-semibold text-ink">{customerName}</p>
                                    {address.phone && <p className="text-xs text-ink-muted">{address.phone}</p>}
                                    <p className="leading-relaxed">
                                        {address.address_line1}
                                        {address.address_line2 ? (
                                            <>
                                                <br />
                                                {address.address_line2}
                                            </>
                                        ) : null}
                                        <br />
                                        {address.postcode} {address.city}, {address.state}
                                    </p>
                                    <a
                                        href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${address.address_line1} ${address.city ?? ''} ${address.state ?? ''} ${address.postcode ?? ''}`)}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 text-xs text-rose font-medium hover:underline pt-1 print:hidden"
                                    >
                                        Open in Google Maps <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                    </a>
                                </div>
                            ) : (
                                <p className="text-sm text-ink-secondary leading-relaxed">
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
