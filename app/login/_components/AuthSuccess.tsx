import { Mail } from 'lucide-react';

interface AuthSuccessProps {
    email: string;
    onClose: () => void;
}

export default function AuthSuccess({ email, onClose }: AuthSuccessProps) {
    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm your email"
            className="fixed inset-0 z-[2000] flex items-center justify-center p-4 bg-espresso/55 backdrop-blur-[2px]"
        >
            <div className="bg-surface border border-hairline rounded-[20px] shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] max-w-md w-full p-8 text-center space-y-5">
                <div className="mx-auto w-12 h-12 bg-[#EDF7F1] rounded-xl flex items-center justify-center">
                    <Mail className="w-6 h-6 text-[#15633B]" strokeWidth={1.6} aria-hidden="true" />
                </div>

                <div className="space-y-2">
                    <h2 className="text-3xl font-serif font-medium text-ink">
                        Check your email
                    </h2>
                    <p className="text-sm text-ink-secondary">
                        We sent a confirmation link to <strong className="text-ink font-medium">{email}</strong>.
                    </p>
                </div>

                <div className="bg-canvas border border-hairline rounded-xl p-4 text-left space-y-1.5 text-sm text-ink-secondary">
                    <p className="text-xs font-medium text-ink-muted">Next steps</p>
                    <ol className="space-y-1 list-decimal list-inside">
                        <li>Open your email inbox</li>
                        <li>Select the confirmation link</li>
                        <li>Return here to sign in</li>
                    </ol>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    className="w-full min-h-[46px] bg-ink text-canvas py-2.5 rounded-[10px] text-sm font-medium hover:bg-rose transition-colors"
                >
                    Back to sign in
                </button>

                <p className="text-xs text-ink-muted">
                    Did not receive an email? Check your spam folder.
                </p>
            </div>
        </div>
    );
}
