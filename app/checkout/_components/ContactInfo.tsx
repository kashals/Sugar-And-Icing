'use client';

import { useState } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { isValidEmail, isValidPhone, isValidName, formatPhone } from '@/lib/validators';
import type { User } from '@supabase/supabase-js';
import type { CheckoutContact } from '@/hooks/useCheckout';

interface ContactInfoProps {
    contact: CheckoutContact;
    setContact: (c: CheckoutContact) => void;
    loading: boolean;
    user: User | null;
}

type ContactField = keyof CheckoutContact;

export default function ContactInfo({ contact, setContact, loading, user }: ContactInfoProps) {
    const [errors, setErrors] = useState<Record<ContactField, string>>({
        first_name: '',
        last_name: '',
        email: '',
        phone: '',
    });

    if (loading) {
        return (
            <div className="flex justify-center p-8">
                <Loader2 className="animate-spin text-sai-pink" aria-label="Loading contact details" />
            </div>
        );
    }

    const handleBlur = (field: ContactField) => {
        const rawValue = contact[field].trim();
        let nextValue = rawValue;
        let error = '';

        if ((field === 'first_name' || field === 'last_name') && rawValue && !isValidName(rawValue)) {
            error = 'Use letters, spaces, apostrophes, or hyphens (2 to 50 characters).';
        }

        if (field === 'email' && rawValue && !isValidEmail(rawValue)) {
            error = 'Enter a valid email address.';
        }

        if (field === 'phone' && rawValue) {
            if (!isValidPhone(rawValue)) {
                error = 'Enter a valid Malaysian (+601...) or international (+...) phone number.';
            } else {
                nextValue = formatPhone(rawValue);
            }
        }

        setErrors((prev) => ({ ...prev, [field]: error }));
        setContact({ ...contact, [field]: nextValue });
    };

    const handleChange = (field: ContactField, value: string) => {
        setContact({ ...contact, [field]: value });
        if (errors[field]) {
            setErrors((prev) => ({ ...prev, [field]: '' }));
        }
    };

    return (
        <section className="bg-surface p-6 rounded-2xl border border-hairline mb-6">
            <h2 className="font-serif text-2xl font-medium text-ink mb-5">
                1. Contact details
            </h2>
            <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="checkout-first-name" className="block text-sm font-medium text-ink mb-1.5">
                            First name
                        </label>
                        <input
                            id="checkout-first-name"
                            required
                            type="text"
                            value={contact.first_name}
                            onChange={(e) => handleChange('first_name', e.target.value)}
                            onBlur={() => handleBlur('first_name')}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border bg-surface text-sm text-ink focus-visible:ring-2 outline-none transition-colors ${errors.first_name ? 'border-[#B42318] focus-visible:ring-[#B42318]/20' : 'border-border-strong focus-visible:ring-rose/25 focus:border-rose'}`}
                            placeholder="First name"
                        />
                        {errors.first_name && (
                            <p className="text-xs text-[#9A2C20] mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" /> {errors.first_name}
                            </p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="checkout-last-name" className="block text-sm font-medium text-ink mb-1.5">
                            Last name
                        </label>
                        <input
                            id="checkout-last-name"
                            required
                            type="text"
                            value={contact.last_name}
                            onChange={(e) => handleChange('last_name', e.target.value)}
                            onBlur={() => handleBlur('last_name')}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border bg-surface text-sm text-ink focus-visible:ring-2 outline-none transition-colors ${errors.last_name ? 'border-[#B42318] focus-visible:ring-[#B42318]/20' : 'border-border-strong focus-visible:ring-rose/25 focus:border-rose'}`}
                            placeholder="Last name"
                        />
                        {errors.last_name && (
                            <p className="text-xs text-[#9A2C20] mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" /> {errors.last_name}
                            </p>
                        )}
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label htmlFor="checkout-email" className="block text-sm font-medium text-ink mb-1.5">
                            Email
                        </label>
                        <input
                            id="checkout-email"
                            required
                            type="email"
                            value={contact.email}
                            onChange={(e) => handleChange('email', e.target.value)}
                            onBlur={() => handleBlur('email')}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border bg-surface text-sm text-ink focus-visible:ring-2 outline-none transition-colors disabled:bg-subtle disabled:text-ink-muted ${errors.email ? 'border-[#B42318] focus-visible:ring-[#B42318]/20' : 'border-border-strong focus-visible:ring-rose/25 focus:border-rose'}`}
                            placeholder="you@example.com"
                            disabled={Boolean(user)}
                        />
                        {errors.email && (
                            <p className="text-xs text-[#9A2C20] mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" /> {errors.email}
                            </p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="checkout-phone" className="block text-sm font-medium text-ink mb-1.5">
                            Phone
                        </label>
                        <input
                            id="checkout-phone"
                            required
                            type="tel"
                            value={contact.phone}
                            onChange={(e) => handleChange('phone', e.target.value)}
                            onBlur={() => handleBlur('phone')}
                            className={`w-full min-h-[44px] px-3.5 py-2 rounded-[10px] border bg-surface text-sm text-ink focus-visible:ring-2 outline-none transition-colors ${errors.phone ? 'border-[#B42318] focus-visible:ring-[#B42318]/20' : 'border-border-strong focus-visible:ring-rose/25 focus:border-rose'}`}
                            placeholder="+60123456789"
                        />
                        {errors.phone && (
                            <p className="text-xs text-[#9A2C20] mt-1 flex items-center gap-1">
                                <AlertCircle className="w-3 h-3 shrink-0" aria-hidden="true" /> {errors.phone}
                            </p>
                        )}
                    </div>
                </div>
            </div>
        </section>
    );
}
