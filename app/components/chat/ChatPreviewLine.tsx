import { CheckCheck, Image as ImageIcon } from 'lucide-react';

interface ChatPreviewLineProps {
    preview: string;
    attachmentCount: number;
    lastSenderRole: 'customer' | 'admin' | null;
    viewerRole: 'customer' | 'admin';
    isReadByOther: boolean;
    hasUnread: boolean;
}

const GENERIC_MEDIA_PREVIEW_RE = /^(\+\d+ media sent|Sent a photo|Sent \d+ photos)$/i;

export function ChatPreviewLine({
    preview,
    attachmentCount,
    lastSenderRole,
    viewerRole,
    isReadByOther,
    hasUnread,
}: ChatPreviewLineProps) {
    const cleanPreview = preview.trim();
    const isMediaOnly =
        attachmentCount > 0 &&
        (!cleanPreview || GENERIC_MEDIA_PREVIEW_RE.test(cleanPreview));
    const displayText = isMediaOnly
        ? `+${attachmentCount} media sent`
        : cleanPreview || 'Quote request';
    const isMine = lastSenderRole === viewerRole;

    return (
        <span className="flex items-center gap-1 min-w-0 flex-1 text-xs leading-snug">
            {isMine && (
                <CheckCheck
                    className={`w-3.5 h-3.5 shrink-0 ${
                        isReadByOther ? 'text-rose' : 'text-ink-muted/80'
                    }`}
                    strokeWidth={2}
                    aria-label={isReadByOther ? 'Read' : 'Sent'}
                />
            )}
            {attachmentCount > 0 && (
                <ImageIcon
                    className="w-3.5 h-3.5 text-ink-muted shrink-0"
                    strokeWidth={1.7}
                    aria-hidden="true"
                />
            )}
            <span
                className={`truncate ${
                    hasUnread ? 'text-ink-secondary font-medium' : 'text-ink-muted'
                }`}
            >
                {displayText}
            </span>
        </span>
    );
}
