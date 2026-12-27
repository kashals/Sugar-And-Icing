'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { Plus, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { createManualOrder } from '../../_actions';
import { formatCurrency } from '@/lib/utils';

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
    price_at_purchase: number;
    notes: string;
}

export function ManualOrderForm({
    customers,
    products,
    defaultSlots,
}: {
    customers: CustomerOption[];
    products: CatalogOption[];
    defaultSlots: string[];
}) {
    const [isPending, startTransition] = useTransition();
    const [error, setError] = useState<string | null>(null);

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
    const [status, setStatus] = useState<'pending_payment' | 'paid' | 'preparing' | 'ready_to_pickup' | 'completed'>('paid');
    const [paymentMethod, setPaymentMethod] = useState<'manual' | 'bank_transfer' | 'cash' | 'duitnow' | 'stripe'>('bank_transfer');
    const [items, setItems] = useState<LineItemState[]>([
        { product_id: '', product_name: '', quantity: 1, price_at_purchase: 0, notes: '' },
    ]);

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
                          price_at_purchase: match ? Number(match.base_price) : row.price_at_purchase,
                      }
                    : row
            )
        );
    };

    const total = items.reduce((sum, item) => sum + item.quantity * item.price_at_purchase, 0);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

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
                    price_at_purchase: Number(item.price_at_purchase) || 0,
                    notes: item.notes,
                })),
            });

            if (result?.error) {
                setError(result.error);
            }
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            {error && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5" role="alert">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <p className="text-sm text-red-800">{error}</p>
                </div>
            )}

            <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-sai-charcoal">Customer Details</h2>
                <div>
                    <label htmlFor="manual-customer-select" className="block text-xs font-semibold text-neutral-600 mb-1">
                        Link Existing Customer (optional)
                    </label>
                    <select
                        id="manual-customer-select"
                        value={selectedUserId}
                        onChange={(e) => handleCustomerPick(e.target.value)}
                        className="w-full h-11 px-3 rounded-xl border border-neutral-200 bg-neutral-50 text-sm"
                    >
                        <option value="">Walk-in / WhatsApp customer</option>
                        {customers.map((c) => (
                            <option key={c.id} value={c.id}>
                                {[c.first_name, c.last_name].filter(Boolean).join(' ') || c.email || c.id.slice(0, 8)}
                                {c.email ? ` (${c.email})` : ''}
                            </option>
                        ))}
                    </select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="mo-first" className="block text-xs font-semibold text-neutral-600 mb-1">First Name *</label>
                        <input id="mo-first" required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                    </div>
                    <div>
                        <label htmlFor="mo-last" className="block text-xs font-semibold text-neutral-600 mb-1">Last Name</label>
                        <input id="mo-last" value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                    </div>
                    <div>
                        <label htmlFor="mo-phone" className="block text-xs font-semibold text-neutral-600 mb-1">Phone *</label>
                        <input id="mo-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+60123456789" className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                    </div>
                    <div>
                        <label htmlFor="mo-email" className="block text-xs font-semibold text-neutral-600 mb-1">Email</label>
                        <input id="mo-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-sai-charcoal">Order Items</h2>
                <div className="space-y-4">
                    {items.map((item, idx) => (
                        <div key={idx} className="p-4 rounded-xl bg-neutral-50 border border-neutral-200 space-y-3">
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                <div className="md:col-span-4">
                                    <label className="block text-xs font-semibold text-neutral-600 mb-1">Catalog Item</label>
                                    <select
                                        value={item.product_id}
                                        onChange={(e) => handleProductPick(idx, e.target.value)}
                                        className="w-full h-10 px-3 rounded-lg border border-neutral-200 bg-white text-sm"
                                    >
                                        <option value="">Custom item</option>
                                        {products.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.product_type === 'cake' ? 'Custom Quote' : formatCurrency(Number(p.base_price))})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="md:col-span-4">
                                    <label className="block text-xs font-semibold text-neutral-600 mb-1">Item Name *</label>
                                    <input
                                        required
                                        value={item.product_name}
                                        onChange={(e) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, product_name: e.target.value } : r)))}
                                        placeholder="e.g. 6-inch Chocolate Custom Cake"
                                        className="w-full h-10 px-3 rounded-lg border border-neutral-200 bg-white text-sm"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-neutral-600 mb-1">Qty *</label>
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        max="100"
                                        value={item.quantity}
                                        onChange={(e) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, quantity: Number(e.target.value) || 1 } : r)))}
                                        className="w-full h-10 px-3 rounded-lg border border-neutral-200 bg-white text-sm"
                                    />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="block text-xs font-semibold text-neutral-600 mb-1">Unit (RM) *</label>
                                    <input
                                        required
                                        type="number"
                                        min="0"
                                        step="0.01"
                                        value={item.price_at_purchase}
                                        onChange={(e) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, price_at_purchase: Number(e.target.value) || 0 } : r)))}
                                        className="w-full h-10 px-3 rounded-lg border border-neutral-200 bg-white text-sm"
                                    />
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <input
                                    value={item.notes}
                                    onChange={(e) => setItems((prev) => prev.map((r, i) => (i === idx ? { ...r, notes: e.target.value } : r)))}
                                    placeholder="Flavor, frosting, inscription, dietary notes..."
                                    className="flex-1 h-10 px-3 rounded-lg border border-neutral-200 bg-white text-sm"
                                />
                                {items.length > 1 && (
                                    <button
                                        type="button"
                                        aria-label="Remove item"
                                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                                        className="p-2 text-neutral-500 hover:text-red-600 hover:bg-red-50 rounded-lg"
                                    >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
                <div className="flex items-center justify-between pt-2">
                    <button
                        type="button"
                        onClick={() => setItems((prev) => [...prev, { product_id: '', product_name: '', quantity: 1, price_at_purchase: 0, notes: '' }])}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-sai-pink-dark hover:underline"
                    >
                        <Plus className="w-4 h-4" aria-hidden="true" /> Add another item
                    </button>
                    <p className="text-lg font-serif font-bold text-sai-charcoal">
                        Total: {formatCurrency(total)}
                    </p>
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200 p-6 space-y-4">
                <h2 className="text-lg font-bold text-sai-charcoal">Fulfillment &amp; Status</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                        <label htmlFor="mo-type" className="block text-xs font-semibold text-neutral-600 mb-1">Fulfillment</label>
                        <select id="mo-type" value={deliveryType} onChange={(e) => setDeliveryType(e.target.value as 'pickup' | 'delivery')} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm">
                            <option value="pickup">Store Pickup</option>
                            <option value="delivery">Home Delivery</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="mo-date" className="block text-xs font-semibold text-neutral-600 mb-1">Date *</label>
                        <input id="mo-date" required type="date" value={deliveryDate} onChange={(e) => setDeliveryDate(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                    </div>
                    <div>
                        <label htmlFor="mo-slot" className="block text-xs font-semibold text-neutral-600 mb-1">Time Slot *</label>
                        <select id="mo-slot" value={deliverySlot} onChange={(e) => setDeliverySlot(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm">
                            {defaultSlots.map((slot) => (
                                <option key={slot} value={slot}>{slot}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {deliveryType === 'delivery' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                        <div className="sm:col-span-2">
                            <label htmlFor="mo-addr1" className="block text-xs font-semibold text-neutral-600 mb-1">Address Line 1 *</label>
                            <input id="mo-addr1" required value={addressLine1} onChange={(e) => setAddressLine1(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                        </div>
                        <div>
                            <label htmlFor="mo-postcode" className="block text-xs font-semibold text-neutral-600 mb-1">Postcode</label>
                            <input id="mo-postcode" value={postcode} onChange={(e) => setPostcode(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                        </div>
                        <div className="sm:col-span-3">
                            <label htmlFor="mo-addr2" className="block text-xs font-semibold text-neutral-600 mb-1">Address Line 2</label>
                            <input id="mo-addr2" value={addressLine2} onChange={(e) => setAddressLine2(e.target.value)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm" />
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div>
                        <label htmlFor="mo-status" className="block text-xs font-semibold text-neutral-600 mb-1">Initial Status</label>
                        <select id="mo-status" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm">
                            <option value="pending_payment">To Pay</option>
                            <option value="paid">Paid</option>
                            <option value="preparing">Preparing</option>
                            <option value="ready_to_pickup">Ready to Pickup</option>
                            <option value="completed">Completed</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="mo-payment" className="block text-xs font-semibold text-neutral-600 mb-1">Payment Method</label>
                        <select id="mo-payment" value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value as typeof paymentMethod)} className="w-full h-11 px-3 rounded-xl border border-neutral-200 text-sm">
                            <option value="bank_transfer">Bank Transfer</option>
                            <option value="duitnow">DuitNow</option>
                            <option value="cash">Cash</option>
                            <option value="manual">Manual</option>
                            <option value="stripe">Stripe</option>
                        </select>
                    </div>
                </div>
            </div>

            <div className="flex justify-end gap-3">
                <Link
                    href="/admin/orders"
                    className="inline-flex items-center min-h-[44px] px-5 py-2.5 border border-neutral-200 rounded-xl text-sm font-semibold text-neutral-700 hover:bg-neutral-50"
                >
                    Cancel
                </Link>
                <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center gap-2 min-h-[44px] px-6 py-2.5 bg-sai-charcoal text-white rounded-xl text-sm font-semibold hover:bg-black disabled:opacity-50"
                >
                    {isPending && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    Create Order
                </button>
            </div>
        </form>
    );
}
