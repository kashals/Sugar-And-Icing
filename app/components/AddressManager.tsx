'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Trash2, MapPin, Plus, Star, Pencil, Home, Building2 } from 'lucide-react';
import ToggleSwitch from '@/components/ui/toggle-switch';
import { buttonClass } from '@/app/components/ui/Button';
import AlertModal from './AlertModal';
import type { Address } from '@/lib/services/authService';

interface AddressManagerProps {
    addresses: Address[];
    onUpdate: () => void;
    userId: string;
    initialIsAdding?: boolean;
}

const ALLOWED_POSTCODES = ['50470'];
const FIXED_CITY = 'Kuala Lumpur';
const FIXED_STATE = 'Kuala Lumpur';
const ADDRESS_LABELS = [
    { value: 'Home', label: 'Home', icon: Home },
    { value: 'Office', label: 'Office', icon: Building2 },
    { value: 'Other', label: 'Other', icon: MapPin },
] as const;

export default function AddressManager({ addresses, onUpdate, userId, initialIsAdding = false }: AddressManagerProps) {
    const supabase = createClient();
    const [isAdding, setIsAdding] = useState(initialIsAdding);
    const formRef = useRef<HTMLDivElement>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        label: 'Home',
        address_line1: '',
        address_line2: '',
        city: FIXED_CITY,
        state: FIXED_STATE,
        postcode: '',
        is_default: false
    });

    const [alertConfig, setAlertConfig] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        type: 'info' | 'error' | 'success' | 'confirm' | 'delete';
        onConfirm?: () => void;
        confirmText?: string;
    }>({
        isOpen: false,
        title: '',
        message: '',
        type: 'info'
    });

    const showAlert = (title: string, message: string, type: 'info' | 'error' | 'success' = 'info') => {
        setAlertConfig({
            isOpen: true,
            title,
            message,
            type
        });
    };

    const showConfirm = (title: string, message: string, onConfirm: () => void, type: 'confirm' | 'delete' = 'confirm') => {
        setAlertConfig({
            isOpen: true,
            title,
            message,
            type,
            onConfirm,
            confirmText: type === 'delete' ? 'Delete' : 'Confirm'
        });
    };

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        if (!ALLOWED_POSTCODES.includes(formData.postcode)) {
            showAlert('Delivery Zone Restriction', `Sorry, we currently only deliver to KL Sentral area (Postcode: ${ALLOWED_POSTCODES.join(', ')}). For other areas, please choose Pickup.`, 'error');
            setLoading(false);
            return;
        }

        // Limit check
        if (!editingId && addresses.length >= 5) {
            showAlert('Limit Reached', 'You have reached the maximum of 5 saved addresses. Please delete one to add a new one.', 'error');
            setLoading(false);
            return;
        }

        try {
            if (formData.is_default) {
                await supabase
                    .from('addresses')
                    .update({ is_default: false })
                    .eq('user_id', userId);
            } else if (addresses.length === 0) {
                formData.is_default = true;
            }

            let error;

            if (editingId) {
                const { error: updateError } = await supabase
                    .from('addresses')
                    .update({
                        ...formData
                    })
                    .eq('id', editingId)
                    .eq('user_id', userId);
                error = updateError;
            } else {
                const { error: insertError } = await supabase
                    .from('addresses')
                    .insert([{
                        user_id: userId,
                        ...formData
                    }]);
                error = insertError;
            }

            if (error) throw error;

            setFormData({
                label: 'Home',
                address_line1: '',
                address_line2: '',
                city: FIXED_CITY,
                state: FIXED_STATE,
                postcode: '',
                is_default: false
            });
            setEditingId(null);
            setIsAdding(false);
            onUpdate();
        } catch (error) {
            console.error('Error saving address:', error);
            showAlert('Error', 'Failed to save address. Please try again.', 'error');
        } finally {
            setLoading(false);
        }
    }

    async function handleDelete(id: string) {
        showConfirm(
            'Delete Address?',
            'Are you sure you want to delete this address? This action cannot be undone.',
            async () => {
                try {
                    const { error } = await supabase
                        .from('addresses')
                        .delete()
                        .eq('id', id);

                    if (error) throw error;
                    onUpdate();
                    showAlert('Success', 'Address deleted successfully.', 'success');
                } catch (error) {
                    console.error('Error deleting address:', error);
                    showAlert('Error', 'Failed to delete address.', 'error');
                }
            },
            'delete'
        );
    }

    function handleEdit(addr: Address) {
        setFormData({
            label: addr.label,
            address_line1: addr.address_line1,
            address_line2: addr.address_line2 || '',
            city: addr.city,
            state: addr.state,
            postcode: addr.postcode,
            is_default: Boolean(addr.is_default)
        });
        setEditingId(addr.id);
        setIsAdding(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }

    async function handleSetDefault(id: string) {
        try {
            await supabase
                .from('addresses')
                .update({ is_default: false })
                .eq('user_id', userId);

            const { error } = await supabase
                .from('addresses')
                .update({ is_default: true })
                .eq('id', id);

            if (error) throw error;
            onUpdate();
        } catch (error) {
            console.error('Error setting default address:', error);
            showAlert('Error', 'Failed to update default address.', 'error');
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-xl font-semibold text-ink">Address book</h3>
                <div className="flex items-center gap-3">
                    {addresses.length >= 5 && !editingId && !isAdding && (
                        <span className="text-xs text-[#9A2C20] font-medium bg-[#FDF1F0] border border-[#F0CBC6] px-2 py-1 rounded-md">
                            Limit reached (5/5)
                        </span>
                    )}
                    <button
                        type="button"
                        disabled={addresses.length >= 5 && !editingId && !isAdding}
                        onClick={() => {
                            if (addresses.length >= 5 && !editingId && !isAdding) return;
                            setEditingId(null);
                            setFormData({
                                label: 'Home',
                                address_line1: '',
                                address_line2: '',
                                city: FIXED_CITY,
                                state: FIXED_STATE,
                                postcode: '',
                                is_default: false
                            });
                            setIsAdding(!isAdding);
                        }}
                        className={buttonClass({ variant: 'soft', size: 'sm' })}
                    >
                        <Plus className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                        Add new
                    </button>
                </div>
            </div>

            <div className="grid gap-3">
                {addresses.map((addr) => (
                    <div
                        key={addr.id}
                        className={`p-3.5 rounded-xl border transition-colors ${addr.is_default
                            ? 'border-blush-border bg-blush/50'
                            : 'border-hairline bg-surface hover:border-border-strong'
                            }`}
                    >
                        <div className="flex justify-between items-start gap-3">
                            <div className="flex gap-3 items-start flex-1 min-w-0">
                                <div className={`p-2 rounded-[10px] shrink-0 ${addr.is_default ? 'bg-blush text-rose border border-blush-border' : 'bg-subtle text-ink-muted'}`}>
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-semibold text-ink text-sm truncate">{addr.label}</span>
                                        {addr.is_default && (
                                            <span className="text-[11px] font-medium text-rose bg-surface border border-blush-border px-1.5 py-0.5 rounded-md whitespace-nowrap">
                                                Default
                                            </span>
                                        )}
                                    </div>
                                    <p className="text-sm text-ink-secondary mt-0.5 line-clamp-2 leading-snug break-words">
                                        {addr.address_line1}
                                        {addr.address_line2 && <>, {addr.address_line2}</>}
                                    </p>
                                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums">
                                        {addr.postcode} {addr.city}, {addr.state}
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-1">
                                {!addr.is_default && (
                                    <button
                                        type="button"
                                        onClick={() => handleSetDefault(addr.id)}
                                        className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-[#B56B09] hover:bg-[#FEF6E7] transition-colors"
                                        title="Set as Default"
                                        aria-label="Set as Default"
                                    >
                                        <Star className="w-4 h-4" />
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={() => handleEdit(addr)}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                                    title="Edit"
                                    aria-label="Edit address"
                                >
                                    <Pencil className="w-4 h-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => handleDelete(addr.id)}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] transition-colors"
                                    title="Delete"
                                    aria-label="Delete address"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                ))}

                {addresses.length === 0 && !isAdding && (
                    <div className="text-center py-8 text-sm text-ink-muted bg-canvas rounded-xl border border-hairline">
                        No addresses saved yet.
                    </div>
                )}
            </div>

            {isAdding && (
                <div
                    ref={formRef}
                    className="bg-canvas rounded-2xl p-5 border border-hairline"
                >
                    <h4 className="font-serif text-lg font-semibold text-ink mb-4">{editingId ? 'Edit address' : 'Add new address'}</h4>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                                <span className="block text-xs font-medium text-ink-secondary mb-1.5">Label</span>
                                <div
                                    role="radiogroup"
                                    aria-label="Address label"
                                    className="grid grid-cols-3 gap-1 p-1 h-10 rounded-[10px] bg-subtle border border-hairline"
                                >
                                    {ADDRESS_LABELS.map((option) => {
                                        const OptionIcon = option.icon;
                                        const active = formData.label === option.value;
                                        return (
                                            <button
                                                key={option.value}
                                                type="button"
                                                role="radio"
                                                aria-checked={active}
                                                onClick={() => setFormData({ ...formData, label: option.value })}
                                                className={`h-full rounded-[7px] text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-[background-color,color,box-shadow] duration-150 ${
                                                    active
                                                        ? 'bg-surface text-ink shadow-[0_1px_2px_rgba(35,26,27,0.06)]'
                                                        : 'text-ink-secondary hover:text-ink'
                                                }`}
                                            >
                                                <OptionIcon className="w-3.5 h-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                {option.label}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>
                            <div>
                                <label htmlFor="address-postcode" className="block text-xs font-medium text-ink-secondary mb-1.5">Postcode</label>
                                <input
                                    id="address-postcode"
                                    required
                                    className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors tabular-nums"
                                    placeholder="50470"
                                    value={formData.postcode}
                                    onChange={e => setFormData({ ...formData, postcode: e.target.value })}
                                />
                            </div>
                        </div>

                        <div className="pt-3 pb-3 border-y border-hairline flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-ink">Default delivery address</p>
                                <p className="text-xs text-ink-secondary mt-0.5">
                                    Pre-select this address at checkout.
                                </p>
                            </div>
                            <ToggleSwitch
                                checked={formData.is_default}
                                ariaLabel="Set as default delivery address"
                                onChange={(checked) => setFormData({ ...formData, is_default: checked })}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">Address line 1</label>
                            <input
                                required
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink"
                                placeholder="Unit No, Street Address"
                                value={formData.address_line1}
                                onChange={e => setFormData({ ...formData, address_line1: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">Address line 2 (optional)</label>
                            <input
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink"
                                placeholder="Apartment, Studio, or Floor"
                                value={formData.address_line2}
                                onChange={e => setFormData({ ...formData, address_line2: e.target.value })}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-ink-secondary mb-1">City</label>
                                <input
                                    readOnly
                                    disabled
                                    className="w-full h-10 px-3 rounded-[10px] border border-hairline bg-subtle text-sm text-ink-muted cursor-not-allowed"
                                    value={formData.city}
                                />
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-ink-secondary mb-1">State</label>
                                <input
                                    readOnly
                                    disabled
                                    className="w-full h-10 px-3 rounded-[10px] border border-hairline bg-subtle text-sm text-ink-muted cursor-not-allowed"
                                    value={formData.state}
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsAdding(false);
                                    setEditingId(null);
                                    setFormData({
                                        label: 'Home',
                                        address_line1: '',
                                        address_line2: '',
                                        city: FIXED_CITY,
                                        state: FIXED_STATE,
                                        postcode: '',
                                        is_default: false
                                    });
                                }}
                                className={buttonClass({ variant: 'secondary', size: 'md' })}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className={buttonClass({ variant: 'dark', size: 'md' })}
                            >
                                {loading ? 'Saving...' : (editingId ? 'Update address' : 'Save address')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <AlertModal
                isOpen={alertConfig.isOpen}
                onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                onConfirm={alertConfig.onConfirm}
                confirmText={alertConfig.confirmText}
            />
        </div>
    );
}