import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import { Mail, User, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { formatCurrency, getInitials } from '@/lib/utils';
import { REVENUE_ORDER_STATUSES } from '@/lib/pricing';
import { CustomerOrderHistory } from './_components/CustomerOrderHistory';

export const metadata = {
    title: 'Customer Details - Admin',
};

export default async function AdminCustomerDetailPage({ params }: { params: Promise<{ id: string }> }) {
    await requireAdminPage();
    const { id } = await params;
    const supabase = await createClient();

    const [{ data: customer, error }, { data: ordersData }, { data: primaryAddress }] = await Promise.all([
        supabase.from('profiles').select('*').eq('id', id).maybeSingle(),
        supabase
            .from('orders')
            .select('id, status, total_amount, created_at')
            .eq('user_id', id)
            .order('created_at', { ascending: false }),
        supabase
            .from('addresses')
            .select('*')
            .eq('user_id', id)
            .order('is_default', { ascending: false })
            .limit(1)
            .maybeSingle(),
    ]);

    if (error || !customer) {
        notFound();
    }

    const fullName = `${customer.first_name ?? ''} ${customer.last_name ?? ''}`.trim() || 'Unknown Customer';
    const displayHandle = customer.username ? `@${customer.username}` : fullName;
    const orders = (ordersData ?? []).map((order) => ({
        id: order.id,
        status: order.status,
        total_amount: Number(order.total_amount) || 0,
        created_at: order.created_at,
    }));

    const revenueStatuses = new Set<string>(REVENUE_ORDER_STATUSES);
    const paidOrders = orders.filter((o) => revenueStatuses.has(o.status.toLowerCase()));
    const totalOrders = orders.length;
    const lifetimeValue = paidOrders.reduce((sum, order) => sum + order.total_amount, 0);
    const avgOrderValue = paidOrders.length > 0 ? lifetimeValue / paidOrders.length : 0;

    return (
        <div className="max-w-7xl mx-auto space-y-8 pb-12">
            <div className="border-b border-neutral-200 pb-6">
                <h1 className="text-3xl font-serif font-bold text-sai-charcoal">Customer Profile</h1>
                <nav aria-label="Breadcrumb" className="flex items-center gap-2 mt-1 text-sm font-medium text-neutral-500">
                    <Link href="/admin" className="hover:text-sai-charcoal transition-colors">
                        Dashboard
                    </Link>
                    <span className="text-neutral-300">/</span>
                    <Link href="/admin/customers" className="hover:text-sai-charcoal transition-colors">
                        Customers
                    </Link>
                    <span className="text-neutral-300">/</span>
                    <span className="text-sai-pink-dark">{displayHandle}</span>
                </nav>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
                <div className="h-24 bg-sai-pink-light border-b border-pink-100 w-full" />

                <div className="px-6 sm:px-8 pb-8 pt-4 relative">
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 -mt-14 md:-mt-12">
                        <div className="flex flex-col sm:flex-row sm:items-end gap-5">
                            <div className="h-24 w-24 rounded-full border-4 border-white bg-pink-50 shadow-sm flex items-center justify-center overflow-hidden shrink-0 relative">
                                {customer.avatar_url ? (
                                    <Image
                                        src={customer.avatar_url}
                                        alt={fullName}
                                        fill
                                        className="object-cover"
                                    />
                                ) : (
                                    <span className="text-3xl font-serif font-bold text-sai-pink-dark">
                                        {getInitials(customer.first_name ?? undefined, customer.last_name ?? undefined, customer.email ?? undefined)}
                                    </span>
                                )}
                            </div>
                            <div className="pb-1">
                                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-sai-charcoal tracking-tight">
                                    {fullName}
                                </h2>
                                <div className="text-sm text-neutral-600 mt-1.5 flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center gap-1.5 border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 rounded-md text-xs font-medium">
                                        <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500">
                                            Joined
                                        </span>
                                        {customer.created_at
                                            ? format(new Date(customer.created_at), 'MMM yyyy')
                                            : 'Unknown'}
                                    </span>
                                    {primaryAddress?.city && (
                                        <span className="inline-flex items-center gap-1.5 border border-neutral-200 bg-neutral-50 px-2.5 py-0.5 rounded-md text-xs font-medium">
                                            <span className="text-[10px] uppercase font-bold tracking-wider text-neutral-500">
                                                Location
                                            </span>
                                            {primaryAddress.city}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {customer.email && (
                            <a
                                href={`mailto:${customer.email}`}
                                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-sai-pink-dark text-white text-sm font-semibold rounded-xl hover:bg-pink-800 transition-colors shadow-sm min-h-[42px]"
                            >
                                <Mail className="h-4 w-4" aria-hidden="true" />
                                Email Customer
                            </a>
                        )}
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white rounded-2xl p-6 border border-neutral-200 shadow-sm">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1">
                        Lifetime Value
                    </span>
                    <span className="text-2xl font-serif font-bold text-sai-charcoal">
                        {formatCurrency(lifetimeValue)}
                    </span>
                    <span className="text-xs text-neutral-500 block mt-1">
                        Across {paidOrders.length} paid order(s)
                    </span>
                </div>
                <div className="bg-white rounded-2xl p-6 border border-neutral-200 shadow-sm">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1">
                        Total Orders
                    </span>
                    <span className="text-2xl font-serif font-bold text-sai-charcoal">{totalOrders}</span>
                    <span className="text-xs text-neutral-500 block mt-1">Including unpaid and cancelled</span>
                </div>
                <div className="bg-white rounded-2xl p-6 border border-neutral-200 shadow-sm">
                    <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 block mb-1">
                        Average Paid Order
                    </span>
                    <span className="text-2xl font-serif font-bold text-sai-charcoal">
                        {formatCurrency(avgOrderValue)}
                    </span>
                    <span className="text-xs text-neutral-500 block mt-1">Revenue divided by paid orders</span>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-4">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal tracking-tight flex items-center gap-2 border-b border-neutral-200 pb-3">
                        <User className="h-5 w-5 text-sai-pink-dark" aria-hidden="true" />
                        Contact and Shipping
                    </h2>

                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="bg-white rounded-xl p-5 border border-neutral-200">
                            <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 mb-1 block">
                                Email Address
                            </span>
                            <span className="text-sai-charcoal font-medium break-all block">
                                {customer.email || 'No email on record'}
                            </span>
                        </div>
                        <div className="bg-white rounded-xl p-5 border border-neutral-200">
                            <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 mb-1 block">
                                Phone Number
                            </span>
                            <span className="text-sai-charcoal font-medium block">
                                {customer.phone || <span className="text-neutral-400">No phone number set</span>}
                            </span>
                        </div>
                    </div>

                    <div className="bg-white rounded-xl border border-neutral-200 p-5 relative">
                        {primaryAddress?.label && (
                            <span className="absolute top-4 right-4 bg-neutral-100 text-neutral-700 px-2.5 py-0.5 rounded text-[11px] font-bold tracking-wide uppercase">
                                {primaryAddress.label}
                            </span>
                        )}
                        <span className="text-[11px] uppercase font-bold tracking-wider text-neutral-500 mb-2 block">
                            Primary Shipping Address
                        </span>
                        <div className="text-sai-charcoal leading-relaxed text-sm">
                            {primaryAddress ? (
                                <>
                                    {primaryAddress.address_line1}
                                    {primaryAddress.address_line2 ? `, ${primaryAddress.address_line2}` : ''}
                                    <br />
                                    {primaryAddress.city}, {primaryAddress.state} {primaryAddress.postcode}
                                </>
                            ) : (
                                <span className="text-neutral-400">No shipping address on file.</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-xl font-serif font-bold text-sai-charcoal tracking-tight flex items-center gap-2 border-b border-neutral-200 pb-3">
                        <AlertCircle className="h-5 w-5 text-sai-pink-dark" aria-hidden="true" />
                        Dietary Restrictions
                    </h2>

                    <div className="bg-white rounded-xl border border-neutral-200 shadow-sm p-6">
                        <p className="text-sm text-neutral-600 mb-4 leading-relaxed">
                            Saved dietary preferences applied to this customer profile.
                        </p>

                        <div className="flex flex-wrap gap-2">
                            {customer.dietary_restrictions && customer.dietary_restrictions.length > 0 ? (
                                customer.dietary_restrictions.map((restriction) => (
                                    <span
                                        key={restriction}
                                        className="inline-flex items-center px-3 py-1 bg-neutral-100 text-neutral-700 border border-neutral-200 rounded-full text-xs font-semibold capitalize"
                                    >
                                        {restriction}
                                    </span>
                                ))
                            ) : (
                                <span className="text-sm text-neutral-400">No dietary restrictions set.</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <CustomerOrderHistory orders={orders} />
        </div>
    );
}
