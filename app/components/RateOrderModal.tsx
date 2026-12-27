'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Star, Camera, Video, Trash2, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Order, OrderItem } from '@/types';
import ToggleSwitch from '@/components/ui/toggle-switch';
import { Modal, ModalBody, ModalFooter, ModalHeader } from './ui/Modal';
import { buttonClass } from './ui/Button';

const supabase = createClient();

interface MediaFileEntry {
    file: File;
    previewUrl: string;
}

interface ReviewMedia {
    images: MediaFileEntry[];
    video?: MediaFileEntry | null;
}

interface ProductReview {
    itemId: string;
    productId?: string;
    rating: number;
    text?: string;
    anonymous?: boolean;
    media?: ReviewMedia;
}

interface RateOrderModalProps {
    isOpen: boolean;
    onClose: () => void;
    order: Order | null;
    userId?: string;
}

interface SubmitResult {
    success: boolean;
    message: string;
}

function extractProductId(item: OrderItem): string | undefined {
    if (Array.isArray(item.products) && item.products[0]?.id) return item.products[0].id;
    if (item.products && !Array.isArray(item.products) && item.products.id) return item.products.id;
    if (item.product_id) return item.product_id;
    if (item.productId) return item.productId;
    return undefined;
}

export default function RateOrderModal({ isOpen, onClose, order, userId }: RateOrderModalProps) {
    const [reviews, setReviews] = useState<Record<string, ProductReview>>({});
    const [submitting, setSubmitting] = useState(false);
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [preview, setPreview] = useState<{ type: 'image' | 'video'; url: string } | null>(null);
    const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);

    useEffect(() => {
        if (!isOpen || !order) return;

        const initial: Record<string, ProductReview> = {};
        (order.order_items ?? []).forEach((it) => {
            initial[it.id] = {
                itemId: it.id,
                productId: extractProductId(it),
                rating: 5,
                text: '',
                anonymous: false,
                media: { images: [], video: null },
            };
        });
        setReviews(initial);
        setHasSubmitted(false);
        setSubmitResult(null);
        setPreview(null);
    }, [isOpen, order]);

    const handleStar = (itemId: string, value: number) => {
        setReviews((r) => ({ ...r, [itemId]: { ...r[itemId], rating: value } }));
    };

    const handleText = (itemId: string, txt: string) => {
        setReviews((r) => ({ ...r, [itemId]: { ...r[itemId], text: txt } }));
    };

    const handleAnon = (itemId: string, val: boolean) => {
        setReviews((r) => ({ ...r, [itemId]: { ...r[itemId], anonymous: val } }));
    };

    const handleImageSelect = (itemId: string, files: FileList | null) => {
        if (!files) return;
        const incoming = Array.from(files).map((file) => ({
            file,
            previewUrl: URL.createObjectURL(file),
        }));
        setReviews((r) => {
            const existing = r[itemId]?.media?.images ?? [];
            const merged = [...existing, ...incoming].slice(0, 5);
            return {
                ...r,
                [itemId]: {
                    ...r[itemId],
                    media: { ...(r[itemId].media ?? { images: [], video: null }), images: merged },
                },
            };
        });
    };

    const handleVideoSelect = (itemId: string, files: FileList | null) => {
        if (!files || !files[0]) return;
        const file = files[0];
        const entry: MediaFileEntry = { file, previewUrl: URL.createObjectURL(file) };
        setReviews((r) => {
            if (r[itemId]?.media?.video) {
                URL.revokeObjectURL(entry.previewUrl);
                setSubmitResult({
                    success: false,
                    message: 'Only one video is allowed per product review. Remove the existing video first.',
                });
                return r;
            }
            return {
                ...r,
                [itemId]: {
                    ...r[itemId],
                    media: { ...(r[itemId].media ?? { images: [], video: null }), video: entry },
                },
            };
        });
    };

    const validateMedia = (media?: ReviewMedia) => {
        if (!media) return { ok: true };
        const IMG_MAX = 5 * 1024 * 1024;
        const VID_MAX = 50 * 1024 * 1024;

        if (media.images.length > 5) return { ok: false, msg: 'You can upload up to 5 images.' };
        for (const img of media.images) {
            if (img.file.size > IMG_MAX) return { ok: false, msg: 'Each image must be 5MB or smaller.' };
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(img.file.type)) {
                return { ok: false, msg: 'Invalid image type.' };
            }
        }

        if (media.video) {
            if (media.video.file.size > VID_MAX) return { ok: false, msg: 'Video must be 50MB or smaller.' };
            if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(media.video.file.type)) {
                return { ok: false, msg: 'Invalid video type.' };
            }
        }

        return { ok: true };
    };

    const handleSubmit = async () => {
        if (hasSubmitted || !order) return;
        setSubmitting(true);
        try {
            for (const key of Object.keys(reviews)) {
                const res = validateMedia(reviews[key].media);
                if (!res.ok) throw new Error(res.msg);
                if (!reviews[key].productId) {
                    throw new Error('Missing product information for one or more items. Please refresh and try again.');
                }
            }

            if (!userId) {
                throw new Error('You must be signed in to submit a review.');
            }

            let successCount = 0;

            for (const key of Object.keys(reviews)) {
                const r = reviews[key];
                if (!r.productId) continue;

                const mediaUrls: { images: string[]; video?: string | null } = { images: [], video: null };

                if (r.media) {
                    for (const img of r.media.images) {
                        try {
                            const path = `reviews/${userId}/${order.id}/${r.itemId}/${Date.now()}-${img.file.name}`;
                            const { error: uploadErr } = await supabase.storage
                                .from('reviews')
                                .upload(path, img.file, { cacheControl: '3600', upsert: false });
                            if (!uploadErr) {
                                const { data } = supabase.storage.from('reviews').getPublicUrl(path);
                                if (data.publicUrl) mediaUrls.images.push(data.publicUrl);
                            }
                        } catch {
                            // Continue submitting review text even if media upload fails
                        }
                    }

                    if (r.media.video) {
                        try {
                            const v = r.media.video.file;
                            const path = `reviews/${userId || 'anon'}/${order.id}/${r.itemId}/${Date.now()}-${v.name}`;
                            const { error: uploadErr } = await supabase.storage
                                .from('reviews')
                                .upload(path, v, { cacheControl: '3600', upsert: false });
                            if (!uploadErr) {
                                const { data } = supabase.storage.from('reviews').getPublicUrl(path);
                                mediaUrls.video = data.publicUrl || null;
                            }
                        } catch {
                            // Continue without video
                        }
                    }
                }

                const { data: existing } = await supabase
                    .from('reviews')
                    .select('id')
                    .eq('product_id', r.productId)
                    .eq('order_id', order.id)
                    .limit(1)
                    .maybeSingle();

                if (existing?.id) continue;

                const { error: insertErr } = await supabase.from('reviews').insert([
                    {
                        product_id: r.productId,
                        user_id: userId,
                        order_id: order.id,
                        rating: r.rating,
                        comment: r.text || null,
                        images: mediaUrls.images.length > 0 ? mediaUrls.images : null,
                        video_urls: mediaUrls.video ? [mediaUrls.video] : null,
                        is_verified_purchase: true,
                        is_anonymous: Boolean(r.anonymous),
                        created_at: new Date().toISOString(),
                    },
                ]);

                if (insertErr) {
                    throw new Error(`Failed to save review: ${insertErr.message}`);
                }

                successCount += 1;
            }

            window.dispatchEvent(new Event('reviews-updated'));
            setSubmitResult({
                success: true,
                message: `Submitted ${successCount} product review${successCount === 1 ? '' : 's'}. Thank you for your feedback.`,
            });
            setHasSubmitted(true);

            setTimeout(() => {
                onClose();
            }, 2500);
        } catch (err) {
            setSubmitResult({
                success: false,
                message: err instanceof Error ? err.message : 'Failed to submit reviews. Please try again.',
            });
        } finally {
            setSubmitting(false);
        }
    };

    const removeImage = (itemId: string, idx: number) => {
        setReviews((r) => {
            const arr = [...(r[itemId].media?.images ?? [])];
            const removed = arr.splice(idx, 1)[0];
            if (removed) URL.revokeObjectURL(removed.previewUrl);
            return {
                ...r,
                [itemId]: {
                    ...r[itemId],
                    media: { ...(r[itemId].media ?? { images: [], video: null }), images: arr },
                },
            };
        });
    };

    const removeVideo = (itemId: string) => {
        setReviews((r) => {
            const v = r[itemId].media?.video;
            if (v) URL.revokeObjectURL(v.previewUrl);
            return {
                ...r,
                [itemId]: {
                    ...r[itemId],
                    media: { ...(r[itemId].media ?? { images: [], video: null }), video: null },
                },
            };
        });
    };

    const handleModalClose = () => {
        if (preview) {
            setPreview(null);
            return;
        }
        onClose();
    };

    return (
        <>
            <Modal
                isOpen={Boolean(isOpen && order)}
                onClose={handleModalClose}
                size="xl"
                zIndex="elevated"
                preventClose={submitting}
                ariaLabel="Rate your order"
                panelClassName="max-h-[85vh] flex flex-col"
            >
                <ModalHeader
                    title="Rate your order"
                    description="Leave product reviews for items in this order."
                    onClose={onClose}
                    closeLabel="Close modal"
                    closeDisabled={submitting}
                    bordered
                />

                <ModalBody className="flex-1 overflow-y-auto space-y-5">
                    {submitResult && (
                        <div
                            className={`p-3.5 rounded-[10px] border flex items-start gap-2.5 ${
                                submitResult.success
                                    ? 'bg-[#EDF7F1] border-[#C5E5D2] text-[#15633B]'
                                    : 'bg-[#FDF1F0] border-[#F0CBC6] text-[#9A2C20]'
                            }`}
                            role={submitResult.success ? 'status' : 'alert'}
                        >
                            {submitResult.success ? (
                                <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />
                            ) : (
                                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.7} aria-hidden="true" />
                            )}
                            <p className="flex-1 text-sm">{submitResult.message}</p>
                            {!submitResult.success && (
                                <button
                                    type="button"
                                    aria-label="Dismiss message"
                                    onClick={() => setSubmitResult(null)}
                                    className="text-[#9A2C20] hover:opacity-75 shrink-0"
                                >
                                    <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                    )}

                    {(order?.order_items ?? []).map((it) => {
                        const id = it.id;
                        const state = reviews[id];
                        const product = Array.isArray(it.products) ? it.products[0] : it.products;
                        const productName = product?.name ?? it.product_name ?? 'Bakery item';
                        return (
                            <div key={id} className="bg-canvas p-4 rounded-2xl border border-hairline">
                                <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                                    <div className="w-16 h-16 bg-subtle rounded-[10px] border border-hairline overflow-hidden shrink-0">
                                        {product?.image_url ? (
                                            <img src={product.image_url} alt={productName} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-[11px] text-ink-muted">
                                                No img
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex-1 min-w-0">
                                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <div className="text-sm font-medium text-ink">{productName}</div>
                                                {it.metadata && Object.keys(it.metadata).length > 0 && (
                                                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                                                        {Object.entries(it.metadata).map(([key, val]) => {
                                                            const value = String(val ?? '').trim();
                                                            if (!value) return null;
                                                            return (
                                                                <span
                                                                    key={key}
                                                                    className="text-[11px] px-2 py-0.5 bg-blush text-rose rounded-md border border-blush-border"
                                                                >
                                                                    {value}
                                                                </span>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                                <div className="text-xs text-ink-muted mt-1 tabular-nums">Qty {it.quantity}</div>
                                            </div>

                                            <div className="flex items-center gap-0.5 shrink-0">
                                                {[1, 2, 3, 4, 5].map((n) => (
                                                    <button
                                                        type="button"
                                                        key={n}
                                                        aria-label={`Rate ${n} stars`}
                                                        disabled={submitting}
                                                        onClick={() => handleStar(id, n)}
                                                        className="p-1 rounded-md hover:bg-subtle disabled:opacity-50 transition-colors"
                                                    >
                                                        <Star
                                                            className={`w-5 h-5 ${
                                                                (state?.rating ?? 0) >= n
                                                                    ? 'fill-[#C88A1E] text-[#C88A1E]'
                                                                    : 'text-border-strong'
                                                            }`}
                                                            strokeWidth={1.6}
                                                            aria-hidden="true"
                                                        />
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="relative mt-3">
                                            <textarea
                                                maxLength={100}
                                                disabled={submitting || hasSubmitted}
                                                value={state?.text ?? ''}
                                                onChange={(e) => handleText(id, e.target.value)}
                                                placeholder="Share your thoughts on this item."
                                                className="w-full min-h-[80px] max-h-36 p-3 pb-7 bg-surface border border-border-strong rounded-[10px] text-sm text-ink placeholder:text-ink-muted resize-y overflow-auto focus:outline-none focus-visible:ring-2 focus-visible:ring-rose/25 focus:border-rose disabled:opacity-50 transition-colors"
                                            />
                                            <div className="absolute right-3 bottom-2.5 text-[11px] text-ink-muted tabular-nums">
                                                {(state?.text ?? '').length}/100
                                            </div>
                                        </div>

                                        <div className="mt-3 grid grid-cols-2 gap-3">
                                            <label className="flex flex-col items-center justify-center gap-1.5 p-3.5 border border-dashed border-border-strong bg-surface hover:bg-subtle rounded-xl text-ink-secondary text-xs font-medium cursor-pointer transition-colors">
                                                <Camera className="w-4 h-4 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                                                <span className="tabular-nums">
                                                    Photo ({(state?.media?.images ?? []).length}/5)
                                                </span>
                                                <input
                                                    className="hidden"
                                                    disabled={submitting || hasSubmitted}
                                                    type="file"
                                                    accept="image/*"
                                                    multiple
                                                    onChange={(e) => handleImageSelect(id, e.target.files)}
                                                />
                                            </label>

                                            <label className="flex flex-col items-center justify-center gap-1.5 p-3.5 border border-dashed border-border-strong bg-surface hover:bg-subtle rounded-xl text-ink-secondary text-xs font-medium cursor-pointer transition-colors">
                                                <Video className="w-4 h-4 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                                                <span className="tabular-nums">
                                                    Video ({state?.media?.video ? 1 : 0}/1)
                                                </span>
                                                <input
                                                    className="hidden"
                                                    disabled={submitting || hasSubmitted}
                                                    type="file"
                                                    accept="video/*"
                                                    onChange={(e) => handleVideoSelect(id, e.target.files)}
                                                />
                                            </label>
                                        </div>

                                        {((state?.media?.images ?? []).length > 0 || state?.media?.video) && (
                                            <div className="mt-3 grid grid-cols-5 gap-2">
                                                {(state?.media?.images ?? []).map((entry, i) => (
                                                    <div
                                                        key={entry.previewUrl}
                                                        className="relative w-full h-16 bg-subtle rounded-[10px] border border-hairline overflow-hidden cursor-pointer"
                                                    >
                                                        <img
                                                            src={entry.previewUrl}
                                                            alt={`Review photo ${i + 1}`}
                                                            className="w-full h-full object-cover"
                                                            onClick={() => setPreview({ type: 'image', url: entry.previewUrl })}
                                                        />
                                                        <button
                                                            type="button"
                                                            aria-label="Remove photo"
                                                            disabled={submitting || hasSubmitted}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeImage(id, i);
                                                            }}
                                                            className="absolute top-1 right-1 bg-espresso/75 rounded-md p-1 text-surface disabled:opacity-50"
                                                        >
                                                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                ))}

                                                {state?.media?.video && (
                                                    <div className="relative w-full h-16 bg-espresso rounded-[10px] overflow-hidden cursor-pointer">
                                                        <video
                                                            src={state.media.video.previewUrl}
                                                            className="w-full h-full object-cover"
                                                            onClick={() =>
                                                                setPreview({
                                                                    type: 'video',
                                                                    url: state.media!.video!.previewUrl,
                                                                })
                                                            }
                                                        />
                                                        <button
                                                            type="button"
                                                            aria-label="Remove video"
                                                            disabled={submitting || hasSubmitted}
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                removeVideo(id);
                                                            }}
                                                            className="absolute top-1 right-1 bg-espresso/75 rounded-md p-1 text-surface disabled:opacity-50"
                                                        >
                                                            <Trash2 className="w-3 h-3" aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </div>
                                        )}

                                        <div className="pt-3 mt-3 border-t border-hairline flex items-center justify-between gap-3">
                                            <span className="text-xs font-medium text-ink-secondary">
                                                Post review anonymously
                                            </span>
                                            <ToggleSwitch
                                                checked={Boolean(state?.anonymous)}
                                                ariaLabel="Post review anonymously"
                                                disabled={submitting || hasSubmitted}
                                                onChange={(checked) => handleAnon(id, checked)}
                                            />
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </ModalBody>

                <ModalFooter>
                    <button
                        type="button"
                        disabled={submitting || hasSubmitted}
                        onClick={onClose}
                        className={buttonClass({
                            variant: 'secondary',
                            size: 'md',
                            className: 'w-full sm:w-auto',
                        })}
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        disabled={submitting || hasSubmitted}
                        onClick={() => void handleSubmit()}
                        className={buttonClass({
                            variant: 'primary',
                            size: 'md',
                            className: 'w-full sm:w-auto',
                        })}
                    >
                        {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                        {submitting ? 'Submitting' : hasSubmitted ? 'Submitted' : 'Submit reviews'}
                    </button>
                </ModalFooter>
            </Modal>

            {preview && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 z-[1400] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-espresso/85 backdrop-blur-[4px]" onClick={() => setPreview(null)} />
                    <div className="relative z-10 max-w-3xl w-full">
                        <button
                            type="button"
                            aria-label="Close preview"
                            onClick={() => setPreview(null)}
                            className="absolute top-3 right-3 z-20 w-9 h-9 rounded-[9px] bg-espresso/75 text-surface flex items-center justify-center hover:bg-espresso transition-colors"
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                        {preview.type === 'image' ? (
                            <img src={preview.url} alt="Review preview" className="w-full max-h-[80vh] object-contain mx-auto rounded-xl" />
                        ) : (
                            <video src={preview.url} controls className="w-full max-h-[80vh] mx-auto rounded-xl" />
                        )}
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
