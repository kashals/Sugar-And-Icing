'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { uuidSchema } from '@/lib/validations';
import MobileTopBar from '@/app/components/MobileTopBar';
import InboxLoginRequired from '@/app/inbox/_components/InboxLoginRequired';
import { CustomerMessagesClient } from './_components/CustomerMessagesClient';

function MessagesContent() {
    const searchParams = useSearchParams();
    const rawChat = searchParams.get('chat');
    const parsedChat = rawChat ? uuidSchema.safeParse(rawChat) : null;
    const initialChat = parsedChat?.success ? parsedChat.data : null;

    const [userId, setUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const supabase = createClient();
        let active = true;
        async function checkUser() {
            const {
                data: { user },
            } = await supabase.auth.getUser();
            if (active) {
                setUserId(user?.id ?? null);
                setLoading(false);
            }
        }
        void checkUser();
        return () => {
            active = false;
        };
    }, []);

    if (loading) {
        return (
            <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-4">
                <div className="w-7 h-7 border-2 border-rose border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!userId) {
        return (
            <InboxLoginRequired
                variant="messages"
                redirectPath={initialChat ? `/messages?chat=${encodeURIComponent(initialChat)}` : '/messages'}
            />
        );
    }

    return (
        <div className="bg-surface h-[100dvh] lg:h-[calc(100dvh-64px)] w-full flex flex-col overflow-hidden">
            <div className="w-full lg:hidden shrink-0">
                <MobileTopBar title="Messages" backHref="/" />
            </div>

            <CustomerMessagesClient userId={userId} initialChatId={initialChat} />
        </div>
    );
}

export default function MessagesPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-4">
                    <div className="w-7 h-7 border-2 border-rose border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <MessagesContent />
        </Suspense>
    );
}
