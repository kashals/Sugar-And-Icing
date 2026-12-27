'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import NotificationInbox from '@/app/components/NotificationInbox';
import InboxLoginRequired from './_components/InboxLoginRequired';

export default function InboxPage() {
    const [userId, setUserId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const supabase = createClient();
        let active = true;
        async function checkUser() {
            const { data: { user } } = await supabase.auth.getUser();
            if (active) {
                setUserId(user?.id ?? null);
                setLoading(false);
            }
        }
        void checkUser();
        return () => { active = false; };
    }, []);

    if (loading) {
        return (
            <div className="min-h-screen pt-32 px-4 flex justify-center">
                <div className="w-8 h-8 border-2 border-sai-pink-dark border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!userId) {
        return <InboxLoginRequired />;
    }

    return (
        <div className="min-h-screen bg-sai-white flex flex-col items-center justify-start pb-36 lg:pt-28">
            <div className="sticky top-0 z-10 w-full bg-white/90 backdrop-blur-md border-b border-neutral-200 px-4 py-3 md:hidden flex items-center gap-2">
                <Link href="/profile" className="inline-flex items-center gap-2 text-sai-charcoal">
                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                    <span className="font-medium">Back</span>
                </Link>
            </div>

            <div className="w-full max-w-6xl px-4 pt-4 md:pt-0">
                <div className="mb-8 hidden md:block">
                    <h1 className="text-3xl font-bold text-sai-charcoal font-serif">Inbox</h1>
                    <p className="text-neutral-600 mt-2">Updates for your orders and store announcements.</p>
                </div>

                <div className="mb-6 md:hidden">
                    <h1 className="text-2xl font-bold text-sai-charcoal font-serif">Inbox</h1>
                </div>

                <NotificationInbox userId={userId} />
            </div>
        </div>
    );
}
