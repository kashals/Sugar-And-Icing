import { createClient } from '@/lib/supabase/client';
import { detectImageFormatFromBytes } from '@/lib/chat-media';
import { updateUserProfile } from './authService';

const supabase = createClient();

export async function uploadAvatar(
    file: File,
    userId: string
): Promise<{ success: boolean; url?: string; error?: string }> {
    try {
        const MAX_SIZE = 5 * 1024 * 1024;
        if (file.size > MAX_SIZE) {
            return { success: false, error: 'File size too large. Maximum 5MB allowed.' };
        }

        const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        const detected = detectImageFormatFromBytes(headerBytes);
        if (!detected || (detected.mime !== 'image/jpeg' && detected.mime !== 'image/png' && detected.mime !== 'image/webp')) {
            return { success: false, error: 'Invalid image file. Only JPEG, PNG, and WebP are allowed.' };
        }

        const fileName = `${userId}/${Date.now()}.${detected.ext}`;

        const { data: oldFiles } = await supabase.storage
            .from('avatars')
            .list(userId);

        if (oldFiles && oldFiles.length > 0) {
            const filesToDelete = oldFiles.map((f) => `${userId}/${f.name}`);
            await supabase.storage
                .from('avatars')
                .remove(filesToDelete);
        }

        const { error: uploadError } = await supabase.storage
            .from('avatars')
            .upload(fileName, file, {
                cacheControl: '3600',
                contentType: detected.mime,
                upsert: false,
            });

        if (uploadError) {
            console.error('Upload error:', uploadError.message);
            return { success: false, error: 'Failed to upload avatar. Please try again.' };
        }

        const { data: { publicUrl } } = supabase.storage
            .from('avatars')
            .getPublicUrl(fileName);

        await updateUserProfile(userId, { avatar_url: publicUrl });

        return { success: true, url: publicUrl };
    } catch (error: unknown) {
        console.error('Error uploading avatar:', error instanceof Error ? error.message : 'unknown');
        return { success: false, error: 'Failed to upload avatar. Please try again.' };
    }
}

export async function deleteAvatar(userId: string): Promise<{ success: boolean; error?: string }> {
    try {
        const { data: files } = await supabase.storage
            .from('avatars')
            .list(userId);

        if (files && files.length > 0) {
            const filesToDelete = files.map((f) => `${userId}/${f.name}`);
            const { error } = await supabase.storage
                .from('avatars')
                .remove(filesToDelete);

            if (error) {
                return { success: false, error: 'Failed to delete avatar. Please try again.' };
            }
        }

        await updateUserProfile(userId, { avatar_url: null });

        return { success: true };
    } catch (error: unknown) {
        console.error('Error deleting avatar:', error instanceof Error ? error.message : 'unknown');
        return { success: false, error: 'Failed to delete avatar. Please try again.' };
    }
}