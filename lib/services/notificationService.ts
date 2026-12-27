import { createClient } from '@/lib/supabase/client';
import type { SpecialOccasion } from './authService';

const supabase = createClient();
const checkedTodayKeys = new Set<string>();

export async function checkAndCreateOccasionReminders(userId: string, occasions: SpecialOccasion[]) {
    if (!userId || occasions.length === 0) return;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = `${userId}:${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;

    if (checkedTodayKeys.has(todayKey)) {
        return;
    }

    try {
        let createdAny = false;

        for (const occasion of occasions) {
            if (!occasion.reminder_enabled) continue;
            if (occasion.last_reminded_year === today.getFullYear()) continue;

            const [y, m, d] = occasion.date.split('-').map(Number);
            if (!y || !m || !d) continue;

            const targetDate = new Date(y, m - 1, d);
            if (occasion.type === 'Birthday' || occasion.type === 'Anniversary') {
                targetDate.setFullYear(today.getFullYear());
                if (targetDate < today) {
                    targetDate.setFullYear(today.getFullYear() + 1);
                }
            }

            const diffTime = targetDate.getTime() - today.getTime();
            const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (daysUntil >= 0 && daysUntil <= 7) {
                const { data: existing } = await supabase
                    .from('notifications')
                    .select('id')
                    .eq('user_id', userId)
                    .eq('type', 'system')
                    .ilike('message', `%${occasion.name}%`)
                    .gte('created_at', today.toISOString())
                    .lt('created_at', new Date(today.getTime() + 24 * 60 * 60 * 1000).toISOString())
                    .limit(1);

                if (!existing || existing.length === 0) {
                    let title = 'Upcoming occasion';
                    let message = `${occasion.name} is coming up in ${daysUntil} days. Place an order when you are ready.`;

                    if (daysUntil === 0) {
                        title = 'Occasion today';
                        message = `${occasion.name} is today. Place an order if you still need a bake.`;
                    } else if (daysUntil === 1) {
                        title = 'Occasion tomorrow';
                        message = `${occasion.name} is tomorrow. Contact the studio for urgent cake requests.`;
                    }

                    const { error } = await supabase
                        .from('notifications')
                        .insert([{
                            user_id: userId,
                            title,
                            message,
                            type: 'system',
                            read: false,
                        }]);

                    if (error) {
                        console.error('Error creating occasion reminder notification:', error.message);
                    } else {
                        await supabase
                            .from('special_occasions')
                            .update({ last_reminded_year: today.getFullYear() })
                            .eq('id', occasion.id);
                        createdAny = true;
                    }
                }
            }
        }

        checkedTodayKeys.add(todayKey);

        if (createdAny && typeof window !== 'undefined') {
            window.dispatchEvent(new Event('notifications-updated'));
        }
    } catch (error) {
        console.error('Error checking occasion reminders:', error instanceof Error ? error.message : 'unknown');
    }
}
