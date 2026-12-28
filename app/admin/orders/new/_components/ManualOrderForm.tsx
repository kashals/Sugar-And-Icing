'use client';

import { useMemo, useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, Trash2, Loader2 } from 'lucide-react';
import { createManualOrder } from '../../_actions';
import { formatCurrency } from '@/lib/utils';
import {
    PRODUCT_LIMITS,
    parseSafeCurrency,
    sanitizeCurrencyInput,
    sanitizeIntegerInput,
} from '@/lib/input-guards';
import { buttonClass } from '@/app/components/ui/Button';
import { CustomSelect } from '@/app/components/ui/CustomSelect';
import { useToast } from '@/app/components/ui/ToastProvider';

interface CustomerOption {
    id: string;
    first_name: string | null;
    last_name: string | null;
    email: string | null;
    phone: string | null;
}

interface CatalogOption {
    id: string;
    name: string;
    base_price: number;
    product_type: string;
}

interface LineItemState {
    product_id: string;
    product_name: string;
    quantity: number;
    price_at_purchase: string;
    notes: string;
}

const INPUT_CLASS =
    'w-full h-10 px-3 rounded-xl border border-border-strong bg-canvas/40 focus:bg-surface focus:border-rose focus:ring-2 focus:ring-rose/20 focus-visible:outline-none text-sm text-ink placeholder:text-ink-muted transition-colors';

const SELECT_BTN_CLASS = 'h-10 rounded-xl bg-canvas/40 hover:bg-surface';

