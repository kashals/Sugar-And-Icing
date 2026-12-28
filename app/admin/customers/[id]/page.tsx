import Image from 'next/image';
import { notFound } from 'next/navigation';
import { format } from 'date-fns';
import { Mail, User, AlertCircle, Calendar, MapPin } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { formatCurrency, getInitials, getSafeAdminReturnPath } from '@/lib/utils';
import { REVENUE_ORDER_STATUSES, TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { uuidSchema } from '@/lib/validations';
import { buttonClass } from '@/app/components/ui/Button';
import { AdminPageHeader } from '../../_components/AdminPageHeader';
import { CustomerOrderHistory } from './_components/CustomerOrderHistory';
import { CustomerAccountStatusButton } from './_components/CustomerAccountStatusButton';

export const metadata = {
    title: 'Customer Details - Admin',
};

export default async function AdminCustomerDetailPage({
    params,
    searchParams,
}: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ from?: string }>;
}) {
    await requireAdminPage();
    const [{ id }, { from }] = await Promise.all([params, searchParams]);
    const safeFrom = getSafeAdminReturnPath(from);
    if (!uuidSchema.safeParse(id).success) {
        notFound();
    }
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
    const terminalStatuses = new Set<string>(TERMINAL_ORDER_STATUSES);
    const paidOrders = orders.filter((o) => revenueStatuses.has(o.status.toLowerCase()));
    const activeOrderCount = orders.filter((o) => !terminalStatuses.has(o.status.toLowerCase())).length;
    const totalOrders = orders.length;
    const lifetimeValue = paidOrders.reduce((sum, order) => sum + order.total_amount, 0);
    const avgOrderValue = paidOrders.length > 0 ? lifetimeValue / paidOrders.length : 0;
    const isDeactivated = Boolean(customer.deactivated_at);

    return (
        <div className="max-w-7xl mx-auto space-y-6 pb-8">
            <AdminPageHeader
                title="Customer profile"
                subtitle={displayHandle}
                breadcrumbs={[
                    { label: 'Overview', href: '/admin' },
                    safeFrom?.startsWith('/admin/messages')
                        ? { label: 'Messages', href: safeFrom }
                        : { label: 'Customers', href: '/admin/customers' },
                    { label: displayHandle },
                ]}
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        {customer.role !== 'admin' && (
                            <CustomerAccountStatusButton
                                customerId={customer.id}
                                customerName={fullName}
                                initialDeactivated={isDeactivated}
                                activeOrderCount={activeOrderCount}
                            />
                        )}
                        {customer.email && (
                            <a
                                href={`mailto:${customer.email}`}
                                className={buttonClass({ variant: 'dark', size: 'md' })}
                            >
                                <Mail className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                                Email customer
                            </a>
                        )}
                    </div>
                }
            />

            <div className="bg-surface rounded-2xl border border-hairline overflow-hidden">
                <div className="h-20 bg-blush border-b border-blush-border w-full" />
                <div className="px-5 sm:px-6 pb-6 pt-3">
                    <div className="flex flex-col sm:flex-row sm:items-end gap-4 -mt-12">
                        <div className="h-20 w-20 rounded-full border-4 border-surface bg-blush flex items-center justify-center overflow-hidden shrink-0 relative">
                            {customer.avatar_url ? (
                                <Image
                                    src={customer.avatar_url}
                                    alt={fullName}
                                    fill
                                    sizes="80px"
                                    className="object-cover"
                                />
                            ) : (
                                <span className="text-2xl font-serif font-medium text-rose">
                                    {getInitials(
                                        customer.first_name ?? undefined,
                                        customer.last_name ?? undefined,
                                        customer.email ?? undefined
                                    )}
                                </span>
                            )}
                        </div>
                        <div className="min-w-0 pb-0.5">
                            <h2 className="text-2xl font-serif font-medium text-ink truncate">
                                {fullName}
                            </h2>
                            <div className="text-xs text-ink-secondary mt-1.5 flex flex-wrap items-center gap-2">
                                {isDeactivated && (
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#FDF1F0] border border-[#F0CBC6] text-[#9A2C20] font-medium">
                                        Deactivated
                                    </span>
                                )}
                                <span className="inline-flex items-center gap-1.5 border border-hairline bg-canvas px-2.5 py-0.5 rounded-full">
                                    <Calendar className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                                    Joined{' '}
                                    {customer.created_at
                                        ? format(new Date(customer.created_at), 'MMM yyyy')
                                        : 'Unknown'}
                                </span>
                                {primaryAddress?.city && (
                                    <span className="inline-flex items-center gap-1.5 border border-hairline bg-canvas px-2.5 py-0.5 rounded-full">
                                        <MapPin className="w-3 h-3 text-ink-muted" aria-hidden="true" />
                                        {primaryAddress.city}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
                <div className="bg-surface rounded-2xl p-4 sm:p-5 border border-hairline">
                    <span className="text-xs font-medium text-ink-muted block mb-1">
                        Lifetime value
                    </span>
                    <span className="text-xl sm:text-2xl font-serif font-medium text-ink tabular-nums block">
                        {formatCurrency(lifetimeValue)}
                    </span>
                    <span className="text-[11px] sm:text-xs text-ink-muted block mt-1 tabular-nums">
                        {paidOrders.length} paid {paidOrders.length === 1 ? 'order' : 'orders'}
                    </span>
                </div>
                <div className="bg-surface rounded-2xl p-4 sm:p-5 border border-hairline">
                    <span className="text-xs font-medium text-ink-muted block mb-1">
                        Total orders
                    </span>
                    <span className="text-xl sm:text-2xl font-serif font-medium text-ink tabular-nums block">
                        {totalOrders}
                    </span>
                    <span className="text-[11px] sm:text-xs text-ink-muted block mt-1">
                        All statuses included
                    </span>
                </div>
                <div className="col-span-2 sm:col-span-1 bg-surface rounded-2xl p-4 sm:p-5 border border-hairline">
                    <span className="text-xs font-medium text-ink-muted block mb-1">
                        Average paid order
                    </span>
                    <span className="text-xl sm:text-2xl font-serif font-medium text-ink tabular-nums block">
                        {formatCurrency(avgOrderValue)}
                    </span>
                    <span className="text-[11px] sm:text-xs text-ink-muted block mt-1">
                        Revenue per paid order
                    </span>
                </div>
            </div>

            <div className="grid lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                    <h2 className="text-lg font-serif font-medium text-ink flex items-center gap-2 border-b border-hairline pb-3">
                        <User className="h-4 w-4 text-rose" strokeWidth={1.6} aria-hidden="true" />
                        Contact and shipping
                    </h2>

                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="bg-surface rounded-xl p-4 sm:p-5 border border-hairline">
                            <span className="text-xs font-medium text-ink-muted mb-1 block">
                                Email address
                            </span>
                            <span className="text-sm text-ink font-medium break-all block">
                                {customer.email || 'No email on record'}
                            </span>
                        </div>
                        <div className="bg-surface rounded-xl p-4 sm:p-5 border border-hairline">
                            <span className="text-xs font-medium text-ink-muted mb-1 block">
                                Phone number
                            </span>
                            <span className="text-sm text-ink font-medium block">
                                {customer.phone || (
                                    <span className="text-ink-muted font-normal">No phone number set</span>
                                )}
                            </span>
                        </div>
                    </div>

                    <div className="bg-surface rounded-xl border border-hairline p-4 sm:p-5 relative">
                        {primaryAddress?.label && (
                            <span className="absolute top-4 right-4 bg-canvas border border-hairline text-ink-secondary px-2.5 py-0.5 rounded-full text-xs font-medium">
                                {primaryAddress.label}
                            </span>
                        )}
                        <span className="text-xs font-medium text-ink-muted mb-1.5 block">
                            Primary shipping address
                        </span>
                        <div className="text-ink-secondary leading-relaxed text-sm">
                            {primaryAddress ? (
                                <>
                                    {primaryAddress.address_line1}
                                    {primaryAddress.address_line2 ? `, ${primaryAddress.address_line2}` : ''}
                                    <br />
                                    {primaryAddress.city}, {primaryAddress.state} {primaryAddress.postcode}
                                </>
                            ) : (
                                <span className="text-ink-muted">No shipping address on file.</span>
                            )}
                        </div>
                    </div>
                </div>

                <div className="space-y-4">
                    <h2 className="text-lg font-serif font-medium text-ink flex items-center gap-2 border-b border-hairline pb-3">
                        <AlertCircle className="h-4 w-4 text-rose" strokeWidth={1.6} aria-hidden="true" />
                        Dietary preferences
                    </h2>

                    <div className="bg-surface rounded-xl border border-hairline p-5">
                        <p className="text-xs text-ink-muted mb-3.5 leading-relaxed">
                            Saved dietary preferences linked to this customer profile.
                        </p>

                        <div className="flex flex-wrap gap-2">
                            {customer.dietary_restrictions && customer.dietary_restrictions.length > 0 ? (
                                customer.dietary_restrictions.map((restriction) => (
                                    <span
                                        key={restriction}
                                        className="inline-flex items-center px-2.5 py-1 bg-canvas text-ink border border-hairline rounded-full text-xs font-medium capitalize"
                                    >
                                        {restriction}
                                    </span>
                                ))
                            ) : (
                                <span className="text-sm text-ink-muted">No dietary restrictions set.</span>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            <CustomerOrderHistory orders={orders} />
        </div>
    );
}
