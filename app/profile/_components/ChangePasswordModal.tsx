'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Eye, EyeOff, Lock, Check, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { passwordSchema } from '@/lib/validations';

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
}

export default function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
    const supabase = createClient();
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showCurrentPassword, setShowCurrentPassword] = useState(false);
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const resetForm = () => {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setError(null);
        setSuccess(false);
    };

    const handleClose = () => {
        resetForm();
        onClose();
    };

    useEffect(() => {
        if (!isOpen) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !loading) {
                resetForm();
                onClose();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [isOpen, loading, onClose]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const parsed = passwordSchema.safeParse(newPassword);
        if (!parsed.success) {
            setError(parsed.error.issues[0]?.message ?? 'Invalid password.');
            return;
        }

        if (newPassword !== confirmPassword) {
            setError('New passwords do not match.');
            return;
        }

        if (currentPassword === newPassword) {
            setError('New password must be different from your current password.');
            return;
        }

        setLoading(true);

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user?.email) {
                setError('Unable to verify your session.');
                return;
            }

            const { error: signInError } = await supabase.auth.signInWithPassword({
                email: user.email,
                password: currentPassword,
            });

            if (signInError) {
                setError('Current password is incorrect.');
                return;
            }

            const { error: updateError } = await supabase.auth.updateUser({
                password: newPassword,
            });

            if (updateError) {
                setError('Unable to update password. Please try again.');
                return;
            }

            setSuccess(true);

            setTimeout(async () => {
                await supabase.auth.signOut({ scope: 'global' });
                window.location.assign('/login');
            }, 2000);
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={handleClose}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
                    />

                    <motion.div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="change-password-title"
                        initial={{ opacity: 0, scale: 0.95, y: 20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: 20 }}
                        className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md z-50"
                    >
                        <div className="bg-white rounded-2xl shadow-xl p-6 mx-4">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 bg-sai-pink-light rounded-full flex items-center justify-center">
                                        <Lock className="w-5 h-5 text-sai-pink-dark" aria-hidden="true" />
                                    </div>
                                    <h2 id="change-password-title" className="text-xl font-bold text-sai-charcoal">
                                        Change Password
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close dialog"
                                    onClick={handleClose}
                                    className="p-2 hover:bg-neutral-100 rounded-full transition-colors"
                                >
                                    <X className="w-5 h-5 text-neutral-600" aria-hidden="true" />
                                </button>
                            </div>

                            {success ? (
                                <div className="text-center py-8">
                                    <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <Check className="w-8 h-8 text-emerald-700" aria-hidden="true" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-sai-charcoal mb-2">Password Updated</h3>
                                    <p className="text-neutral-600">Signing you out for security...</p>
                                </div>
                            ) : (
                                <form onSubmit={handleSubmit} className="space-y-4">
                                    {error && (
                                        <div className="p-3 bg-red-50 border border-red-200 rounded-lg flex items-start gap-2" role="alert">
                                            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                            <p className="text-sm text-red-700">{error}</p>
                                        </div>
                                    )}

                                    <div>
                                        <label htmlFor="cp-current" className="block text-sm font-medium text-neutral-700 mb-1">
                                            Current Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="cp-current"
                                                type={showCurrentPassword ? 'text' : 'password'}
                                                value={currentPassword}
                                                onChange={(e) => setCurrentPassword(e.target.value)}
                                                required
                                                autoComplete="current-password"
                                                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose outline-none transition-colors pr-12"
                                                placeholder="Enter current password"
                                            />
                                            <button
                                                type="button"
                                                aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                                                onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-neutral-800"
                                            >
                                                {showCurrentPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div>
                                        <label htmlFor="cp-new" className="block text-sm font-medium text-neutral-700 mb-1">
                                            New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="cp-new"
                                                type={showNewPassword ? 'text' : 'password'}
                                                value={newPassword}
                                                onChange={(e) => setNewPassword(e.target.value)}
                                                required
                                                autoComplete="new-password"
                                                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose outline-none transition-colors pr-12"
                                                placeholder="Enter new password"
                                            />
                                            <button
                                                type="button"
                                                aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                                                onClick={() => setShowNewPassword(!showNewPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-neutral-800"
                                            >
                                                {showNewPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                                            </button>
                                        </div>
                                        <p className="text-xs text-neutral-500 mt-1">Minimum 8 characters with a letter and number.</p>
                                    </div>

                                    <div>
                                        <label htmlFor="cp-confirm" className="block text-sm font-medium text-neutral-700 mb-1">
                                            Confirm New Password
                                        </label>
                                        <div className="relative">
                                            <input
                                                id="cp-confirm"
                                                type={showConfirmPassword ? 'text' : 'password'}
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                required
                                                autoComplete="new-password"
                                                className="w-full min-h-[44px] px-3.5 py-2.5 border border-border-strong bg-surface rounded-[10px] focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose outline-none transition-colors pr-12"
                                                placeholder="Confirm new password"
                                            />
                                            <button
                                                type="button"
                                                aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-neutral-500 hover:text-neutral-800"
                                            >
                                                {showConfirmPassword ? <EyeOff className="w-5 h-5" aria-hidden="true" /> : <Eye className="w-5 h-5" aria-hidden="true" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex gap-3 pt-4">
                                        <button
                                            type="button"
                                            onClick={handleClose}
                                            className="flex-1 min-h-[44px] px-4 py-3 border border-neutral-200 rounded-xl text-neutral-700 font-medium hover:bg-neutral-50 transition-colors"
                                        >
                                            Cancel
                                        </button>
                                        <button
                                            type="submit"
                                            disabled={loading}
                                            className="flex-1 min-h-[44px] px-4 py-3 bg-sai-charcoal text-white rounded-xl font-medium hover:bg-black transition-colors disabled:opacity-50"
                                        >
                                            {loading ? 'Updating...' : 'Update Password'}
                                        </button>
                                    </div>
                                </form>
                            )}
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
}
