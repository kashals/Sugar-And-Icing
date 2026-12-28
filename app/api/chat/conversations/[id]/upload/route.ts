import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { resolveChatViewer } from '@/lib/auth/resolveChatViewer';
import { isSameOrigin } from '@/lib/security/origin';
import { checkRateLimit } from '@/lib/ratelimit';
import { CHAT_LIMITS } from '@/lib/input-guards';
import { CHAT_BUCKET, detectImageFormatFromBytes } from '@/lib/chat-media';
import { verifyConversationAccess } from '@/lib/services/chatService';
import { uuidSchema } from '@/lib/validations';

export async function POST(
    request: Request,
    props: { params: Promise<{ id: string }> }
) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const params = await props.params;
        const parsedId = uuidSchema.safeParse(params.id);
        if (!parsedId.success) {
            return NextResponse.json({ error: 'Invalid conversation identifier.' }, { status: 400 });
        }

        const viewer = await resolveChatViewer();
        if (!viewer) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const uploadAllowed = await checkRateLimit('chatUpload', viewer.userId);
        if (!uploadAllowed) {
            return NextResponse.json(
                { error: 'Too many photos uploaded. Please wait a moment and try again.' },
                { status: 429 }
            );
        }

        const contentLengthHeader = request.headers.get('content-length');
        if (contentLengthHeader) {
            const contentLength = Number(contentLengthHeader);
            if (
                Number.isFinite(contentLength) &&
                contentLength > CHAT_LIMITS.MAX_ATTACHMENT_BYTES + 65_536
            ) {
                return NextResponse.json({ error: 'Photo must be smaller than 5 MB.' }, { status: 413 });
            }
        }

        const admin = createAdminClient();
        const convo = await verifyConversationAccess(
            admin,
            parsedId.data,
            viewer.userId,
            viewer.role
        );
        if (!convo) {
            return NextResponse.json({ error: 'Conversation not found.' }, { status: 404 });
        }
        if (convo.status === 'closed') {
            return NextResponse.json({ error: 'This conversation is closed.' }, { status: 409 });
        }

        const formData = await request.formData().catch(() => null);

        const file = formData?.get('file');
        if (!(file instanceof File)) {
            return NextResponse.json({ error: 'Please select an image file.' }, { status: 400 });
        }

        if (file.size <= 0 || file.size > CHAT_LIMITS.MAX_ATTACHMENT_BYTES) {
            return NextResponse.json({ error: 'Photo must be smaller than 5 MB.' }, { status: 400 });
        }

        const arrayBuffer = await file.arrayBuffer();
        const bytes = new Uint8Array(arrayBuffer);
        const detected = detectImageFormatFromBytes(bytes);

        if (!detected) {
            return NextResponse.json(
                { error: 'Unsupported file. Please upload a JPG, PNG, WebP, or AVIF image.' },
                { status: 400 }
            );
        }

        const fileName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${detected.ext}`;
        const storagePath = `${convo.id}/${fileName}`;

        const { error: uploadError } = await admin.storage
            .from(CHAT_BUCKET)
            .upload(storagePath, bytes, {
                contentType: detected.mime,
                cacheControl: '3600',
                upsert: false,
            });

        if (uploadError) {
            console.error('Chat photo upload failed:', uploadError.message);
            return NextResponse.json({ error: 'Unable to upload photo right now.' }, { status: 500 });
        }

        const { data: signed } = await admin.storage
            .from(CHAT_BUCKET)
            .createSignedUrl(storagePath, 900);

        return NextResponse.json(
            {
                path: storagePath,
                signedUrl: signed?.signedUrl ?? null,
            },
            { status: 201 }
        );
    } catch (error) {
        console.error(
            'POST /api/chat/conversations/[id]/upload error:',
            error instanceof Error ? error.message : 'unknown'
        );
        return NextResponse.json({ error: 'Unable to upload photo.' }, { status: 500 });
    }
}
