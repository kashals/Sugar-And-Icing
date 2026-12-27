'use client';

import { useState, useMemo } from 'react';
import NumberBadge from '@/components/ui/number-badge';
import AddressManager from '../../components/AddressManager';
import type { Address } from '@/lib/services/authService';
import { MapPin, Calendar } from 'lucide-react';

interface DeliveryOptionsProps {
    deliveryType: 'pickup' | 'delivery';
    setDeliveryType: (type: 'pickup' | 'delivery') => void;
    addresses: Address[];
    allowedPostcodes: string[];
    customSlots?: string[];
    selectedAddress: string;
    setSelectedAddress: (id: string) => void;
    userId: string;
    onRefresh: () => void;
    deliveryDate: string;
    setDeliveryDate: (date: string) => void;
    deliverySlot: string;
    setDeliverySlot: (slot: string) => void;
}

function generateDefaultTimeSlots(): string[] {
    const slots: string[] = [];
    for (let i = 10; i < 18; i++) {
        const hour12 = i > 12 ? i - 12 : i;
        const ampm = i >= 12 ? 'PM' : 'AM';
        slots.push(`${hour12}:00 ${ampm}`);
        slots.push(`${hour12}:30 ${ampm}`);
    }
    slots.push('6:00 PM');
    return slots;
}

