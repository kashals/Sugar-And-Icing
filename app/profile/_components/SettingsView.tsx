'use client';

import { useState, useEffect } from 'react';
import { Lock, Trash2, LogOut, ChevronRight, Shield } from 'lucide-react';
import ChangePasswordModal from './ChangePasswordModal';
import DeleteAccountModal from './DeleteAccountModal';

interface SettingsViewProps {
    handleSignOut: () => Promise<void>;
}

export default function SettingsView({ handleSignOut }: SettingsViewProps) {
    const [showChangePassword, setShowChangePassword] = useState(false);
    const [showDeleteAccount, setShowDeleteAccount] = useState(false);
    const [logoutState, setLogoutState] = useState<'idle' | 'confirm' | 'logging_out'>('idle');

    useEffect(() => {
        if (logoutState !== 'confirm') return;
        const timer = setTimeout(() => setLogoutState('idle'), 5000);
        return () => clearTimeout(timer);
    }, [logoutState]);

    const handleLogoutClick = async () => {
        if (logoutState === 'idle') {
            setLogoutState('confirm');
        } else if (logoutState === 'confirm') {
            setLogoutState('logging_out');
            await handleSignOut();
        }
    };

    return (
        <>
            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-hairline max-w-3xl">
                <h2 className="font-serif text-3xl font-medium text-ink mb-1">Settings</h2>
                <p className="text-sm text-ink-secondary mb-7">Manage your account preferences and security.</p>

                <div className="space-y-6">
                    <div>
                        <div className="flex items-center gap-2 mb-3">
                            <Shield className="w-4 h-4 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                            <h3 className="font-sans text-sm font-semibold text-ink">Security</h3>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowChangePassword(true)}
                            className="w-full flex items-center justify-between p-4 bg-canvas hover:bg-subtle border border-hairline rounded-xl transition-colors group"
                        >
                            <div className="flex items-center gap-3.5">
                                <div className="w-10 h-10 bg-surface rounded-[10px] flex items-center justify-center border border-hairline text-ink">
                                    <Lock className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                </div>
                                <div className="text-left">
                                    <p className="text-sm font-medium text-ink">Change password</p>
                                    <p className="text-xs text-ink-muted">Update your account password</p>
                                </div>
                            </div>
                            <ChevronRight className="w-4 h-4 text-ink-muted group-hover:text-ink transition-colors" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="pt-6 border-t border-hairline">
                        <div className="flex items-center gap-2 mb-3">
                            <Trash2 className="w-4 h-4 text-[#9A2C20]" strokeWidth={1.6} aria-hidden="true" />
                            <h3 className="font-sans text-sm font-semibold text-[#9A2C20]">Delete account</h3>
                        </div>

                        <div className="p-4 bg-[#FDF1F0] rounded-xl border border-[#F0CBC6] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            <div>
                                <p className="text-sm font-medium text-[#9A2C20]">Permanent account removal</p>
                                <p className="text-xs text-[#9A2C20]/80 mt-0.5">Removes your profile, saved addresses, and sign-in access.</p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setShowDeleteAccount(true)}
                                className="min-h-[40px] px-4 py-2 bg-surface text-[#9A2C20] border border-[#F0CBC6] rounded-[10px] text-sm font-medium hover:bg-[#FCE4E2] transition-colors shrink-0"
                            >
                                Delete account
                            </button>
                        </div>
                    </div>

                    <div className="pt-6 border-t border-hairline">
                        <button
                            type="button"
                            onClick={() => void handleLogoutClick()}
                            className={`w-full min-h-[46px] flex items-center justify-center gap-2 px-6 rounded-[10px] text-sm font-medium transition-colors border ${
                                logoutState === 'confirm'
                                    ? 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6] hover:bg-[#FCE4E2]'
                                    : 'bg-canvas text-ink border-border-strong hover:bg-subtle'
                            }`}
                        >
                            <LogOut className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                            {logoutState === 'idle' && 'Sign out'}
                            {logoutState === 'confirm' && 'Click again to confirm sign out'}
                            {logoutState === 'logging_out' && 'Signing out…'}
                        </button>
                    </div>
                </div>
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
