import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/supabase';

const supabase = createClient();

type ProfileRow = Database['public']['Tables']['profiles']['Row'];
type AddressRow = Database['public']['Tables']['addresses']['Row'];
type OccasionRow = Database['public']['Tables']['special_occasions']['Row'];

export interface NotificationPreferences {
    order_updates: boolean;
    marketing: boolean;
    reminders: boolean;
}

export interface UserProfile extends Omit<ProfileRow, 'notification_preferences'> {
    notification_preferences: NotificationPreferences;
}

export type Address = AddressRow;

export type SpecialOccasion = OccasionRow;

export type EditableProfileUpdates = {
    first_name?: string | null;
    last_name?: string | null;
    username?: string | null;
    phone?: string | null;
    dob?: string | null;
    preferred_contact_method?: string | null;
    favorite_flavors?: string[] | null;
    favorite_frosting?: string | null;
    dietary_restrictions?: string[] | null;
    avatar_url?: string | null;
    default_address_id?: string | null;
    default_delivery_address?: string | null;
    notification_preferences?: NotificationPreferences;
};

function parseNotificationPrefs(raw: unknown): NotificationPreferences {
    const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    return {
        order_updates: typeof obj.order_updates === 'boolean' ? obj.order_updates : true,
        marketing: typeof obj.marketing === 'boolean' ? obj.marketing : false,
        reminders: typeof obj.reminders === 'boolean' ? obj.reminders : true,
    };
}

export async function validateSession() {
    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user) return null;
    return { user };
}

export async function fetchUserProfile(userId: string): Promise<UserProfile | null> {
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

    if (error) {
        if (error.code === 'PGRST116') {
            return null;
        }
        throw new Error('Failed to load profile.');
    }

    return {
        ...data,
        notification_preferences: parseNotificationPrefs(data.notification_preferences),
    } as UserProfile;
}

export async function fetchUserAddresses(userId: string): Promise<Address[]> {
    const { data, error } = await supabase
        .from('addresses')
        .select('*')
        .eq('user_id', userId)
        .order('is_default', { ascending: false });

    if (error) {
        throw new Error('Failed to load addresses.');
    }
    return data ?? [];
}

export async function fetchUserOccasions(userId: string): Promise<SpecialOccasion[]> {
    const { data, error } = await supabase
        .from('special_occasions')
        .select('*')
        .eq('user_id', userId)
        .order('date', { ascending: true });

    if (error) {
        throw new Error('Failed to load special occasions.');
    }
    return (data ?? []) as SpecialOccasion[];
}

export async function loadAllUserData(userId: string) {
    return Promise.all([
        fetchUserProfile(userId).catch(() => null),
        fetchUserAddresses(userId).catch(() => []),
        fetchUserOccasions(userId).catch(() => []),
    ]);
}

export async function updateUserProfile(userId: string, updates: EditableProfileUpdates): Promise<void> {
    const allowlistedPayload: Record<string, unknown> = {
        updated_at: new Date().toISOString(),
    };

    if (updates.first_name !== undefined) allowlistedPayload.first_name = updates.first_name;
    if (updates.last_name !== undefined) allowlistedPayload.last_name = updates.last_name;
    if (updates.phone !== undefined) allowlistedPayload.phone = updates.phone;
    if (updates.dob !== undefined) allowlistedPayload.dob = updates.dob;
    if (updates.preferred_contact_method !== undefined) {
        allowlistedPayload.preferred_contact_method = updates.preferred_contact_method;
    }
    if (updates.favorite_flavors !== undefined) allowlistedPayload.favorite_flavors = updates.favorite_flavors;
    if (updates.favorite_frosting !== undefined) allowlistedPayload.favorite_frosting = updates.favorite_frosting;
    if (updates.dietary_restrictions !== undefined) {
        allowlistedPayload.dietary_restrictions = updates.dietary_restrictions;
    }
    if (updates.avatar_url !== undefined) allowlistedPayload.avatar_url = updates.avatar_url;
    if (updates.default_address_id !== undefined) allowlistedPayload.default_address_id = updates.default_address_id;
    if (updates.default_delivery_address !== undefined) {
        allowlistedPayload.default_delivery_address = updates.default_delivery_address;
    }
    if (updates.notification_preferences !== undefined) {
        allowlistedPayload.notification_preferences = updates.notification_preferences;
    }

    if (updates.username !== undefined) {
        const { data: current } = await supabase
            .from('profiles')
            .select('username, last_username_change')
            .eq('id', userId)
            .maybeSingle();

        const currentUsername = (current as { username?: string | null; last_username_change?: string | null } | null)?.username;
        const lastChangeRaw = (current as { username?: string | null; last_username_change?: string | null } | null)?.last_username_change;

        if (updates.username !== currentUsername) {
            const now = Date.now();
            const lastChange = lastChangeRaw ? new Date(lastChangeRaw).getTime() : 0;
            const cooldownMs = 14 * 24 * 60 * 60 * 1000;

            if (lastChange && now - lastChange < cooldownMs) {
                throw new Error('Username can only be changed once every 14 days.');
            }
            allowlistedPayload.username = updates.username;
            allowlistedPayload.last_username_change = new Date().toISOString();
        }
    }

    const { error } = await supabase
        .from('profiles')
        .update(allowlistedPayload as Database['public']['Tables']['profiles']['Update'])
        .eq('id', userId);

    if (error) {
        if (error.code === '23505') {
            throw new Error('That username is already taken.');
        }
        throw new Error('Failed to update profile.');
    }
}

export async function signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error('Failed to sign out.');
}
