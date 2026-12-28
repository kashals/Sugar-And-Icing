import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { deleteAccountSchema } from '@/lib/validations';
import { TERMINAL_ORDER_STATUSES } from '@/lib/pricing';
import { isSameOrigin } from '@/lib/security/origin';
import { CHAT_BUCKET, isValidChatAttachmentPath } from '@/lib/chat-media';

export async function POST(request: NextRequest) {
    try {
        if (!isSameOrigin(request)) {
            return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
        }

        const supabase = await createClient();
        const { data: { user }, error: authError } = await supabase.auth.getUser();

        if (authError || !user) {
            return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
        }

        const rawBody: unknown = await request.json().catch(() => null);
        const parsed = deleteAccountSchema.safeParse(rawBody);

        if (!parsed.success) {
            return NextResponse.json({ error: 'Please type DELETE to confirm account deletion.' }, { status: 400 });
        }

        const admin = createAdminClient();

        const { data: profile, error: profileError } = await admin
            .from('profiles')
            .select('role')
            .eq('id', user.id)
            .maybeSingle();

        if (profileError) {
            console.error('Error verifying account role:', profileError.message);
            return NextResponse.json({ error: 'Unable to verify account permissions.' }, { status: 500 });
        }

        if (profile?.role === 'admin') {
            return NextResponse.json(
                { error: 'Administrator accounts cannot be self-deleted.' },
                { status: 403 }
            );
        }

        const { data: activeOrders, error: ordersError } = await admin
            .from('orders')
            .select('id, status')
            .eq('user_id', user.id)
            .not('status', 'in', `(${TERMINAL_ORDER_STATUSES.map((s) => `"${s}"`).join(',')})`);

        if (ordersError) {
            console.error('Error checking active orders:', ordersError.message);
            return NextResponse.json({ error: 'Unable to verify active orders.' }, { status: 500 });
        }

        if (activeOrders && activeOrders.length > 0) {
            return NextResponse.json(
                {
                    error: 'Cannot delete account with active orders.',
                    message: `You have ${activeOrders.length} active order(s). Wait until all orders are completed, cancelled, or refunded before deleting your account.`,
                },
                { status: 409 }
            );
        }

        const { error: anonymizeError } = await admin
            .from('orders')
            .update({
                user_id: null,
                delivery_address_snapshot: null,
                updated_at: new Date().toISOString(),
            })
            .eq('user_id', user.id);

        if (anonymizeError) {
            console.error('Error anonymizing completed orders:', anonymizeError.message);
            return NextResponse.json({ error: 'Unable to anonymize order history.' }, { status: 500 });
        }

        const { data: conversations } = await admin
            .from('chat_conversations')
            .select('id')
            .eq('customer_id', user.id);

        if (conversations && conversations.length > 0) {
            const convIds = conversations.map((c) => c.id);
            const { data: chatMessages } = await admin
                .from('chat_messages')
                .select('conversation_id, attachments')
                .in('conversation_id', convIds);

            const paths = new Set<string>();
            if (chatMessages && chatMessages.length > 0) {
                for (const msg of chatMessages) {
                    if (!Array.isArray(msg.attachments)) continue;
                    for (const entry of msg.attachments) {
                        const rawPath =
                            typeof entry === 'string'
                                ? entry
                                : entry && typeof entry === 'object' && 'path' in entry && typeof entry.path === 'string'
                                  ? entry.path
                                  : null;
                        if (rawPath && isValidChatAttachmentPath(rawPath, msg.conversation_id)) {
                            paths.add(rawPath);
                        }
                    }
                }
            }

            for (const convId of convIds) {
                let offset = 0;
                for (let page = 0; page < 20; page++) {
                    const { data: listed, error: listError } = await admin.storage
                        .from(CHAT_BUCKET)
                        .list(convId, { limit: 100, offset });
                    if (listError || !listed || listed.length === 0) break;
                    for (const item of listed) {
                        if (!item.name) continue;
                        const candidate = `${convId}/${item.name}`;
                        if (isValidChatAttachmentPath(candidate, convId)) {
                            paths.add(candidate);
                        }
                    }
                    if (listed.length < 100) break;
                    offset += listed.length;
                }
            }

            const pathList = Array.from(paths);
            for (let i = 0; i < pathList.length; i += 100) {
                const chunk = pathList.slice(i, i + 100);
                const { error: removeError } = await admin.storage
                    .from(CHAT_BUCKET)
                    .remove(chunk);
                if (removeError) {
                    console.warn('Chat attachment cleanup warning:', removeError.message);
                }
            }
        }

        await admin.from('cart_items').delete().eq('user_id', user.id);
        await admin.from('addresses').delete().eq('user_id', user.id);
        await admin.from('special_occasions').delete().eq('user_id', user.id);
        await admin.from('notifications').delete().eq('user_id', user.id);
        await admin.from('recently_viewed').delete().eq('user_id', user.id);
        await admin.from('profiles').delete().eq('id', user.id);

        await supabase.auth.signOut({ scope: 'global' });

        const { error: deleteUserError } = await admin.auth.admin.deleteUser(user.id);
        if (deleteUserError) {
            console.error('Error deleting auth user:', deleteUserError.message);
            return NextResponse.json({ error: 'Unable to complete account deletion.' }, { status: 500 });
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('Account deletion error:', error instanceof Error ? error.message : 'unknown');
        return NextResponse.json({ error: 'Unable to delete account.' }, { status: 500 });
    }
}
