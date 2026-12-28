import type { createAdminClient } from '@/lib/supabase/admin';

export const CHAT_BUCKET = 'chat-attachments';
const SIGNED_URL_TTL_SECONDS = 900;

export type DetectedImageFormat = {
    ext: 'jpg' | 'png' | 'webp' | 'avif';
    mime: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
};

export function detectImageFormatFromBytes(bytes: Uint8Array): DetectedImageFormat | null {
    if (bytes.length < 12) return null;

    if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
        return { ext: 'jpg', mime: 'image/jpeg' };
    }

    if (
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47 &&
        bytes[4] === 0x0d &&
        bytes[5] === 0x0a &&
        bytes[6] === 0x1a &&
        bytes[7] === 0x0a
    ) {
        return { ext: 'png', mime: 'image/png' };
    }

    if (
        bytes[0] === 0x52 &&
        bytes[1] === 0x49 &&
        bytes[2] === 0x46 &&
        bytes[3] === 0x46 &&
        bytes[8] === 0x57 &&
        bytes[9] === 0x45 &&
        bytes[10] === 0x42 &&
        bytes[11] === 0x50
    ) {
        return { ext: 'webp', mime: 'image/webp' };
    }

    if (
        bytes[4] === 0x66 &&
        bytes[5] === 0x74 &&
        bytes[6] === 0x79 &&
        bytes[7] === 0x70
    ) {
        const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
        if (brand === 'avif' || brand === 'avis' || brand === 'mif1') {
            return { ext: 'avif', mime: 'image/avif' };
        }
    }

    return null;
}

const ATTACHMENT_KEY_PATTERN = /^[a-zA-Z0-9_-]+\.(jpg|png|webp|avif)$/i;

export function isValidChatAttachmentPath(path: string, conversationId: string): boolean {
    if (!path || path.includes('..') || path.includes('\\') || path.includes('\0')) {
        return false;
    }
    const prefix = `${conversationId}/`;
    if (!path.startsWith(prefix)) return false;
    const filename = path.slice(prefix.length);
    if (filename.includes('/')) return false;
    return ATTACHMENT_KEY_PATTERN.test(filename);
}

export async function signChatAttachmentPaths(
    admin: ReturnType<typeof createAdminClient>,
    paths: string[]
): Promise<Record<string, string>> {
    const uniquePaths = Array.from(new Set(paths.filter(Boolean)));
    if (uniquePaths.length === 0) return {};

    const { data, error } = await admin.storage
        .from(CHAT_BUCKET)
        .createSignedUrls(uniquePaths, SIGNED_URL_TTL_SECONDS);

    if (error || !data) {
        console.error('Failed to sign chat attachment URLs:', error?.message);
        return {};
    }

    const result: Record<string, string> = {};
    for (const entry of data) {
        if (entry.path && entry.signedUrl) {
            result[entry.path] = entry.signedUrl;
        }
    }
    return result;
}
