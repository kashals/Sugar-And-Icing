import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminSession } from '@/lib/auth/requireAdmin';
import { isSameOrigin } from '@/lib/security/origin';
import { createAdminClient } from '@/lib/supabase/admin';
import { productDraftPayloadSchema, uuidSchema } from '@/lib/validations';
import { sanitizeDraftPayload } from '@/lib/product-media';
import type { Json } from '@/types/supabase';

const requestSchema = z.object({
    draftId: uuidSchema.nullable().optional(),
    payload: productDraftPayloadSchema,
});

export async function POST(req: NextRequest) {
    if (!isSameOrigin(req)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const auth = await getAdminSession();
    if (auth.status !== 'ok') {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
    }

    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
        return NextResponse.json({ error: 'Invalid draft payload' }, { status: 400 });
    }

    const sanitized = sanitizeDraftPayload(parsed.data.payload);
    if (sanitized.error || !sanitized.data) {
        return NextResponse.json({ error: sanitized.error ?? 'Invalid draft payload' }, { status: 400 });
    }

    const title = sanitized.data.name || 'Untitled product';
    const now = new Date().toISOString();
    const admin = createAdminClient();

    if (!parsed.data.draftId) {
        const { count: draftCount, error: countError } = await admin
            .from('product_drafts')
            .select('id', { count: 'exact', head: true })
            .eq('created_by', auth.session.userId);

        if (countError) {
            return NextResponse.json({ error: 'Unable to save draft' }, { status: 500 });
        }
        if ((draftCount ?? 0) >= 20) {
            return NextResponse.json(
                { error: 'Draft limit reached (20). Delete an older draft first.' },
                { status: 409 }
            );
        }
    }

    if (parsed.data.draftId) {
        const { data, error } = await admin
            .from('product_drafts')
            .update({
                title,
                payload: sanitized.data as unknown as NonNullable<Json>,
                updated_at: now,
            })
            .eq('id', parsed.data.draftId)
            .eq('created_by', auth.session.userId)
            .select('id, updated_at')
            .maybeSingle();

        if (error) {
            return NextResponse.json({ error: 'Unable to save draft' }, { status: 500 });
        }
        if (!data) {
            return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
        }

        return NextResponse.json({ id: data.id, updatedAt: data.updated_at });
    }

    const { data, error } = await admin
        .from('product_drafts')
        .insert({
            created_by: auth.session.userId,
            title,
            payload: sanitized.data as unknown as NonNullable<Json>,
            updated_at: now,
        })
        .select('id, updated_at')
        .single();

    if (error || !data) {
        return NextResponse.json({ error: 'Unable to save draft' }, { status: 500 });
    }

    return NextResponse.json({ id: data.id, updatedAt: data.updated_at });
}
