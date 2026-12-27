'use client';

import { useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Trash2, Calendar, Plus, Bell, Pencil } from 'lucide-react';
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
        reminder_enabled: true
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
        type: 'info'
    });

    const showAlert = (title: string, message: string, type: 'info' | 'error' | 'success' = 'info') => {
        setAlertConfig({
            isOpen: true,
            title,
            message,
            type
        });
    };

    const showConfirm = (title: string, message: string, onConfirm: () => void, type: 'confirm' | 'delete' = 'confirm') => {
        setAlertConfig({
            isOpen: true,
            title,
            message,
            type,
            onConfirm,
            confirmText: type === 'delete' ? 'Delete' : 'Confirm'
        });
    };

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);

        try {
            let error;

            if (editingId) {
                const { error: updateError } = await supabase
                    .from('special_occasions')
                    .update({
                        ...formData
                    })
                    .eq('id', editingId)
                    .eq('user_id', userId);
                error = updateError;
            } else {
                const { error: insertError } = await supabase
                    .from('special_occasions')
                    .insert([{
                        user_id: userId,
                        ...formData
                    }]);
                error = insertError;
            }

            if (error) throw error;

            setFormData({
                name: '',
                date: '',
                type: 'Birthday',
                reminder_enabled: true
            });
            setEditingId(null);
            setIsAdding(false);
            onUpdate();
        } catch (error) {
            console.error('Error saving occasion:', error);
            showAlert('Error', 'Failed to save occasion');
        } finally {
            setLoading(false);
        }
    }

    function handleEdit(occ: SpecialOccasion) {
        setFormData({
            name: occ.name,
            date: occ.date,
            type: occ.type,
            reminder_enabled: occ.reminder_enabled
        });
        setEditingId(occ.id);
        setIsAdding(true);
        setTimeout(() => {
            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 100);
    }

    async function handleDelete(id: string) {
        showConfirm(
            'Delete Occasion?',
            'Are you sure you want to delete this occasion? This action cannot be undone.',
            async () => {
                try {
                    const { error } = await supabase
                        .from('special_occasions')
                        .delete()
                        .eq('id', id);

                    if (error) throw error;
                    onUpdate();
                    showAlert('Success', 'Occasion deleted successfully.', 'success');
                } catch (error) {
                    console.error('Error deleting occasion:', error);
                    showAlert('Error', 'Failed to delete occasion.', 'error');
                }
            },
            'delete'
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-sai-charcoal">Special Occasions</h3>
                <button
                    type="button"
                    onClick={() => {
                        setEditingId(null);
                        setFormData({
                            name: '',
                            date: '',
                            type: 'Birthday',
                            reminder_enabled: true
                        });
                        setIsAdding(!isAdding);
                    }}
                    className="flex items-center gap-1.5 h-9 px-3 rounded-[10px] text-xs font-medium text-rose hover:bg-blush transition-colors"
                >
                    <Plus className="w-4 h-4" />
                    Add new
                </button>
            </div>

            <div className="grid gap-3">
                {occasions.map((occ) => (
                    <div
                        key={occ.id}
                        className="p-3.5 rounded-xl border border-hairline bg-surface hover:border-border-strong flex justify-between items-center transition-colors gap-3"
                    >
                        <div className="flex gap-3 items-center flex-1 min-w-0">
                            <div className="p-2 rounded-[10px] bg-blush border border-blush-border text-rose shrink-0">
                                <Calendar className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-semibold text-ink text-sm truncate">{occ.name}</span>
                                    <span className="px-1.5 py-0.5 rounded-md bg-subtle text-[11px] font-medium text-ink-secondary whitespace-nowrap shrink-0">
                                        {occ.type}
                                    </span>
                                </div>
                                <p className="text-xs text-ink-muted mt-0.5 truncate">
                                    {new Date(occ.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                            {occ.reminder_enabled && (
                                <Bell className="w-3.5 h-3.5 text-rose mr-1" aria-label="Reminder enabled" />
                            )}
                            <button
                                type="button"
                                aria-label="Edit occasion"
                                onClick={() => handleEdit(occ)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors"
                            >
                                <Pencil className="w-4 h-4" />
                            </button>
                            <button
                                type="button"
                                aria-label="Delete occasion"
                                onClick={() => handleDelete(occ.id)}
                                className="w-8 h-8 rounded-lg flex items-center justify-center text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] transition-colors"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                ))}

                {occasions.length === 0 && !isAdding && (
                    <div className="text-center py-8 text-sm text-ink-muted bg-canvas rounded-xl border border-hairline">
                        No occasions saved yet.
                    </div>
                )}
            </div>

            {isAdding && (
                <div
                    ref={formRef}
                    className="bg-canvas rounded-xl p-5 border border-hairline"
                >
                    <h4 className="font-medium text-ink mb-4">{editingId ? 'Edit special occasion' : 'Add special occasion'}</h4>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">Occasion type</label>
                            <select
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink"
                                value={formData.type}
                                onChange={e => setFormData({ ...formData, type: e.target.value })}
                            >
                                <option>Birthday</option>
                                <option>Anniversary</option>
                                <option>Graduation</option>
                                <option>Other</option>
                            </select>
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">Name or label</label>
                            <input
                                required
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink"
                                placeholder="e.g. Anniversary, Birthday"
                                value={formData.name}
                                onChange={e => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-xs font-medium text-ink-secondary mb-1">Date</label>
                            <input
                                type="date"
                                required
                                className="w-full h-10 px-3 rounded-[10px] border border-border-strong bg-surface text-sm text-ink"
                                value={formData.date}
                                onChange={e => setFormData({ ...formData, date: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                    type="checkbox"
                                    className="accent-rose rounded"
                                    checked={formData.reminder_enabled}
                                    onChange={e => setFormData({ ...formData, reminder_enabled: e.target.checked })}
                                />
                                <span className="text-sm text-ink-secondary">Send me a reminder 1 week before</span>
                            </label>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsAdding(false);
                                    setEditingId(null);
                                    setFormData({
                                        name: '',
                                        date: '',
                                        type: 'Birthday',
                                        reminder_enabled: true
                                    });
                                }}
                                className="h-10 px-4 rounded-[10px] border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={loading}
                                className="h-10 px-5 bg-ink text-canvas rounded-[10px] text-sm font-medium hover:bg-rose transition-colors disabled:opacity-50"
                            >
                                {loading ? 'Saving...' : (editingId ? 'Update occasion' : 'Save occasion')}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <AlertModal
                isOpen={alertConfig.isOpen}
                onClose={() => setAlertConfig(prev => ({ ...prev, isOpen: false }))}
                title={alertConfig.title}
                message={alertConfig.message}
                type={alertConfig.type}
                onConfirm={alertConfig.onConfirm}
                confirmText={alertConfig.confirmText}
            />
        </div>
    );
}