'use client';

import { motion, useReducedMotion } from 'framer-motion';
import { Tab } from '@/hooks/useProfile';
import { EASE_EDITORIAL } from '@/app/components/ui/MotionPrimitives';

interface ProfileTabsProps {
    activeTab: Tab;
    setActiveTab: (tab: Tab) => void;
}

const TABS: Array<{ id: Tab; label: string }> = [
    { id: 'dashboard', label: 'Overview' },
    { id: 'edit-profile', label: 'Profile details' },
    { id: 'settings', label: 'Settings' },
];

export default function ProfileTabs({ activeTab, setActiveTab }: ProfileTabsProps) {
    const prefersReduced = useReducedMotion();

    return (
        <div className="max-w-7xl mx-auto px-5 sm:px-6 lg:px-8 border-b border-hairline">
            <div role="tablist" aria-label="Account sections" className="flex gap-6 overflow-x-auto scrollbar-hide">
                {TABS.map((tab) => {
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveTab(tab.id)}
                            className={`relative pb-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                                isActive ? 'text-ink' : 'text-ink-muted hover:text-ink'
                            }`}
                        >
                            {tab.label}
                            {isActive && (
                                <motion.span
                                    layoutId="profile-tab-seal"
                                    transition={
                                        prefersReduced
                                            ? { duration: 0 }
                                            : { duration: 0.24, ease: EASE_EDITORIAL }
                                    }
                                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-rose rounded-full"
                                    aria-hidden="true"
                                />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