export function ManualOrderForm({
    customers,
    products,
    defaultSlots,
}: {
    customers: CustomerOption[];
    products: CatalogOption[];
    defaultSlots: string[];
}) {
    const toast = useToast();
    const [isPending, startTransition] = useTransition();

    const [selectedUserId, setSelectedUserId] = useState('');
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [deliveryType, setDeliveryType] = useState<'pickup' | 'delivery'>('pickup');
    const [deliveryDate, setDeliveryDate] = useState('');
    const [deliverySlot, setDeliverySlot] = useState(defaultSlots[0] ?? '10:00 AM');
    const [addressLine1, setAddressLine1] = useState('');
    const [addressLine2, setAddressLine2] = useState('');
    const [postcode, setPostcode] = useState('50470');
    const [status, setStatus] = useState<
        'pending_payment' | 'paid' | 'preparing' | 'ready_to_pickup' | 'completed'
    >('paid');
    const [paymentMethod, setPaymentMethod] = useState<
        'manual' | 'bank_transfer' | 'cash' | 'duitnow'
    >('bank_transfer');
    const [items, setItems] = useState<LineItemState[]>([
        { product_id: '', product_name: '', quantity: 1, price_at_purchase: '0', notes: '' },
    ]);

    const customerOptions = useMemo(
        () => [
            { value: '', label: 'Walk-in or WhatsApp customer' },
            ...customers.map((c) => {
                const name =
                    [c.first_name, c.last_name].filter(Boolean).join(' ') ||
                    c.email ||
                    c.id.slice(0, 8);
                return {
                    value: c.id,
                    label: name,
                    sublabel: c.email ?? undefined,
                };
            }),
        ],
        [customers]
    );

    const catalogOptions = useMemo(
        () => [
            { value: '', label: 'Custom item' },
            ...products.map((p) => ({
                value: p.id,
                label: p.name,
                sublabel:
                    p.product_type === 'cake'
                        ? 'Custom quote'
                        : formatCurrency(Number(p.base_price)),
            })),
        ],
        [products]
    );

    const slotOptions = useMemo(
        () => defaultSlots.map((slot) => ({ value: slot, label: slot })),
        [defaultSlots]
    );

    const handleCustomerPick = (id: string) => {
        setSelectedUserId(id);
        const match = customers.find((c) => c.id === id);
        if (match) {
            setFirstName(match.first_name ?? '');
            setLastName(match.last_name ?? '');
            setPhone(match.phone ?? '');
            setEmail(match.email ?? '');
        }
    };

    const handleProductPick = (idx: number, productId: string) => {
        const match = products.find((p) => p.id === productId);
        setItems((prev) =>
            prev.map((row, i) =>
                i === idx
                    ? {
                          ...row,
                          product_id: productId,
                          product_name: match ? match.name : row.product_name,
                          price_at_purchase: match
                              ? String(Number(match.base_price))
                              : row.price_at_purchase,
                      }
                    : row
            )
        );
    };

    const total = items.reduce(
        (sum, item) => sum + item.quantity * parseSafeCurrency(item.price_at_purchase),
        0
    );

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        startTransition(async () => {
            const result = await createManualOrder({
                user_id: selectedUserId || null,
                customer_first_name: firstName,
                customer_last_name: lastName,
                customer_phone: phone,
                customer_email: email,
                delivery_type: deliveryType,
                delivery_date: deliveryDate,
                delivery_slot: deliverySlot,
                address_line1: addressLine1,
                address_line2: addressLine2,
                city: 'Kuala Lumpur',
                state: 'Kuala Lumpur',
                postcode,
                status,
                payment_method: paymentMethod,
                items: items.map((item) => ({
                    product_id: item.product_id || null,
                    product_name: item.product_name,
                    quantity: Number(item.quantity) || 1,
                    price_at_purchase: parseSafeCurrency(item.price_at_purchase),
                    notes: item.notes,
                })),
            });

            if (result?.error) {
                toast.error(result.error);
            }
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <section className="bg-surface rounded-2xl border border-hairline p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-ink pb-3 border-b border-hairline">
                    Customer details
                </h2>
                <div>
                    <label
                        htmlFor="manual-customer-select"
                        className="block text-xs font-medium text-ink-secondary mb-1.5"
                    >
                        Link existing customer (optional)
                    </label>
                    <CustomSelect
                        id="manual-customer-select"
                        value={selectedUserId}
                        onChange={handleCustomerPick}
                        options={customerOptions}
                        placeholder="Walk-in or WhatsApp customer"
                        ariaLabel="Link existing customer"
                        searchable
                        searchPlaceholder="Search customer..."
                        buttonClassName={SELECT_BTN_CLASS}
                    />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="mo-first" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            First name *
                        </label>
                        <input
                            id="mo-first"
                            required
                            maxLength={60}
                            value={firstName}
                            onChange={(e) => setFirstName(e.target.value.slice(0, 60))}
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-last" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Last name
                        </label>
                        <input
                            id="mo-last"
                            maxLength={60}
                            value={lastName}
                            onChange={(e) => setLastName(e.target.value.slice(0, 60))}
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-phone" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Phone *
                        </label>
                        <input
                            id="mo-phone"
                            required
                            maxLength={30}
                            value={phone}
                            onChange={(e) => setPhone(e.target.value.replace(/[^0-9+\-\s]/g, '').slice(0, 30))}
                            placeholder="+60123456789"
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Email
                        </label>
                        <input
                            id="mo-email"
                            type="email"
                            maxLength={254}
                            value={email}
                            onChange={(e) => setEmail(e.target.value.slice(0, 254))}
                            className={INPUT_CLASS}
                        />
                    </div>
                </div>
            </section>

            <section className="bg-surface rounded-2xl border border-hairline p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-ink pb-3 border-b border-hairline">
                    Order items
                </h2>
                <div className="space-y-3">
                    {items.map((item, idx) => (
                        <div
                            key={idx}
                            className="p-4 rounded-xl bg-canvas/60 border border-hairline space-y-3"
                        >
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                <div className="md:col-span-4">
                                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                                        Catalog item
                                    </label>
                                    <CustomSelect
                                        value={item.product_id}
                                        onChange={(val) => handleProductPick(idx, val)}
                                        options={catalogOptions}
                                        placeholder="Custom item"
                                        ariaLabel={`Catalog item ${idx + 1}`}
                                        searchable
                                        searchPlaceholder="Search catalog..."
                                        buttonClassName="h-10 rounded-lg bg-surface"
                                    />
                                </div>
                                <div className="md:col-span-4">
                                    <label className="block text-xs font-medium text-ink-secondary mb-1">
                                        Item name *
                                    </label>
                                    <input
                                        required
                                        maxLength={PRODUCT_LIMITS.ORDER_ITEM_NAME_MAX}
                                        value={item.product_name}
                                        onChange={(e) =>
                                            setItems((prev) =>
                                                prev.map((r, i) =>
                                                    i === idx
                                                        ? { ...r, product_name: e.target.value.slice(0, PRODUCT_LIMITS.ORDER_ITEM_NAME_MAX) }
                                                        : r
                                                )
                                            )
                                        }
                                        placeholder="e.g. 6-inch Chocolate Custom Cake"
                                        className="w-full h-10 px-3 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:border-rose focus:ring-2 focus:ring-rose/20 focus-visible:outline-none"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-3 md:col-span-4">
                                    <div>
                                        <label className="block text-xs font-medium text-ink-secondary mb-1">
                                            Qty *
                                        </label>
                                        <input
                                            required
                                            type="text"
                                            inputMode="numeric"
                                            value={String(item.quantity)}
                                            onChange={(e) => {
                                                const clean = sanitizeIntegerInput(e.target.value, PRODUCT_LIMITS.ORDER_QTY_MAX);
                                                setItems((prev) =>
                                                    prev.map((r, i) =>
                                                        i === idx
                                                            ? { ...r, quantity: Math.max(1, Number(clean) || 1) }
                                                            : r
                                                    )
                                                );
                                            }}
                                            className="w-full h-10 px-3 rounded-lg border border-border-strong bg-surface text-sm text-ink tabular-nums focus:border-rose focus:ring-2 focus:ring-rose/20 focus-visible:outline-none"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-ink-secondary mb-1">
                                            Unit (RM) *
                                        </label>
                                        <input
                                            required
                                            type="text"
                                            inputMode="decimal"
                                            value={item.price_at_purchase}
                                            onChange={(e) => {
                                                const clean = sanitizeCurrencyInput(e.target.value, PRODUCT_LIMITS.PRICE_MAX);
                                                setItems((prev) =>
                                                    prev.map((r, i) =>
                                                        i === idx
                                                            ? {
                                                                  ...r,
                                                                  price_at_purchase: clean,
                                                              }
                                                            : r
                                                    )
                                                );
                                            }}
                                            className="w-full h-10 px-3 rounded-lg border border-border-strong bg-surface text-sm text-ink tabular-nums focus:border-rose focus:ring-2 focus:ring-rose/20 focus-visible:outline-none"
                                        />
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    maxLength={PRODUCT_LIMITS.ORDER_ITEM_NOTES_MAX}
                                    value={item.notes}
                                    onChange={(e) =>
                                        setItems((prev) =>
                                            prev.map((r, i) =>
                                                i === idx
                                                    ? { ...r, notes: e.target.value.slice(0, PRODUCT_LIMITS.ORDER_ITEM_NOTES_MAX) }
                                                    : r
                                            )
                                        )
                                    }
                                    placeholder="Flavor, frosting, inscription, or dietary notes"
                                    className="flex-1 h-10 px-3 rounded-lg border border-border-strong bg-surface text-sm text-ink focus:border-rose focus:ring-2 focus:ring-rose/20 focus-visible:outline-none"
                                />
                                {items.length > 1 && (
                                    <button
                                        type="button"
                                        aria-label="Remove item"
                                        onClick={() =>
                                            setItems((prev) => prev.filter((_, i) => i !== idx))
                                        }
                                        className="h-10 w-10 text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] rounded-lg flex items-center justify-center shrink-0 transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                    <button
                        type="button"
                        onClick={() =>
                            setItems((prev) => [
                                ...prev,
                                {
                                    product_id: '',
                                    product_name: '',
                                    quantity: 1,
                                    price_at_purchase: '0',
                                    notes: '',
                                },
                            ])
                        }
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-rose hover:underline"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" /> Add another item
                    </button>
                    <p className="text-lg font-serif font-medium text-ink tabular-nums">
                        Total: {formatCurrency(total)}
                    </p>
                </div>
            </section>

            <section className="bg-surface rounded-2xl border border-hairline p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-ink pb-3 border-b border-hairline">
                    Fulfillment and status
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                        <label htmlFor="mo-type" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Fulfillment
                        </label>
                        <CustomSelect
                            id="mo-type"
                            value={deliveryType}
                            onChange={(val) => setDeliveryType(val as 'pickup' | 'delivery')}
                            options={[
                                { value: 'pickup', label: 'Store pickup' },
                                { value: 'delivery', label: 'Home delivery' },
                            ]}
                            ariaLabel="Fulfillment type"
                            searchable={false}
                            buttonClassName={SELECT_BTN_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-date" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Date *
                        </label>
                        <input
                            id="mo-date"
                            required
                            type="date"
                            value={deliveryDate}
                            onChange={(e) => setDeliveryDate(e.target.value)}
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-slot" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Time slot *
                        </label>
                        <CustomSelect
                            id="mo-slot"
                            value={deliverySlot}
                            onChange={setDeliverySlot}
                            options={slotOptions}
                            ariaLabel="Delivery or pickup time slot"
                            searchable={false}
                            buttonClassName={SELECT_BTN_CLASS}
                        />
                    </div>
                </div>

                {deliveryType === 'delivery' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <div className="sm:col-span-2">
                            <label htmlFor="mo-addr1" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Address line 1 *
                            </label>
                            <input
                                id="mo-addr1"
                                required
                                value={addressLine1}
                                onChange={(e) => setAddressLine1(e.target.value)}
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div>
                            <label htmlFor="mo-postcode" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Postcode
                            </label>
                            <input
                                id="mo-postcode"
                                value={postcode}
                                onChange={(e) => setPostcode(e.target.value)}
                                className={INPUT_CLASS}
                            />
                        </div>
                        <div className="sm:col-span-3">
                            <label htmlFor="mo-addr2" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Address line 2
                            </label>
                            <input
                                id="mo-addr2"
                                value={addressLine2}
                                onChange={(e) => setAddressLine2(e.target.value)}
                                className={INPUT_CLASS}
                            />
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                        <label htmlFor="mo-status" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Initial status
                        </label>
                        <CustomSelect
                            id="mo-status"
                            value={status}
                            onChange={(val) => setStatus(val as typeof status)}
                            options={[
                                { value: 'pending_payment', label: 'To pay' },
                                { value: 'paid', label: 'Paid' },
                                { value: 'preparing', label: 'Preparing' },
                                { value: 'ready_to_pickup', label: 'Ready to pickup' },
                                { value: 'completed', label: 'Completed' },
                            ]}
                            ariaLabel="Initial order status"
                            searchable={false}
                            buttonClassName={SELECT_BTN_CLASS}
                        />
                    </div>
                    <div>
                        <label htmlFor="mo-payment" className="block text-xs font-medium text-ink-secondary mb-1.5">
                            Payment method
                        </label>
                        <CustomSelect
                            id="mo-payment"
                            value={paymentMethod}
                            onChange={(val) => setPaymentMethod(val as typeof paymentMethod)}
                            options={[
                                { value: 'bank_transfer', label: 'Bank transfer' },
                                { value: 'duitnow', label: 'DuitNow' },
                                { value: 'cash', label: 'Cash' },
                                { value: 'manual', label: 'Manual' },
                            ]}
                            ariaLabel="Payment method"
                            searchable={false}
                            buttonClassName={SELECT_BTN_CLASS}
                        />
                    </div>
                </div>
            </section>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5">
                <Link
                    href="/admin/orders"
                    className={buttonClass({ variant: 'secondary', size: 'md' })}
                >
                    Cancel
                </Link>
                <button
                    type="submit"
                    disabled={isPending}
                    className={buttonClass({ variant: 'dark', size: 'md' })}
                >
                    {isPending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    Create order
                </button>
            </div>
        </form>
    );
}
