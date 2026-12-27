'use client';

import { FormEvent, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, LogOut, Save, ShieldCheck } from 'lucide-react';
import { signOut } from '@/lib/auth';
import { updateStoreSettings } from '../_actions';

interface SettingsFormProps {
    initialSettings: {
        store_name: string;
        monthly_revenue_target: number;
        whatsapp_number: string;
        business_hours: string;
        delivery_postcodes: string[];
        delivery_slots: string[];
    };
    adminAccount: {
        name: string;
        email: string;
    };
}

export function SettingsForm({ initialSettings, adminAccount }: SettingsFormProps) {
    const router = useRouter();
    const [storeName, setStoreName] = useState(initialSettings.store_name);
    const [monthlyTarget, setMonthlyTarget] = useState(String(initialSettings.monthly_revenue_target));
    const [whatsappNumber, setWhatsappNumber] = useState(initialSettings.whatsapp_number);
    const [businessHours, setBusinessHours] = useState(initialSettings.business_hours);
    const [postcodesText, setPostcodesText] = useState(initialSettings.delivery_postcodes.join(', '));
    const [slotsText, setSlotsText] = useState(initialSettings.delivery_slots.join('\n'));
    const [saving, setSaving] = useState(false);
    const [signingOut, setSigningOut] = useState(false);
    const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

    const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setSaving(true);
        setFeedback(null);

        const deliveryPostcodes = postcodesText
            .split(/[,\n]+/)
            .map((code) => code.trim())
            .filter(Boolean);

        const deliverySlots = slotsText
            .split('\n')
            .map((slot) => slot.trim())
            .filter(Boolean);

        const parsedTarget = Number(monthlyTarget);
        if (!Number.isFinite(parsedTarget) || parsedTarget < 0) {
            setSaving(false);
            setFeedback({ type: 'error', message: 'Monthly revenue target must be a valid non-negative number.' });
            return;
        }

        const result = await updateStoreSettings({
            store_name: storeName,
            monthly_revenue_target: parsedTarget,
            whatsapp_number: whatsappNumber.replace(/\D/g, ''),
            business_hours: businessHours,
            delivery_postcodes: deliveryPostcodes,
            delivery_slots: deliverySlots,
        });

        setSaving(false);
        if (result.error) {
            setFeedback({ type: 'error', message: result.error });
            return;
        }

        setFeedback({ type: 'success', message: 'Store settings saved.' });
        router.refresh();
    };

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
            router.push('/login');
            router.refresh();
        } catch {
            setSigningOut(false);
            setFeedback({ type: 'error', message: 'Unable to sign out. Please try again.' });
        }
    };

    return (
        <div className="grid gap-8 lg:grid-cols-3">
            <form onSubmit={(e) => void handleSubmit(e)} className="lg:col-span-2 space-y-6">
                {feedback && (
                    <div
                        role={feedback.type === 'error' ? 'alert' : 'status'}
                        className={`rounded-xl border px-4 py-3 text-sm font-medium ${
                            feedback.type === 'error'
                                ? 'bg-red-50 border-red-200 text-red-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        }`}
                    >
                        {feedback.message}
                    </div>
                )}

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 space-y-5">
                    <div className="border-b border-neutral-100 pb-4">
                        <h2 className="text-xl font-serif font-bold text-sai-charcoal">Store Profile</h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                            Values displayed across checkout, custom cake inquiries, and dashboard targets.
                        </p>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label htmlFor="store_name" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                                Store Name
                            </label>
                            <input
                                id="store_name"
                                type="text"
                                required
                                value={storeName}
                                onChange={(e) => setStoreName(e.target.value)}
                                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="monthly_target" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                                Monthly Revenue Target (RM)
                            </label>
                            <input
                                id="monthly_target"
                                type="number"
                                min={0}
                                step="100"
                                required
                                value={monthlyTarget}
                                onChange={(e) => setMonthlyTarget(e.target.value)}
                                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                            />
                        </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label htmlFor="whatsapp_number" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                                WhatsApp Number
                            </label>
                            <input
                                id="whatsapp_number"
                                type="text"
                                required
                                placeholder="60108091351"
                                value={whatsappNumber}
                                onChange={(e) => setWhatsappNumber(e.target.value)}
                                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                            />
                            <p className="text-[11px] text-neutral-500">Digits only with country code (e.g. 60108091351).</p>
                        </div>

                        <div className="space-y-1.5">
                            <label htmlFor="business_hours" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                                Business Hours
                            </label>
                            <input
                                id="business_hours"
                                type="text"
                                required
                                value={businessHours}
                                onChange={(e) => setBusinessHours(e.target.value)}
                                className="w-full h-11 px-3.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                            />
                        </div>
                    </div>
                </div>

                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 space-y-5">
                    <div className="border-b border-neutral-100 pb-4">
                        <h2 className="text-xl font-serif font-bold text-sai-charcoal">Delivery Coverage</h2>
                        <p className="text-xs text-neutral-500 mt-0.5">
                            Controls eligible postcodes and selectable time windows during checkout.
                        </p>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="delivery_postcodes" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                            Delivery Postcodes
                        </label>
                        <textarea
                            id="delivery_postcodes"
                            rows={3}
                            required
                            value={postcodesText}
                            onChange={(e) => setPostcodesText(e.target.value)}
                            placeholder="50470, 50480, 50490"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                        />
                        <p className="text-[11px] text-neutral-500">Comma-separated 5-digit Malaysian postcodes.</p>
                    </div>

                    <div className="space-y-1.5">
                        <label htmlFor="delivery_slots" className="text-xs font-bold uppercase tracking-wider text-neutral-600">
                            Delivery and Pickup Time Slots
                        </label>
                        <textarea
                            id="delivery_slots"
                            rows={4}
                            required
                            value={slotsText}
                            onChange={(e) => setSlotsText(e.target.value)}
                            placeholder={'10:00 AM - 12:00 PM\n2:00 PM - 5:00 PM'}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-neutral-200 text-sm text-sai-charcoal focus:outline-none focus:ring-2 focus:ring-sai-pink/30 focus:border-sai-pink-dark"
                        />
                        <p className="text-[11px] text-neutral-500">Enter one time window per line.</p>
                    </div>

                    <div className="flex justify-end pt-2">
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center justify-center gap-2 px-6 h-11 rounded-xl bg-sai-charcoal text-white text-sm font-semibold hover:bg-black transition-colors disabled:opacity-60"
                        >
                            {saving ? (
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                            ) : (
                                <Save className="w-4 h-4" aria-hidden="true" />
                            )}
                            {saving ? 'Saving...' : 'Save Settings'}
                        </button>
                    </div>
                </div>
            </form>

            <div className="space-y-6">
                <div className="rounded-2xl border border-neutral-200 bg-white shadow-sm p-6 space-y-4">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-sai-pink-light text-sai-pink-dark flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                        </div>
                        <div>
                            <h2 className="text-lg font-serif font-bold text-sai-charcoal">Admin Account</h2>
                            <p className="text-xs text-neutral-500">Active session credentials</p>
                        </div>
                    </div>

                    <div className="rounded-xl bg-neutral-50 border border-neutral-100 p-4 space-y-1">
                        <p className="text-sm font-bold text-sai-charcoal">{adminAccount.name}</p>
                        <p className="text-xs text-neutral-600 break-all">{adminAccount.email}</p>
                    </div>

                    <button
                        type="button"
                        disabled={signingOut}
                        onClick={() => void handleSignOut()}
                        className="w-full inline-flex items-center justify-center gap-2 h-11 px-4 rounded-xl border border-red-200 text-red-700 bg-red-50 text-sm font-semibold hover:bg-red-100 transition-colors disabled:opacity-60"
                    >
                        {signingOut ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                            <LogOut className="w-4 h-4" aria-hidden="true" />
                        )}
                        Sign Out
                    </button>
                </div>
            </div>
        </div>
    );
}
