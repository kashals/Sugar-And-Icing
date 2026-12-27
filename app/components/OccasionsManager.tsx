'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import {
    Trash2,
    Calendar,
    Plus,
    Bell,
    Pencil,
    Cake,
    Heart,
    GraduationCap,
    ChevronDown,
    Check,
    type LucideIcon,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import ToggleSwitch from '@/components/ui/toggle-switch';
import { buttonClass } from '@/app/components/ui/Button';
import AlertModal from './AlertModal';

interface SpecialOccasion {
    id: string;
    name: string;
    date: string;
    type: string;
    reminder_enabled: boolean;
}

interface OccasionsManagerProps {
    occasions: SpecialOccasion[];
    onUpdate: () => void;
    userId: string;
}

const OCCASION_TYPES: Array<{ value: string; label: string; icon: LucideIcon }> = [
    { value: 'Birthday', label: 'Birthday', icon: Cake },
    { value: 'Anniversary', label: 'Anniversary', icon: Heart },
    { value: 'Graduation', label: 'Graduation', icon: GraduationCap },
    { value: 'Other', label: 'Other', icon: Calendar },
];

function getOccasionIcon(type: string): LucideIcon {
    return OCCASION_TYPES.find((item) => item.value === type)?.icon ?? Calendar;
}

function parseLocalDate(raw: string): Date | null {
    const parts = raw.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day);
    if (Number.isNaN(date.getTime())) return null;
    return date;
}

