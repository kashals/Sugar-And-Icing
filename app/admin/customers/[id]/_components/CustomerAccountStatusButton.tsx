'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { UserCheck, UserX } from 'lucide-react';
import AlertModal from '@/app/components/AlertModal';
import { buttonClass } from '@/app/components/ui/Button';
import { useToast } from '@/app/components/ui/ToastProvider';
import { setCustomerActiveState } from '../../_actions';

interface CustomerAccountStatusButtonProps {
    customerId: string;
    customerName: string;
    initialDeactivated: boolean;
    activeOrderCount: number;
}

export function CustomerAccountStatusButton({
    customerId,
    customerName,
    initialDeactivated,
    activeOrderCount,
}: CustomerAccountStatusButtonProps) {
    const router = useRouter();
    const toast = useToast();
    const [isDeactivated, setIsDeactivated] = useState(initialDeactivated);
    const [confirmOpen, setConfirmOpen] = useState(false);

    const runChange = async (nextActive: boolean, allowUndo: boolean) => {
        const res = await setCustomerActiveState(customerId, nextActive);
        if (res.error) {
            toast.error(res.error);
            return;
        }
        setIsDeactivated(!nextActive);
        router.refresh();
        toast.success(
            nextActive ? `Reactivated ${customerName}.` : `Deactivated ${customerName}.`,
            {
                action: allowUndo
                    ? {
                          label: 'Undo',
                          onClick: async () => {
                              await runChange(!nextActive, false);
                          },
                      }
                    : undefined,
            }
        );
    };

    const handleTrigger = () => {
        if (!isDeactivated && activeOrderCount > 0) {
            toast.error(
                `${customerName} has ${activeOrderCount} active order${activeOrderCount === 1 ? '' : 's'} and cannot be deactivated yet.`
            );
            return;
        }
        setConfirmOpen(true);
    };

    return (
        <>
            <button
                type="button"
                onClick={handleTrigger}
                className={buttonClass({
                    variant: 'secondary',
                    size: 'md',
                    className: isDeactivated
                        ? 'text-[#15633B] border-[#C5E5D2] hover:bg-[#EDF7F1]'
                        : activeOrderCount > 0
                          ? 'opacity-50'
                          : 'text-[#9A2C20] border-[#F0CBC6] hover:bg-[#FDF1F0]',
                })}
            >
                {isDeactivated ? (
                    <>
                        <UserCheck className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        Reactivate
                    </>
                ) : (
                    <>
                        <UserX className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        Deactivate
                    </>
                )}
            </button>

            <AlertModal
                isOpen={confirmOpen}
                onClose={() => setConfirmOpen(false)}
                title={isDeactivated ? 'Reactivate customer' : 'Deactivate customer'}
                message={
                    isDeactivated
                        ? `Restore sign-in access for ${customerName}?`
                        : `Suspend sign-in access for ${customerName}? Their profile and order history remain preserved.`
                }
                type={isDeactivated ? 'confirm' : 'delete'}
                confirmText={isDeactivated ? 'Reactivate' : 'Deactivate'}
                onConfirm={async () => {
                    setConfirmOpen(false);
                    await runChange(isDeactivated, true);
                    return true;
                }}
            />
        </>
    );
}
