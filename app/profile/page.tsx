'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import RateOrderModal from '@/app/components/RateOrderModal';
import { useProfile } from '@/hooks/useProfile';
import ProfileSkeleton from '@/app/components/ProfileSkeleton';
import MobileTopBar from '@/app/components/MobileTopBar';
import ProfileHeader from './_components/ProfileHeader';
import ProfileTabs from './_components/ProfileTabs';
import DashboardView from './_components/DashboardView';
import EditProfileView from './_components/EditProfileView';
import SettingsView from './_components/SettingsView';
import type { Order } from '@/types';

function ProfileContent() {
    const {
        isCheckingAuth,
        isLoadingData,
        user,
        profile,
        isUpdating,
        activeTab,
        addresses,
        occasions,
        recentlyViewed,
        orders,
        totalOrders,
        status,
        formData,
        setActiveTab,
        setFormData,
        setProfile,
        handleUpdateProfile,
        handleReset,
        handleSignOut,
        initializeProfile,
        router,
    } = useProfile();

    const searchParams = useSearchParams();
    const openRateId = searchParams?.get('openRate');
    const [openRateOrder, setOpenRateOrder] = useState<Order | null>(null);
    const [dismissedRateId, setDismissedRateId] = useState<string | null>(null);

    const activeRateOrder =
        openRateOrder ??
        (openRateId && dismissedRateId !== openRateId
            ? orders.find((o) => o.id === openRateId) ?? null
            : null);

    useEffect(() => {
        const handler = (e: Event) => {
            const customEvent = e as CustomEvent<Order>;
            if (customEvent.detail) setOpenRateOrder(customEvent.detail);
        };

        window.addEventListener('open-rate', handler);
        return () => window.removeEventListener('open-rate', handler);
    }, []);

    if (isCheckingAuth || isLoadingData || !user) {
        return <ProfileSkeleton />;
    }

    return (
        <div className="min-h-screen bg-canvas pb-32 lg:pb-14">
            <MobileTopBar title="Account" />
            <div className="pt-5 lg:pt-12">
            <ProfileHeader user={user} profile={profile} orders={orders} />

            <ProfileTabs activeTab={activeTab} setActiveTab={setActiveTab} />

            <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 py-8">
                {activeTab === 'dashboard' && (
                    <DashboardView
                        user={user}
                        profile={profile}
                        occasions={occasions}
                        recentlyViewed={recentlyViewed}
                        orders={orders}
                        totalOrders={totalOrders}
                        router={router}
                        setActiveTab={setActiveTab}
                    />
                )}

                {activeTab === 'edit-profile' && (
                    <EditProfileView
                        user={user}
                        profile={profile}
                        formData={formData}
                        setFormData={setFormData}
                        setProfile={setProfile}
                        isUpdating={isUpdating}
                        status={status}
                        handleUpdateProfile={handleUpdateProfile}
                        handleReset={handleReset}
                        addresses={addresses}
                        occasions={occasions}
                        initializeProfile={initializeProfile}
                    />
                )}

                {activeTab === 'settings' && (
                    <SettingsView
                        user={user}
                        formData={formData}
                        setFormData={setFormData}
                        handleSignOut={handleSignOut}
                    />
                )}
            </div>
            </div>

            {activeRateOrder && (
                <RateOrderModal
                    isOpen={true}
                    onClose={() => {
                        setOpenRateOrder(null);
                        if (openRateId) setDismissedRateId(openRateId);
                    }}
                    order={activeRateOrder}
                    userId={user.id}
                />
            )}
        </div>
    );
}

export default function ProfilePage() {
    return (
        <Suspense fallback={<ProfileSkeleton />}>
            <ProfileContent />
        </Suspense>
    );
}
