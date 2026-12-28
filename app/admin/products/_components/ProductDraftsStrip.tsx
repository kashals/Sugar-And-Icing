'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { formatDistanceToNow } from 'date-fns';
import { FileEdit, Trash2, ArrowRight, Package } from 'lucide-react';
import { deleteProductDraft, type ProductDraftRecord } from '../_actions';
import { formatCurrency } from '@/lib/utils';
import { parseSafeCurrency } from '@/lib/input-guards';
import AlertModal from '@/app/components/AlertModal';
import { useToast } from '@/app/components/ui/ToastProvider';

export function ProductDraftsStrip({
    initialDrafts,
}: {
    initialDrafts: ProductDraftRecord[];
}) {
    const toast = useToast();
    const [drafts, setDrafts] = useState<ProductDraftRecord[]>(initialDrafts);
    const [deleteTarget, setDeleteTarget] = useState<ProductDraftRecord | null>(null);

    if (drafts.length === 0) return null;

    const handleConfirmDelete = async (): Promise<boolean> => {
        if (!deleteTarget) return true;
        const result = await deleteProductDraft(deleteTarget.id);
        if (result?.error) {
            toast.error(result.error);
            return true;
        }
        setDrafts((prev) => prev.filter((d) => d.id !== deleteTarget.id));
        toast.success(`Deleted draft "${deleteTarget.title}".`);
        setDeleteTarget(null);
        return true;
    };

    return (
        <>
            <section
                aria-label="Unfinished product drafts"
                className="rounded-2xl border border-hairline bg-surface shadow-[var(--shadow-card)] overflow-hidden"
            >
                <div className="px-4 sm:px-5 py-3 bg-admin-bg border-b border-hairline flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                        <FileEdit className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.6} aria-hidden="true" />
                        <h2 className="text-sm font-semibold text-ink font-sans truncate">
                            Unfinished drafts
                        </h2>
                        <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-md bg-surface border border-hairline text-[11px] font-semibold text-ink-secondary tabular-nums">
                            {drafts.length}
                        </span>
                    </div>
                    <span className="text-xs text-ink-muted hidden sm:inline">
                        Continue where you left off or remove unused drafts
                    </span>
                </div>

                <div className="divide-y divide-hairline">
                    {drafts.map((draft) => {
                        const thumb = draft.payload.mainImageUrls[0] ?? null;
                        const price = parseSafeCurrency(draft.payload.basePrice);
                        const isCake = draft.payload.topCategory === 'custom_cake';
                        const updatedAgo = formatDistanceToNow(new Date(draft.updated_at), {
                            addSuffix: true,
                        });

                        return (
                            <div
                                key={draft.id}
                                className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3"
                            >
                                <div className="flex items-center gap-3 min-w-0 flex-1">
                                    <div className="relative w-11 h-11 rounded-[10px] overflow-hidden bg-subtle border border-hairline shrink-0 flex items-center justify-center">
                                        {thumb ? (
                                            <Image
                                                src={thumb}
                                                alt={draft.title}
                                                fill
                                                sizes="44px"
                                                className="object-cover"
                                                unoptimized={thumb.startsWith('blob:') || thumb.startsWith('data:')}
                                            />
                                        ) : (
                                            <Package className="w-4 h-4 text-ink-muted" strokeWidth={1.5} aria-hidden="true" />
                                        )}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-ink truncate">
                                            {draft.title}
                                        </p>
                                        <p className="text-xs text-ink-muted truncate mt-0.5 tabular-nums">
                                            {isCake ? 'Custom cake' : 'Other treat'}
                                            {price > 0 ? ` · ${formatCurrency(price)}` : ''}
                                            {' · '}Saved {updatedAgo}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex items-center gap-1.5 shrink-0">
                                    <Link
                                        href={`/admin/products/new?draft=${encodeURIComponent(draft.id)}`}
                                        className="inline-flex items-center gap-1.5 px-3 h-9 rounded-[10px] bg-ink text-surface text-xs font-medium hover:bg-ink/90 transition-colors"
                                    >
                                        Continue
                                        <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.7} aria-hidden="true" />
                                    </Link>
                                    <button
                                        type="button"
                                        aria-label={`Delete draft ${draft.title}`}
                                        title="Delete draft"
                                        onClick={() => setDeleteTarget(draft)}
                                        className="w-9 h-9 inline-flex items-center justify-center rounded-[10px] text-ink-muted hover:text-[#9A2C20] hover:bg-[#FDF1F0] transition-colors"
                                    >
                                        <Trash2 className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                                    </button>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </section>

            <AlertModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                title="Delete draft?"
                message={`Remove "${deleteTarget?.title ?? 'this draft'}" permanently? Any unsaved details will be discarded.`}
                type="delete"
                confirmText="Delete draft"
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}
