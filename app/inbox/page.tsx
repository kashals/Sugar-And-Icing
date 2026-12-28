'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import NotificationInbox from '@/app/components/NotificationInbox';
import MobileTopBar from '@/app/components/MobileTopBar';
import InboxLoginRequired from './_components/InboxLoginRequired';

function InboxContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const chatParam = searchParams.get('chat');
    const tabParam = searchParams.get('tab');
    const shouldRedirectToMessages = tabParam === 'messages' || Boolean(chatParam);

    const [userId, setUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (shouldRedirectToMessages) {
            router.replace(
                chatParam ? `/messages?chat=${encodeURIComponent(chatParam)}` : '/messages'
            );
            return;
        }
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
    }, [shouldRedirectToMessages, chatParam, router]);

    if (shouldRedirectToMessages || loading) {
        return (
            <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-4">
                <div className="w-7 h-7 border-2 border-rose border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!userId) {
        return <InboxLoginRequired />;
    }

    return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-start pb-32 lg:py-12">
            <div className="w-full lg:hidden">
                <MobileTopBar title="Inbox" backHref="/profile" />
            </div>

            <div className="w-full max-w-5xl px-4 sm:px-6 lg:px-8 pt-6 lg:pt-0 space-y-5">
                <div className="border-b border-hairline pb-5">
                    <h1 className="text-4xl font-semibold text-ink font-serif">Inbox</h1>
                    <p className="text-sm text-ink-secondary mt-1.5">
                        Order status updates, occasion reminders, and studio notices.
                    </p>
                </div>

                <NotificationInbox userId={userId} />
            </div>
        </div>
    );
}

export default function InboxPage() {
    return (
        <Suspense
            fallback={
                <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-4">
                    <div className="w-7 h-7 border-2 border-rose border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <InboxContent />
        </Suspense>
    );
}
