'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';
import { CHAT_LIMITS } from '@/lib/input-guards';
import type { ChatTopic } from '@/lib/services/chatService';
import { useToast } from '@/app/components/ui/ToastProvider';

interface StartQuoteModalProps {
    isOpen: boolean;
    onClose: () => void;
    topic?: ChatTopic;
    productId?: string | null;
    defaultSubject?: string;
    referenceImageUrl?: string | null;
    onCreated?: (conversationId: string) => void;
}

export function StartQuoteModal({
    isOpen,
    onClose,
    topic = 'general',
    productId = null,
    defaultSubject = '',
    referenceImageUrl = null,
    onCreated,
}: StartQuoteModalProps) {
    const router = useRouter();
    const toast = useToast();
    const [subject, setSubject] = useState(defaultSubject);
    const [message, setMessage] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            setSubject(defaultSubject);
            setMessage('');
            setError(null);
        }
    }, [isOpen, defaultSubject]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const cleanSubject = subject.trim();
        const cleanMessage = message.trim();
        if (cleanSubject.length < 2) {
            setError('Please add a short subject.');
            return;
        }
        if (!cleanMessage) {
            setError('Please enter your message.');
            return;
        }

        setSubmitting(true);
        setError(null);
        try {
            const res = await fetch('/api/chat/conversations', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    topic,
                    subject: cleanSubject,
                    productId,
                    specs: referenceImageUrl ? { referenceImageUrl } : undefined,
                    message: cleanMessage,
                }),
            });

            if (res.status === 401) {
                onClose();
                router.push(`/login?redirect=${encodeURIComponent(window.location.pathname + window.location.search)}`);
                return;
            }

            const payload = (await res.json()) as { conversationId?: string; error?: string };
            if (!res.ok || !payload.conversationId) {
                setError(payload.error ?? 'Unable to start conversation.');
                return;
            }

            setSubject('');
            setMessage('');
            toast.success('Message sent to Sugar & Icing.');
            onClose();

            if (onCreated) {
                onCreated(payload.conversationId);
            } else {
                router.push(`/messages?chat=${encodeURIComponent(payload.conversationId)}`);
            }
        } catch {
            setError('Network error. Please try again.');
        } finally {
            setSubmitting(false);
        }
    };

    const heading =
        topic === 'treat_quote'
            ? 'Request a custom quote'
            : topic === 'custom_cake'
              ? 'Custom cake inquiry'
              : 'New message';

    return (
        <Modal
            isOpen={isOpen}
            onClose={() => {
                if (!submitting) onClose();
            }}
            size="md"
            preventClose={submitting}
            ariaLabel={heading}
        >
            <form onSubmit={(e) => void handleSubmit(e)}>
                <ModalHeader
                    title={heading}
                    description="Share your request or question. You can attach reference photos inside the chat."
                    onClose={onClose}
                    closeDisabled={submitting}
                    bordered
                />
                <ModalBody className="space-y-4">
                    <div>
                        <label
                            htmlFor="quote-subject"
                            className="block text-xs font-medium text-ink-secondary mb-1.5"
                        >
                            Subject *
                        </label>
                        <input
                            id="quote-subject"
                            required
                            maxLength={CHAT_LIMITS.SUBJECT_MAX}
                            value={subject}
                            onChange={(e) => setSubject(e.target.value.slice(0, CHAT_LIMITS.SUBJECT_MAX))}
                            placeholder={
                                topic === 'treat_quote'
                                    ? 'Example: 30pcs corporate brownies'
                                    : 'Example: Delivery availability this Saturday'
                            }
                            className="w-full h-11 px-3.5 rounded-[10px] border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm text-ink placeholder:text-ink-muted"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1.5">
                            <label
                                htmlFor="quote-message"
                                className="text-xs font-medium text-ink-secondary"
                            >
                                Message *
                            </label>
                            <span className="text-[11px] text-ink-muted tabular-nums">
                                {message.length}/{CHAT_LIMITS.MESSAGE_MAX}
                            </span>
                        </div>
                        <textarea
                            id="quote-message"
                            required
                            rows={4}
                            maxLength={CHAT_LIMITS.MESSAGE_MAX}
                            value={message}
                            onChange={(e) => setMessage(e.target.value.slice(0, CHAT_LIMITS.MESSAGE_MAX))}
                            placeholder="Tell us quantity, preferred date, design ideas, or your question."
                            className="w-full px-3.5 py-2.5 rounded-[10px] border border-border-strong bg-canvas/40 focus:bg-surface focus:border-ink focus-visible:outline-none text-sm text-ink placeholder:text-ink-muted resize-y"
                        />
                    </div>

                    {error && (
                        <div
                            className="p-3 rounded-[10px] bg-[#FDF1F0] border border-[#F0CBC6] text-xs text-[#9A2C20]"
                            role="alert"
                        >
                            {error}
                        </div>
                    )}
                </ModalBody>
                <ModalFooter>
                    <button
                        type="button"
                        disabled={submitting}
                        onClick={onClose}
                        className={buttonClass({ variant: 'secondary', size: 'md' })}
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={submitting}
                        className={buttonClass({ variant: 'dark', size: 'md' })}
                    >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        Send message
                    </button>
                </ModalFooter>
            </form>
        </Modal>
    );
}
