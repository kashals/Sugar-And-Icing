'use client';

import { useState, useEffect, type Dispatch, type SetStateAction } from 'react';
import type { User } from '@supabase/supabase-js';
import { Check, Loader2 } from 'lucide-react';
import ToggleSwitch from '@/components/ui/toggle-switch';
import { buttonClass } from '@/app/components/ui/Button';
import { updateUserProfile, type NotificationPreferences } from '@/lib/services/authService';
import type { FormData } from '@/hooks/useProfile';
import ChangePasswordModal from './ChangePasswordModal';
import DeleteAccountModal from './DeleteAccountModal';

interface SettingsViewProps {
    user: User;
    formData: FormData;
    setFormData: Dispatch<SetStateAction<FormData>>;
    handleSignOut: () => Promise<void>;
}

const PREF_ROWS: Array<{
    key: keyof NotificationPreferences;
    label: string;
    description: string;
}> = [
    {
        key: 'order_updates',
        label: 'Order status updates',
        description: 'Confirmation, baking progress, and pickup or delivery readiness.',
    },
    {
        key: 'reminders',
        label: 'Occasion reminders',
        description: 'In-app notice seven days before saved birthdays and anniversaries.',
    },
    {
        key: 'marketing',
        label: 'Seasonal bake releases',
        description: 'Occasional updates when holiday menus and limited boxes open.',
    },
];