export default function DeliveryOptions({
    deliveryType,
    setDeliveryType,
    addresses,
    allowedPostcodes,
    customSlots,
    selectedAddress,
    setSelectedAddress,
    userId,
    onRefresh,
    deliveryDate,
    setDeliveryDate,
    deliverySlot,
    setDeliverySlot,
}: DeliveryOptionsProps) {
    const [showAddressManager, setShowAddressManager] = useState(false);

    const minDate = useMemo(() => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        return tomorrow.toISOString().split('T')[0];
    }, []);

    const timeSlots = useMemo(
        () => (customSlots && customSlots.length > 0 ? customSlots : generateDefaultTimeSlots()),
        [customSlots]
    );

    return (
        <section className="bg-white p-6 rounded-2xl shadow-sm border border-neutral-100 mb-6">
            <h2 className="text-lg font-bold text-sai-charcoal mb-4 flex items-center gap-2">
                <NumberBadge number={2} size="sm" /> Pickup or Delivery
            </h2>

            <div className="flex gap-3 mb-6">
                <button
                    type="button"
                    className={`flex-1 min-h-[44px] py-3 px-4 rounded-xl font-semibold border transition-colors ${
                        deliveryType === 'pickup'
                            ? 'bg-sai-charcoal text-white border-sai-charcoal'
                            : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50'
                    }`}
                    onClick={() => setDeliveryType('pickup')}
                >
                    Store Pickup
                </button>
                <button
                    type="button"
                    className={`flex-1 min-h-[44px] py-3 px-4 rounded-xl font-semibold border transition-colors ${
                        deliveryType === 'delivery'
                            ? 'bg-sai-charcoal text-white border-sai-charcoal'
                            : 'bg-white border-neutral-200 text-neutral-700 hover:border-neutral-400 hover:bg-neutral-50'
                    }`}
                    onClick={() => setDeliveryType('delivery')}
                >
                    Home Delivery
                </button>
            </div>

            {deliveryType === 'delivery' && (
                <div className="space-y-4">
                    <div className="flex justify-between items-center">
                        <span className="text-sm font-bold text-neutral-700">
                            Delivery Address (Postcodes: {allowedPostcodes.join(', ')})
                        </span>
                        {addresses.length > 0 && (
                            <button
                                type="button"
                                className="text-xs font-semibold text-sai-pink-dark hover:underline"
                                onClick={() => setShowAddressManager(!showAddressManager)}
                            >
                                {showAddressManager ? 'Cancel' : 'Manage Addresses'}
                            </button>
                        )}
                    </div>

                    {showAddressManager ? (
                        <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200">
                            <AddressManager
                                addresses={addresses}
                                onUpdate={() => {
                                    setShowAddressManager(false);
                                    onRefresh();
                                }}
                                userId={userId}
                                initialIsAdding={addresses.length === 0}
                            />
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {addresses.length === 0 ? (
                                <div className="col-span-full py-8 text-center bg-neutral-50 rounded-xl border-2 border-dashed border-neutral-200">
                                    <p className="text-neutral-600 text-sm mb-3">No delivery addresses saved.</p>
                                    <button
                                        type="button"
                                        className="min-h-[44px] px-4 py-2 bg-sai-charcoal text-white rounded-lg text-sm font-medium hover:bg-black transition-colors"
                                        onClick={() => setShowAddressManager(true)}
                                    >
                                        Add New Address
                                    </button>
                                </div>
                            ) : (
                                <>
                                    {addresses.map((addr) => {
                                        const isSelected = selectedAddress === addr.id;
                                        const isAllowed = allowedPostcodes.includes(addr.postcode);

                                        return (
                                            <button
                                                type="button"
                                                key={addr.id}
                                                disabled={!isAllowed}
                                                onClick={() => setSelectedAddress(addr.id)}
                                                className={`relative p-4 rounded-xl border-2 transition-colors text-left ${
                                                    !isAllowed
                                                        ? 'border-neutral-100 bg-neutral-50 opacity-60 cursor-not-allowed'
                                                        : isSelected
                                                          ? 'border-sai-pink-dark bg-sai-pink-light/30'
                                                          : 'border-neutral-200 bg-white hover:border-neutral-400'
                                                }`}
                                            >
                                                <div className="flex justify-between items-start mb-2">
                                                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${isSelected ? 'bg-sai-pink-dark text-white' : 'bg-neutral-100 text-neutral-600'}`}>
                                                        {addr.label || 'Home'}
                                                    </span>
                                                </div>
                                                <p className="text-sai-charcoal text-sm font-medium leading-snug mb-1">
                                                    {addr.address_line1}
                                                </p>
                                                <p className="text-neutral-600 text-xs">
                                                    {addr.postcode} {addr.city}, {addr.state}
                                                </p>
                                                {!isAllowed && (
                                                    <p className="text-[11px] font-medium text-red-600 mt-2">
                                                        Outside delivery zone
                                                    </p>
                                                )}
                                            </button>
                                        );
                                    })}
                                    {addresses.length < 5 && (
                                        <button
                                            type="button"
                                            onClick={() => setShowAddressManager(true)}
                                            className="flex flex-col items-center justify-center p-4 rounded-xl border-2 border-dashed border-neutral-200 hover:border-sai-pink-dark hover:bg-sai-pink-light/20 transition-colors min-h-[100px]"
                                        >
                                            <span className="text-xl leading-none mb-1 text-neutral-500">+</span>
                                            <span className="text-xs font-semibold text-neutral-600">Add Address</span>
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                    )}
                </div>
            )}

            {deliveryType === 'pickup' && (
                <div className="bg-neutral-50 border border-neutral-200 rounded-xl p-5 mb-6">
                    <div className="flex gap-4">
                        <div className="w-11 h-11 bg-white rounded-full border border-neutral-200 flex items-center justify-center text-sai-pink-dark flex-shrink-0">
                            <MapPin className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h3 className="font-bold text-sai-charcoal mb-1">Pickup Location</h3>
                            <p className="text-sm text-neutral-600 leading-relaxed mb-1">
                                Lot 633, Jalan Tebing, Brickfields,<br />
                                50470 Kuala Lumpur
                            </p>
                            <span className="inline-block px-2 py-0.5 bg-white border border-neutral-200 rounded text-xs font-medium text-neutral-700">
                                Unit 09-08
                            </span>
                        </div>
                    </div>
                </div>
            )}

            <div className="border-t border-neutral-100 pt-6 mt-6">
                <h3 className="text-sm font-bold text-neutral-700 mb-4 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-sai-pink-dark" aria-hidden="true" />
                    Schedule {deliveryType === 'pickup' ? 'Pickup' : 'Delivery'}
                </h3>

                <div className="space-y-6">
                    <div>
                        <label htmlFor="schedule-date" className="block text-xs font-semibold text-neutral-600 mb-2">
                            Select Date
                        </label>
                        <input
                            id="schedule-date"
                            type="date"
                            required
                            value={deliveryDate}
                            onChange={(e) => setDeliveryDate(e.target.value)}
                            min={minDate}
                            className="w-full min-h-[44px] px-4 py-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm font-medium focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark focus:bg-white outline-none transition-all"
                        />
                        <p className="text-xs text-neutral-500 mt-2">
                            Schedule at least 24 hours in advance.
                        </p>
                    </div>

                    <div className={!deliveryDate ? 'opacity-50 pointer-events-none' : ''}>
                        <span className="block text-xs font-semibold text-neutral-600 mb-3">
                            Select Time Slot
                        </span>
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                            {timeSlots.map((time) => (
                                <button
                                    key={time}
                                    type="button"
                                    onClick={() => setDeliverySlot(time)}
                                    className={`min-h-[44px] py-2 px-2 rounded-lg text-sm font-medium border transition-colors text-center ${
                                        deliverySlot === time
                                            ? 'bg-sai-charcoal text-white border-sai-charcoal'
                                            : 'bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400 hover:bg-neutral-50'
                                    }`}
                                >
                                    {time}
                                </button>
                            ))}
                        </div>
                        {deliverySlot && deliveryDate && (
                            <p className="text-xs text-sai-pink-dark font-medium mt-3 text-center bg-sai-pink-light/50 py-2 rounded-lg border border-sai-pink/30">
                                Selected: <span className="font-bold">{deliveryDate}</span> at <span className="font-bold">{deliverySlot}</span>
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
