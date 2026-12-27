import { useState } from 'react';
import AvatarUpload from '@/app/components/AvatarUpload';
import AddressManager from '@/app/components/AddressManager';
import OccasionsManager from '@/app/components/OccasionsManager';
import { Check, AlertCircle } from 'lucide-react';
import { FormData, Status } from '@/hooks/useProfile';
import { UserProfile, Address, SpecialOccasion } from '@/lib/services/authService';
import { User } from '@supabase/supabase-js';

interface EditProfileViewProps {
    user: User | null;
    profile: UserProfile | null;
    formData: FormData;
    setFormData: (data: FormData) => void;
    setProfile: (profile: UserProfile | null) => void;
    isUpdating: boolean;
    status: Status | null;
    handleUpdateProfile: (e: React.FormEvent) => Promise<void>;
    handleReset: () => void;
    addresses: Address[];
    occasions: SpecialOccasion[];
    initializeProfile: () => Promise<void>;
}

export default function EditProfileView({
    user,
    profile,
    formData,
    setFormData,
    setProfile,
    isUpdating,
    status,
    handleUpdateProfile,
    handleReset,
    addresses,
    occasions,
    initializeProfile
}: EditProfileViewProps) {
    const [nowMs] = useState(() => Date.now());
    const usernameLocked = profile?.last_username_change
        ? nowMs - new Date(profile.last_username_change).getTime() < 14 * 24 * 60 * 60 * 1000
        : false;

    const inputClass =
        'w-full h-11 px-3.5 rounded-[10px] border border-border-strong bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:bg-subtle disabled:text-ink-muted transition-colors';

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-hairline lg:col-span-2">
                <h2 className="font-serif text-3xl font-medium text-ink mb-6">Personal details</h2>

                {status && (
                    <div
                        role={status.type === 'success' ? 'status' : 'alert'}
                        className={`mb-6 p-3.5 rounded-[10px] flex items-center gap-2.5 text-sm border ${
                            status.type === 'success'
                                ? 'bg-[#EDF7F1] text-[#15633B] border-[#C5E5D2]'
                                : 'bg-[#FDF1F0] text-[#9A2C20] border-[#F0CBC6]'
                        }`}
                    >
                        {status.type === 'success' ? (
                            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        ) : (
                            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                        )}
                        <p className="font-medium">{status.message}</p>
                    </div>
                )}

                <div className="mb-8 pb-8 border-b border-hairline flex justify-center">
                    <AvatarUpload
                        userId={user?.id || ''}
                        currentAvatarUrl={profile?.avatar_url || null}
                        onAvatarUpdate={(newUrl) => {
                            if (profile) {
                                setProfile({ ...profile, avatar_url: newUrl });
                            }
                        }}
                    />
                </div>

                <form onSubmit={handleUpdateProfile} className="space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div>
                            <label htmlFor="profile-username" className="block text-sm font-medium text-ink mb-1.5">Username</label>
                            <input
                                id="profile-username"
                                type="text"
                                value={formData.username || ''}
                                onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                                className={inputClass}
                                placeholder="Enter username"
                                disabled={usernameLocked}
                            />
                            {usernameLocked && (
                                <p className="text-xs text-ink-muted mt-1.5">Username can be changed once every 14 days.</p>
                            )}
                        </div>
                        <div>
                            <label htmlFor="profile-first-name" className="block text-sm font-medium text-ink mb-1.5">First name</label>
                            <input
                                id="profile-first-name"
                                type="text"
                                value={formData.first_name}
                                onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                                className={inputClass}
                                placeholder="First name"
                            />
                        </div>
                        <div>
                            <label htmlFor="profile-last-name" className="block text-sm font-medium text-ink mb-1.5">Last name</label>
                            <input
                                id="profile-last-name"
                                type="text"
                                value={formData.last_name}
                                onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                                className={inputClass}
                                placeholder="Last name"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                        <div>
                            <label htmlFor="profile-phone" className="block text-sm font-medium text-ink mb-1.5">Phone number</label>
                            <input
                                id="profile-phone"
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                className={inputClass}
                                placeholder="+60 12-345 6789"
                            />
                        </div>
                        <div>
                            <label htmlFor="profile-dob" className="block text-sm font-medium text-ink mb-1.5">Date of birth</label>
                            <input
                                id="profile-dob"
                                type="date"
                                value={formData.dob}
                                onChange={(e) => setFormData({ ...formData, dob: e.target.value })}
                                className={inputClass}
                            />
                        </div>
                    </div>

                    <div>
                        <span className="block text-sm font-medium text-ink mb-2">Preferred contact method</span>
                        <div className="flex flex-wrap gap-5">
                            {['whatsapp', 'email', 'phone'].map((method) => (
                                <label key={method} className="flex items-center gap-2 cursor-pointer text-sm">
                                    <input
                                        type="radio"
                                        name="contact_method"
                                        value={method}
                                        checked={formData.preferred_contact_method === method}
                                        onChange={(e) => setFormData({ ...formData, preferred_contact_method: e.target.value })}
                                        className="accent-rose"
                                    />
                                    <span className="capitalize text-ink-secondary">{method}</span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="border-t border-hairline pt-6 flex gap-3">
                        <button
                            type="button"
                            onClick={handleReset}
                            disabled={isUpdating}
                            className="min-h-[44px] px-4 py-2 border border-border-strong text-ink rounded-[10px] text-sm font-medium hover:bg-subtle transition-colors disabled:opacity-50"
                        >
                            Discard
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdating}
                            className="min-h-[44px] px-6 py-2 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2"
                        >
                            {isUpdating && <span className="w-3.5 h-3.5 border-2 border-surface/30 border-t-surface rounded-full animate-spin" />}
                            {isUpdating ? 'Saving…' : 'Save details'}
                        </button>
                    </div>
                </form>
            </div>

            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-hairline flex flex-col">
                <AddressManager
                    addresses={addresses.map((a) => ({ ...a, address_line2: a.address_line2 ?? null, is_default: Boolean(a.is_default) }))}
                    onUpdate={initializeProfile}
                    userId={user?.id || ''}
                />
            </div>

            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-hairline flex flex-col">
                <OccasionsManager
                    occasions={occasions.map((o) => ({ ...o, type: o.type || 'Other', reminder_enabled: Boolean(o.reminder_enabled) }))}
                    onUpdate={initializeProfile}
                    userId={user?.id || ''}
                />
            </div>

            <div className="bg-surface rounded-2xl p-6 sm:p-8 border border-hairline lg:col-span-2">
                <h2 className="font-serif text-3xl font-medium text-ink mb-6">Sweet preferences</h2>

                <form onSubmit={handleUpdateProfile} className="space-y-6">
                    <div>
                        <span className="block text-sm font-medium text-ink mb-2.5">Favorite flavor</span>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { label: 'Vanilla', value: 'Vanilla' },
                                { label: 'Chocolate', value: 'Chocolate' },
                                { label: 'Butterscotch', value: 'Butterscotch' },
                                { label: 'Pineapple', value: 'Pineapple' },
                                { label: 'Strawberry', value: 'Strawberry' },
                                { label: 'Red Velvet (Prem)', value: 'Red Velvet' },
                            ].map((flavor) => {
                                const isSelected = formData.favorite_flavors[0] === flavor.value;
                                return (
                                    <label
                                        key={flavor.value}
                                        className={`min-h-[40px] px-4 py-2 rounded-[10px] border cursor-pointer transition-colors text-sm font-medium inline-flex items-center justify-center ${
                                            isSelected
                                                ? 'bg-ink text-canvas border-ink'
                                                : 'bg-canvas text-ink-secondary border-hairline hover:border-border-strong hover:text-ink'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            name="favorite_flavor"
                                            value={flavor.value}
                                            checked={isSelected}
                                            onChange={() => {
                                                setFormData({
                                                    ...formData,
                                                    favorite_flavors: isSelected ? [] : [flavor.value],
                                                });
                                            }}
                                            className="sr-only"
                                        />
                                        {flavor.label}
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <span className="block text-sm font-medium text-ink mb-2.5">Favorite frosting</span>
                        <div className="flex flex-wrap gap-2">
                            {[
                                { label: 'Vanilla Frosting', value: 'Vanilla Frosting' },
                                { label: 'Chocolate Frosting', value: 'Chocolate Frosting' },
                                { label: 'Whipped Ganache', value: 'Whipped Ganache' },
                                { label: 'Belgian Choc (Prem)', value: 'Belgian Chocolate' },
                                { label: 'Rasmalai (Prem)', value: 'Rasmalai Topping' },
                                { label: 'Gulab Jamun (Prem)', value: 'Gulab Jamun Topping' },
                            ].map((frosting) => {
                                const isSelected = formData.favorite_frosting === frosting.value;
                                return (
                                    <label
                                        key={frosting.value}
                                        className={`min-h-[40px] px-4 py-2 rounded-[10px] border cursor-pointer transition-colors text-sm font-medium inline-flex items-center justify-center ${
                                            isSelected
                                                ? 'bg-blush text-rose border-rose'
                                                : 'bg-canvas text-ink-secondary border-hairline hover:border-border-strong hover:text-ink'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            name="favorite_frosting"
                                            value={frosting.value}
                                            checked={isSelected}
                                            onChange={() => {
                                                setFormData({
                                                    ...formData,
                                                    favorite_frosting: isSelected ? '' : frosting.value,
                                                });
                                            }}
                                            className="sr-only"
                                        />
                                        {frosting.label}
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    <div>
                        <span className="block text-sm font-medium text-ink mb-2.5">Dietary restrictions</span>
                        <div className="flex flex-wrap gap-2">
                            {['Eggless', 'Nutless', 'Vegan', 'Dairy-Free'].map((diet) => {
                                const isSelected = formData.dietary_restrictions.includes(diet);
                                return (
                                    <label
                                        key={diet}
                                        className={`min-h-[40px] px-4 py-2 rounded-[10px] border cursor-pointer transition-colors text-sm font-medium inline-flex items-center justify-center ${
                                            isSelected
                                                ? 'bg-rose text-surface border-rose'
                                                : 'bg-canvas text-ink-secondary border-hairline hover:border-border-strong hover:text-ink'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            className="sr-only"
                                            checked={isSelected}
                                            onChange={(e) => {
                                                const newDiet = e.target.checked
                                                    ? [...formData.dietary_restrictions, diet]
                                                    : formData.dietary_restrictions.filter((d) => d !== diet);
                                                setFormData({ ...formData, dietary_restrictions: newDiet });
                                            }}
                                        />
                                        {diet}
                                    </label>
                                );
                            })}
                        </div>
                    </div>

                    <div className="border-t border-hairline pt-6 flex gap-3">
                        <button
                            type="button"
                            onClick={handleReset}
                            disabled={isUpdating}
                            className="min-h-[44px] px-4 py-2 border border-border-strong text-ink rounded-[10px] text-sm font-medium hover:bg-subtle transition-colors disabled:opacity-50"
                        >
                            Discard
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdating}
                            className="min-h-[44px] px-6 py-2 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors disabled:opacity-50"
                        >
                            {isUpdating ? 'Saving…' : 'Save preferences'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}