export default function SettingsView({
    user,
    formData,
    setFormData,
    handleSignOut,
}: SettingsViewProps) {
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const [logoutState, setLogoutState] = useState<'idle' | 'confirm' | 'logging_out'>('idle');
    const [savingPref, setSavingPref] = useState<keyof NotificationPreferences | null>(null);
    const [prefStatus, setPrefStatus] = useState<{ type: 'saved' | 'error'; message: string } | null>(null);

    useEffect(() => {
        if (logoutState !== 'confirm') return;
        const timer = setTimeout(() => setLogoutState('idle'), 5000);
        return () => clearTimeout(timer);
    }, [logoutState]);

    useEffect(() => {
        if (!prefStatus) return;
        const timer = setTimeout(() => setPrefStatus(null), 2500);
        return () => clearTimeout(timer);
    }, [prefStatus]);

    const handleTogglePref = async (key: keyof NotificationPreferences, nextValue: boolean) => {
        const previousPrefs = formData.notification_preferences;
        const nextPrefs: NotificationPreferences = {
            ...previousPrefs,
            [key]: nextValue,
        };

        setFormData((prev) => ({
            ...prev,
            notification_preferences: nextPrefs,
        }));
        setSavingPref(key);
        setPrefStatus(null);

        try {
            await updateUserProfile(user.id, { notification_preferences: nextPrefs });
            setPrefStatus({ type: 'saved', message: 'Saved' });
        } catch {
            setFormData((prev) => ({
                ...prev,
                notification_preferences: previousPrefs,
            }));
            setPrefStatus({ type: 'error', message: 'Unable to save preference' });
        } finally {
            setSavingPref(null);
        }
    };

    const handleConfirmSignOut = async () => {
        setLogoutState('logging_out');
        await handleSignOut();
    };

    return (
        <>
            <div className="divide-y divide-hairline">
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 pb-8 lg:pb-10">
                    <div className="lg:col-span-4 space-y-1.5">
                        <div className="flex items-center gap-2.5">
                            <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-ink tracking-[-0.015em]">
                                Notifications
                            </h2>
                            {prefStatus?.type === 'saved' && (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#15633B]">
                                    <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                                    {prefStatus.message}
                                </span>
                            )}
                            {prefStatus?.type === 'error' && (
                                <span className="text-xs font-medium text-[#9A2C20]" role="alert">
                                    {prefStatus.message}
                                </span>
                            )}
                        </div>
                        <p className="text-sm text-ink-secondary leading-relaxed">
                            Choose which bakery alerts appear in your inbox and account feed. Changes save right away.
                        </p>
                    </div>

                    <div className="lg:col-span-8">
                        <div className="bg-surface border border-hairline rounded-2xl shadow-[var(--shadow-card)] divide-y divide-hairline">
                            {PREF_ROWS.map((row) => {
                                const isSaving = savingPref === row.key;
                                return (
                                    <div
                                        key={row.key}
                                        className="px-5 py-4 sm:px-6 flex items-center justify-between gap-4"
                                    >
                                        <div className="min-w-0">
                                            <p className="text-sm font-medium text-ink">{row.label}</p>
                                            <p className="text-xs sm:text-sm text-ink-secondary mt-0.5 leading-snug">
                                                {row.description}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2.5 shrink-0">
                                            {isSaving && (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin text-ink-muted" aria-hidden="true" />
                                            )}
                                            <ToggleSwitch
                                                checked={formData.notification_preferences[row.key]}
                                                ariaLabel={row.label}
                                                disabled={savingPref !== null}
                                                onChange={(checked) => void handleTogglePref(row.key, checked)}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>

                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 py-8 lg:py-10">
                    <div className="lg:col-span-4 space-y-1.5">
                        <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-ink tracking-[-0.015em]">
                            Security and session
                        </h2>
                        <p className="text-sm text-ink-secondary leading-relaxed">
                            Manage your sign-in credentials and active browser session.
                        </p>
                    </div>

                    <div className="lg:col-span-8">
                        <div className="bg-surface border border-hairline rounded-2xl shadow-[var(--shadow-card)] divide-y divide-hairline">
                            <div className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-ink">Password</p>
                                    <p className="text-xs sm:text-sm text-ink-secondary mt-0.5">
                                        Update the password used to sign in with email.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowChangePassword(true)}
                                    className={buttonClass({ variant: 'secondary', size: 'sm', className: 'self-start sm:self-auto shrink-0' })}
                                >
                                    Change password
                                </button>
                            </div>

                            <div className="px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-ink">Active session</p>
                                    <p className="text-xs sm:text-sm text-ink-secondary mt-0.5 truncate">
                                        Signed in as <span className="text-ink font-medium">{user.email ?? 'current account'}</span>
                                    </p>
                                </div>
                                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                                    {logoutState === 'confirm' ? (
                                        <>
                                            <button
                                                type="button"
                                                onClick={() => setLogoutState('idle')}
                                                className={buttonClass({ variant: 'secondary', size: 'sm' })}
                                            >
                                                Cancel
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => void handleConfirmSignOut()}
                                                className={buttonClass({ variant: 'danger', size: 'sm' })}
                                            >
                                                Confirm sign out
                                            </button>
                                        </>
                                    ) : (
                                        <button
                                            type="button"
                                            disabled={logoutState === 'logging_out'}
                                            onClick={() => setLogoutState('confirm')}
                                            className={buttonClass({ variant: 'secondary', size: 'sm' })}
                                        >
                                            {logoutState === 'logging_out' && (
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                                            )}
                                            {logoutState === 'logging_out' ? 'Signing out' : 'Sign out'}
                                        </button>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-10 pt-8 lg:pt-10">
                    <div className="lg:col-span-4 space-y-1.5">
                        <h2 className="font-serif text-2xl sm:text-[26px] font-semibold text-ink tracking-[-0.015em]">
                            Account closure
                        </h2>
                        <p className="text-sm text-ink-secondary leading-relaxed">
                            Permanently delete your profile, saved addresses, and occasion dates.
                        </p>
                    </div>

                    <div className="lg:col-span-8">
                        <div className="bg-surface border border-hairline rounded-2xl shadow-[var(--shadow-card)] px-5 py-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-ink">Close account</p>
                                <p className="text-xs sm:text-sm text-ink-secondary mt-0.5 leading-snug">
                                    This removes your sign-in access and cannot be reversed.
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDeleteAccount(true)}
                                className={buttonClass({ variant: 'danger', size: 'sm', className: 'self-start sm:self-auto shrink-0' })}
                            >
                                Delete account
                            </button>
                        </div>
                    </div>
                </section>
            </div>

            <ChangePasswordModal
                isOpen={showChangePassword}
                onClose={() => setShowChangePassword(false)}
            />
            <DeleteAccountModal
                isOpen={showDeleteAccount}
                onClose={() => setShowDeleteAccount(false)}
            />
        </>
    );
}
