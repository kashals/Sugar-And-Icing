import { createClient } from '@/lib/supabase/server';
import { requireAdminPage } from '@/lib/auth/requireAdmin';
import { listAdminConversations } from '@/lib/services/chatService';
import { uuidSchema } from '@/lib/validations';
import { AdminMessagesClient } from './_components/AdminMessagesClient';

export const metadata = {
    title: 'Messages - Admin',
};

export default async function AdminMessagesPage({
    searchParams,
}: {
    searchParams: Promise<{ chat?: string }>;
}) {
    await requireAdminPage();
    const { chat } = await searchParams;
    const parsedChat = chat ? uuidSchema.safeParse(chat) : null;
    const initialChatId = parsedChat?.success ? parsedChat.data : null;
    const supabase = await createClient();

    const [convoRes, settingsRes] = await Promise.all([
        listAdminConversations(),
        supabase.from('store_settings').select('delivery_slots').eq('id', 1).maybeSingle(),
    ]);

    const deliverySlots =
        settingsRes.data?.delivery_slots && settingsRes.data.delivery_slots.length > 0
            ? settingsRes.data.delivery_slots
            : ['10:00 AM', '12:00 PM', '2:00 PM', '4:00 PM', '6:00 PM'];

    if (convoRes.error) {
        return (
            <div className="flex-1 p-6">
                <div className="p-4 rounded-xl bg-[#FDF1F0] border border-[#F0CBC6] text-sm text-[#9A2C20]">
                    {convoRes.error}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full w-full flex flex-col min-h-0">
            <AdminMessagesClient
                initialConversations={convoRes.data?.conversations ?? []}
                deliverySlots={deliverySlots}
                initialChatId={initialChatId}
            />
        </div>
    );
}
