'use client';

import { useId, useState } from 'react';
import { Eye, EyeOff, Check, AlertCircle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { passwordSchema } from '@/lib/validations';
import { useCart } from '@/hooks/useCart';
import { clearChatThreadCache } from '@/app/components/chat/ChatThreadView';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';

interface ChangePasswordModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const INPUT_CLASS =
    'w-full h-10 px-3.5 pr-11 border border-border-strong bg-surface rounded-[10px] text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-60 transition-colors';

export default function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
    const titleId = useId();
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
        if (loading) return;
        resetForm();
        onClose();
    };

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
            useCart.getState().clearLocalCart();
            clearChatThreadCache();
            await supabase.auth.signOut({ scope: 'global' });

            setTimeout(() => {
                window.location.assign('/login');
            }, 2000);
        } catch {
            setError('Something went wrong. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            isOpen={isOpen}
            onClose={handleClose}
            size="md"
            zIndex="elevated"
            preventClose={loading}
            tone={success ? 'success' : 'neutral'}
            ariaLabelledBy={titleId}
        >
            <ModalHeader
                title={success ? 'Password updated' : 'Change password'}
                titleId={titleId}
                description={
                    success
                        ? 'Signing you out across active sessions for security.'
                        : 'Verify your current password before setting a new one.'
                }
                onClose={success ? undefined : handleClose}
                closeDisabled={loading}
                bordered
            />

            {success ? (
                <ModalBody className="py-6">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-[10px] bg-[#EDF7F1] border border-[#C5E5D2] text-[#15633B] text-xs font-medium">
                        <Check className="w-3.5 h-3.5" strokeWidth={2} aria-hidden="true" />
                        Redirecting to sign in
                    </div>
                </ModalBody>
            ) : (
                <form onSubmit={handleSubmit}>
                    <ModalBody className="space-y-4">
                        {error && (
                            <div
                                className="p-3 bg-[#FDF1F0] border border-[#F0CBC6] rounded-[10px] flex items-start gap-2.5"
                                role="alert"
                            >
                                <AlertCircle className="w-4 h-4 text-[#9A2C20] shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />
                                <p className="text-sm text-[#9A2C20]">{error}</p>
                            </div>
                        )}

                        <div>
                            <label htmlFor="cp-current" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Current password
                            </label>
                            <div className="relative">
                                <input
                                    id="cp-current"
                                    type={showCurrentPassword ? 'text' : 'password'}
                                    value={currentPassword}
                                    onChange={(e) => setCurrentPassword(e.target.value)}
                                    required
                                    disabled={loading}
                                    autoComplete="current-password"
                                    className={INPUT_CLASS}
                                    placeholder="Enter current password"
                                />
                                <button
                                    type="button"
                                    aria-label={showCurrentPassword ? 'Hide current password' : 'Show current password'}
                                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                                >
                                    {showCurrentPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                                </button>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="cp-new" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                New password
                            </label>
                            <div className="relative">
                                <input
                                    id="cp-new"
                                    type={showNewPassword ? 'text' : 'password'}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    required
                                    disabled={loading}
                                    autoComplete="new-password"
                                    className={INPUT_CLASS}
                                    placeholder="Enter new password"
                                />
                                <button
                                    type="button"
                                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                                    onClick={() => setShowNewPassword(!showNewPassword)}
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                                >
                                    {showNewPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                                </button>
                            </div>
                            <p className="text-xs text-ink-muted mt-1.5">
                                Minimum 8 characters with a letter and number.
                            </p>
                        </div>

                        <div>
                            <label htmlFor="cp-confirm" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Confirm new password
                            </label>
                            <div className="relative">
                                <input
                                    id="cp-confirm"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    value={confirmPassword}
                                    onChange={(e) => setConfirmPassword(e.target.value)}
                                    required
                                    disabled={loading}
                                    autoComplete="new-password"
                                    className={INPUT_CLASS}
                                    placeholder="Re-enter new password"
                                />
                                <button
                                    type="button"
                                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-[8px] flex items-center justify-center text-ink-muted hover:text-ink transition-colors"
                                >
                                    {showConfirmPassword ? <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" /> : <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />}
                                </button>
                            </div>
                        </div>
                    </ModalBody>

                    <ModalFooter>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={handleClose}
                            className={buttonClass({
                                variant: 'secondary',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={loading}
                            className={buttonClass({
                                variant: 'dark',
                                size: 'md',
                                className: 'w-full sm:w-auto',
                            })}
                        >
                            {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            {loading ? 'Updating' : 'Update password'}
                        </button>
                    </ModalFooter>
                </form>
            )}
        </Modal>
    );
}
