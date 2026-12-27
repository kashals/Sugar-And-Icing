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
            <div className="min-h-[70vh] bg-canvas flex items-center justify-center px-4">
                <div className="w-7 h-7 border-2 border-rose border-t-transparent rounded-full animate-spin" />
            </div>
        );
    }

    if (!userId) {
        return <InboxLoginRequired />;
    }

    return (
        <div className="min-h-screen bg-canvas flex flex-col items-center justify-start pb-28 lg:py-12">
            <div className="sticky top-0 z-10 w-full bg-surface/95 backdrop-blur-md border-b border-hairline px-5 h-14 md:hidden flex items-center gap-2">
                <Link href="/profile" className="inline-flex items-center gap-2 text-sm font-medium text-ink">
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Back</span>
                </Link>
            </div>

            <div className="w-full max-w-5xl px-5 sm:px-6 lg:px-8 pt-6 md:pt-0">
                <div className="mb-8 border-b border-hairline pb-5">
                    <h1 className="text-4xl font-medium text-ink font-serif">Inbox</h1>
                    <p className="text-sm text-ink-secondary mt-1.5">Order status updates and studio announcements.</p>
                </div>

                <NotificationInbox userId={userId} />
            </div>
        </div>
    );
}