function getOccasionSchedule(dateStr: string, type: string) {
    const parsed = parseLocalDate(dateStr);
    if (!parsed) {
        return { monthShort: '---', dayNum: '--', fullLabel: dateStr, countdown: null };
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const nextDate = new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    if (type === 'Birthday' || type === 'Anniversary') {
        nextDate.setFullYear(today.getFullYear());
        if (nextDate < today) {
            nextDate.setFullYear(today.getFullYear() + 1);
        }
    }

    const diffDays = Math.round((nextDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    let countdown: string | null = null;
    if (diffDays === 0) countdown = 'Today';
    else if (diffDays === 1) countdown = 'Tomorrow';
    else if (diffDays > 1) countdown = `In ${diffDays} days`;

    return {
        monthShort: parsed.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
        dayNum: String(parsed.getDate()).padStart(2, '0'),
        fullLabel: parsed.toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
        countdown,
    };
}

export default function OccasionsManager({ occasions, onUpdate, userId }: OccasionsManagerProps) {
    const supabase = createClient();
    const [isAdding, setIsAdding] = useState(false);
    const formRef = useRef<HTMLDivElement>(null);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        name: '',
        date: '',
        type: 'Birthday',
        reminder_enabled: true,
    });

    const [alertConfig, setAlertConfig] = useState<{
        isOpen: boolean;
        title: string;
        message: string;
        type: 'info' | 'error' | 'success' | 'confirm' | 'delete';
        onConfirm?: () => void;
        confirmText?: string;
    }>({
        isOpen: false,
        title: '',
        message: '',
        type: 'info',
    });

    const showAlert = (title: string, message: string, type: 'info' | 'error' | 'success' = 'info') => {
        setAlertConfig({ isOpen: true, title, message, type });
    };

    const showConfirm = (
        title: string,
        message: string,
        onConfirm: () => void,
        type: 'confirm' | 'delete' = 'confirm'
    ) => {
        setAlertConfig({
            isOpen: true,
            title,
            message,
            type,
            onConfirm,
            confirmText: type === 'delete' ? 'Delete' : 'Confirm',
        });
    };

    const resetForm = () => {
        setFormData({
            name: '',
            date: '',
            type: 'Birthday',
            reminder_enabled: true,
        });
        setEditingId(null);
        setIsAdding(false);
    };

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        try {
            let error;

            if (editingId) {
                const { error: updateError } = await supabase
                    .from('special_occasions')
                    .update({ ...formData })
                    .eq('id', editingId)
                    .eq('user_id', userId);
                error = updateError;
            } else {
                const { error: insertError } = await supabase
                    .from('special_occasions')
                    .insert([{ user_id: userId, ...formData }]);
                error = insertError;
            }

            if (error) throw error;

            resetForm();
            onUpdate();
        } catch (error) {
            console.error('Error saving occasion:', error);
            showAlert('Error', 'Failed to save occasion.', 'error');
        } finally {
            setLoading(false);
        }
    }

    function handleEdit(occ: SpecialOccasion) {
        setFormData({
            name: occ.name,
            date: occ.date,
            type: occ.type,
            reminder_enabled: occ.reminder_enabled,
        });
        setEditingId(occ.id);
        setIsAdding(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }

    async function handleDelete(id: string) {
        showConfirm(
            'Delete occasion?',
            'This removes the saved date and any upcoming reminder for it.',
            async () => {
                try {
                    const { error } = await supabase
                        .from('special_occasions')
                        .delete()
                        .eq('id', id)
                        .eq('user_id', userId);

                    if (error) throw error;
                    onUpdate();
                    showAlert('Deleted', 'Occasion removed.', 'success');
                } catch (error) {
                    console.error('Error deleting occasion:', error);
                    showAlert('Error', 'Failed to delete occasion.', 'error');
                }
            },
            'delete'
        );
    }

    const SelectedTypeIcon = getOccasionIcon(formData.type);

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-xl font-semibold text-ink">Special occasions</h3>
                <button
                    type="button"
                    onClick={() => {
                        if (isAdding && !editingId) {
                            resetForm();
                        } else {
                            setEditingId(null);
                            setFormData({
                                name: '',
                                date: '',
                                type: 'Birthday',
                                reminder_enabled: true,
                            });
                            setIsAdding(true);
                        }
                    }}
                    className={buttonClass({ variant: 'soft', size: 'sm' })}
                >
                    <Plus className="w-3.5 h-3.5" strokeWidth={1.8} aria-hidden="true" />
                    Add new
                </button>
            </div>

            <div className="grid gap-3">
                {occasions.map((occ) => {
                    const TypeIcon = getOccasionIcon(occ.type);
                    const schedule = getOccasionSchedule(occ.date, occ.type);
                    return (
                        <div
                            key={occ.id}
                            className="p-3.5 rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-soft)] hover:border-border-strong flex items-center justify-between gap-3 transition-colors"
                        >
                            <div className="flex items-center gap-3.5 flex-1 min-w-0">
                                <div className="w-12 h-12 rounded-xl bg-blush border border-blush-border flex flex-col items-center justify-center shrink-0">
                                    <span className="text-[10px] font-semibold tracking-wider text-rose leading-none">
                                        {schedule.monthShort}
                                    </span>
                                    <span className="text-base font-semibold text-ink leading-tight tabular-nums mt-0.5">
                                        {schedule.dayNum}
                                    </span>
                                </div>

                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <span className="font-medium text-ink text-sm truncate">{occ.name}</span>
                                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-subtle text-[11px] font-medium text-ink-secondary whitespace-nowrap shrink-0">
                                            <TypeIcon className="w-3 h-3 text-ink-muted" strokeWidth={1.7} aria-hidden="true" />
                                            {occ.type}
                                        </span>
                                    </div>
                                    <div className="flex items-center gap-2 flex-wrap mt-1">
                                        <span className="text-xs text-ink-muted">{schedule.fullLabel}</span>
                                        {schedule.countdown && (
                                            <span className="text-[11px] font-medium text-rose bg-blush/80 border border-blush-border/80 px-1.5 py-0.5 rounded-md tabular-nums">
                                                {schedule.countdown}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                                {occ.reminder_enabled && (
                                    <span
                                        className="w-7 h-7 rounded-lg bg-blush/60 flex items-center justify-center text-rose mr-0.5"
                                        title="Reminder enabled"
                                    >
                                        <Bell className="w-3.5 h-3.5" strokeWidth={1.7} aria-label="Reminder enabled" />
                                    </span>
                                )}
                                <button
                                    type="button"
                                    aria-label="Edit occasion"
                                    onClick={() => handleEdit(occ)}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                                >
                                    <Pencil className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Delete occasion"
                                    onClick={() => void handleDelete(occ.id)}
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] transition-colors"
                                >
                                    <Trash2 className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                </button>
                            </div>
                        </div>
                    );
                })}

                {occasions.length === 0 && !isAdding && (
                    <div className="text-center py-8 px-4 text-sm text-ink-muted bg-canvas rounded-2xl border border-hairline">
                        No occasions saved yet. Add a birthday or anniversary for cake reminders.
                    </div>
                )}
            </div>

            {isAdding && (
                <div
                    ref={formRef}
                    className="bg-canvas rounded-2xl p-5 border border-hairline"
                >
                    <h4 className="font-serif text-lg font-semibold text-ink mb-4">
                        {editingId ? 'Edit special occasion' : 'Add special occasion'}
                    </h4>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            <div>
                                <label className="block text-xs font-medium text-ink-secondary mb-1.5">
                                    Occasion type
                                </label>
                                <DropdownMenu modal={false}>
                                    <DropdownMenuTrigger asChild>
                                        <button
                                            type="button"
                                            className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink flex items-center justify-between gap-2 hover:border-ink/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus-visible:border-rose transition-colors"
                                        >
                                            <span className="inline-flex items-center gap-2 min-w-0">
                                                <SelectedTypeIcon className="w-4 h-4 text-rose shrink-0" strokeWidth={1.7} aria-hidden="true" />
                                                <span className="truncate">{formData.type}</span>
                                            </span>
                                            <ChevronDown className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="start"
                                        sideOffset={6}
                                        className="w-[var(--radix-dropdown-menu-trigger-width)] min-w-[180px] bg-surface border border-hairline rounded-xl shadow-[var(--shadow-medium)] p-1 z-50"
                                    >
                                        {OCCASION_TYPES.map((option) => {
                                            const OptionIcon = option.icon;
                                            const selected = formData.type === option.value;
                                            return (
                                                <DropdownMenuItem
                                                    key={option.value}
                                                    onSelect={() => setFormData({ ...formData, type: option.value })}
                                                    className={`cursor-pointer rounded-lg px-2.5 py-2 text-sm flex items-center justify-between gap-2 transition-colors ${
                                                        selected
                                                            ? 'bg-blush text-rose font-medium'
                                                            : 'text-ink-secondary hover:bg-subtle hover:text-ink'
                                                    }`}
                                                >
                                                    <span className="inline-flex items-center gap-2">
                                                        <OptionIcon className="w-4 h-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
                                                        {option.label}
                                                    </span>
                                                    {selected && <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />}
                                                </DropdownMenuItem>
                                            );
                                        })}
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>

                            <div>
                                <label htmlFor="occasion-date" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                    Date
                                </label>
                                <input
                                    id="occasion-date"
                                    type="date"
                                    required
                                    className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors tabular-nums"
                                    value={formData.date}
                                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                />
                            </div>
                        </div>

                        <div>
                            <label htmlFor="occasion-name" className="block text-xs font-medium text-ink-secondary mb-1.5">
                                Name or label
                            </label>
                            <input
                                id="occasion-name"
                                required
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink placeholder:text-ink-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose transition-colors"
                                placeholder="e.g. Amira's Birthday, Parents Anniversary"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div className="pt-3 border-t border-hairline flex items-center justify-between gap-4">
                            <div className="min-w-0">
                                <p className="text-sm font-medium text-ink">Reminder notification</p>
                                <p className="text-xs text-ink-secondary mt-0.5">
                                    Notify me seven days before this date.
                                </p>
                            </div>
                            <ToggleSwitch
                                checked={formData.reminder_enabled}
                                ariaLabel="Reminder notification"
                                onChange={(checked) => setFormData({ ...formData, reminder_enabled: checked })}
                            />
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={resetForm}
                                className={buttonClass({ variant: 'secondary', size: 'md' })}
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className={buttonClass({ variant: 'dark', size: 'md' })}
                            >
                                {loading ? 'Saving...' : editingId ? 'Update occasion' : 'Save occasion'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <AlertModal
                isOpen={alertConfig.isOpen}
                onClose={() => setAlertConfig((prev) => ({ ...prev, isOpen: false }))}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                onConfirm={alertConfig.onConfirm}
                confirmText={alertConfig.confirmText}
            />
        </div>
    );
}
