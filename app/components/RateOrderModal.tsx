'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Star, Camera, Video, Trash2, CheckCircle, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Order, OrderItem } from '@/types';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';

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
    const prefersReduced = useReducedMotion();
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
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !submitting) onClose();
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            document.body.style.overflow = 'unset';
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, order, onClose, submitting]);

    if (!isOpen || !order) return null;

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
        if (hasSubmitted) return;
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

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label="Rate your order"
                    className="fixed inset-0 z-[120] flex items-center justify-center p-4"
                >
                    <motion.div
                        className="absolute inset-0 bg-espresso/50 backdrop-blur-[2px]"
                        onClick={submitting ? undefined : onClose}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: prefersReduced ? 0 : 0.18 }}
                    />

                    <motion.div
                        initial={prefersReduced ? { opacity: 0 } : { y: 12, opacity: 0, scale: 0.98 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={prefersReduced ? { opacity: 0 } : { y: 8, opacity: 0, scale: 0.98 }}
                        transition={{ duration: prefersReduced ? 0 : 0.24, ease: EASE_EDITORIAL }}
                        className="relative bg-surface rounded-[20px] w-full max-w-3xl max-h-[85vh] overflow-y-auto shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] border border-hairline overscroll-contain"
                    >
                        <button
                            type="button"
                            aria-label="Close modal"
                            onClick={submitting ? undefined : onClose}
                            disabled={submitting}
                            className="absolute top-4 right-4 p-2 text-neutral-500 hover:text-neutral-800 disabled:opacity-50"
                        >
                            <X className="w-5 h-5" aria-hidden="true" />
                        </button>

                        <div className="p-6">
                            <h3 className="text-xl font-serif font-bold text-sai-charcoal">Rate Your Order</h3>
                            <p className="text-sm text-neutral-500 mt-1">Leave product reviews for items in this order.</p>

                            {submitResult && (
                                <motion.div
                                    initial={{ opacity: 0, y: -10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    className={`mt-4 p-4 rounded-xl flex gap-3 ${
                                        submitResult.success
                                            ? 'bg-emerald-50 border border-emerald-200'
                                            : 'bg-red-50 border border-red-200'
                                    }`}
                                    role={submitResult.success ? 'status' : 'alert'}
                                >
                                    {submitResult.success ? (
                                        <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                    ) : (
                                        <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" aria-hidden="true" />
                                    )}
                                    <p className={`flex-1 text-sm ${submitResult.success ? 'text-emerald-800' : 'text-red-800'}`}>
                                        {submitResult.message}
                                    </p>
                                    {!submitResult.success && (
                                        <button
                                            type="button"
                                            aria-label="Dismiss message"
                                            onClick={() => setSubmitResult(null)}
                                            className="text-red-600 hover:text-red-700 flex-shrink-0"
                                        >
                                            <X className="w-4 h-4" aria-hidden="true" />
                                        </button>
                                    )}
                                </motion.div>
                            )}

                            <div className="mt-6 space-y-6">
                                {(order.order_items ?? []).map((it) => {
                                    const id = it.id;
                                    const state = reviews[id];
                                    const product = Array.isArray(it.products) ? it.products[0] : it.products;
                                    const productName = product?.name ?? it.product_name ?? 'Bakery item';
                                    return (
                                        <div key={id} className="bg-neutral-50 p-4 rounded-2xl border border-neutral-100">
                                            <div className="flex items-start gap-4">
                                                <div className="w-20 h-20 bg-neutral-100 rounded-lg overflow-hidden flex-shrink-0">
                                                    {product?.image_url ? (
                                                        <img src={product.image_url} alt={productName} className="w-full h-full object-cover" />
                                                    ) : (
                                                        <div className="w-full h-full flex items-center justify-center text-xs text-neutral-400">
                                                            No Img
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="flex-1">
                                                    <div className="flex items-center justify-between gap-3">
                                                        <div className="flex-1">
                                                            <div className="font-medium text-sai-charcoal">{productName}</div>
                                                            {it.metadata && Object.keys(it.metadata).length > 0 && (
                                                                <div className="flex flex-wrap gap-2 mt-1 mb-1">
                                                                    {Object.entries(it.metadata).map(([key, val]) => {
                                                                        const value = String(val ?? '').trim();
                                                                        if (!value) return null;
                                                                        return (
                                                                            <span
                                                                                key={key}
                                                                                className="text-xs px-2 py-0.5 bg-pink-50 text-pink-700 rounded border border-pink-100"
                                                                            >
                                                                                {value}
                                                                            </span>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                            <div className="text-xs text-neutral-500">Qty: {it.quantity}</div>
                                                        </div>

                                                        <div className="flex items-center gap-1">
                                                            {[1, 2, 3, 4, 5].map((n) => (
                                                                <button
                                                                    type="button"
                                                                    key={n}
                                                                    aria-label={`Rate ${n} stars`}
                                                                    disabled={submitting}
                                                                    onClick={() => handleStar(id, n)}
                                                                    className="p-1 disabled:opacity-50"
                                                                >
                                                                    <Star
                                                                        className={`w-5 h-5 ${
                                                                            (state?.rating ?? 0) >= n
                                                                                ? 'fill-yellow-400 text-yellow-400'
                                                                                : 'text-yellow-400 stroke-yellow-400'
                                                                        }`}
                                                                        aria-hidden="true"
                                                                    />
                                                                </button>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    <div className="mt-3">
                                                        <div className="relative">
                                                            <textarea
                                                                maxLength={100}
                                                                disabled={submitting || hasSubmitted}
                                                                value={state?.text ?? ''}
                                                                onChange={(e) => handleText(id, e.target.value)}
                                                                placeholder="Share your thoughts on this item."
                                                                className="mt-3 w-full min-h-[80px] max-h-36 p-3 bg-white border border-neutral-200 rounded-lg text-sm text-neutral-700 resize-y overflow-auto disabled:opacity-50"
                                                            />
                                                            <div className="absolute right-3 bottom-3 text-xs text-neutral-400">
                                                                {(state?.text ?? '').length}/100
                                                            </div>
                                                        </div>

                                                        <div className="mt-3 grid grid-cols-2 gap-3">
                                                            <label className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed border-neutral-200 rounded-lg text-neutral-600 text-sm cursor-pointer">
                                                                <div className="w-10 h-10 flex items-center justify-center bg-neutral-100 rounded-full">
                                                                    <Camera className="w-5 h-5 text-neutral-500" aria-hidden="true" />
                                                                </div>
                                                                <div className="text-sm font-medium">
                                                                    Photo ({(state?.media?.images ?? []).length}/5)
                                                                </div>
                                                                <input
                                                                    className="hidden"
                                                                    disabled={submitting || hasSubmitted}
                                                                    type="file"
                                                                    accept="image/*"
                                                                    multiple
                                                                    onChange={(e) => handleImageSelect(id, e.target.files)}
                                                                />
                                                            </label>

                                                            <label className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed border-neutral-200 rounded-lg text-neutral-600 text-sm cursor-pointer">
                                                                <div className="w-10 h-10 flex items-center justify-center bg-neutral-100 rounded-full">
                                                                    <Video className="w-5 h-5 text-neutral-500" aria-hidden="true" />
                                                                </div>
                                                                <div className="text-sm font-medium">
                                                                    Video ({state?.media?.video ? 1 : 0}/1)
                                                                </div>
                                                                <input
                                                                    className="hidden"
                                                                    disabled={submitting || hasSubmitted}
                                                                    type="file"
                                                                    accept="video/*"
                                                                    onChange={(e) => handleVideoSelect(id, e.target.files)}
                                                                />
                                                            </label>
                                                        </div>

                                                        <div className="mt-3 grid grid-cols-5 gap-2">
                                                            {(state?.media?.images ?? []).map((entry, i) => (
                                                                <div
                                                                    key={entry.previewUrl}
                                                                    className="relative w-full h-20 bg-neutral-100 rounded overflow-hidden cursor-pointer"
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
                                                                        className="absolute top-1 right-1 bg-black/60 rounded-full p-1 text-white disabled:opacity-50"
                                                                    >
                                                                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                                                                    </button>
                                                                </div>
                                                            ))}

                                                            {state?.media?.video && (
                                                                <div className="relative w-full h-20 bg-black rounded overflow-hidden col-span-1 cursor-pointer">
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
                                                                        className="absolute top-1 right-1 bg-black/60 rounded-full p-1 text-white disabled:opacity-50"
                                                                    >
                                                                        <Trash2 className="w-3 h-3" aria-hidden="true" />
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>

                                                        <div className="flex items-center gap-2 mt-3">
                                                            <input
                                                                id={`anon-${id}`}
                                                                disabled={submitting || hasSubmitted}
                                                                type="checkbox"
                                                                checked={Boolean(state?.anonymous)}
                                                                onChange={(e) => handleAnon(id, e.target.checked)}
                                                            />
                                                            <label htmlFor={`anon-${id}`} className="text-sm text-neutral-600">
                                                                Review Anonymously
                                                            </label>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            {preview && (
                                <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
                                    <div className="absolute inset-0 bg-black/80" onClick={() => setPreview(null)} />
                                    <div className="relative z-[140] max-w-3xl w-full">
                                        <button
                                            type="button"
                                            aria-label="Close preview"
                                            onClick={() => setPreview(null)}
                                            className="absolute top-4 right-4 z-50 p-2 text-white"
                                        >
                                            <X className="w-6 h-6" aria-hidden="true" />
                                        </button>
                                        {preview.type === 'image' ? (
                                            <img src={preview.url} alt="Review preview" className="w-full max-h-[80vh] object-contain mx-auto" />
                                        ) : (
                                            <video src={preview.url} controls className="w-full max-h-[80vh] mx-auto" />
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="mt-6 flex items-center justify-end gap-3">
                                <button
                                    type="button"
                                    disabled={submitting || hasSubmitted}
                                    onClick={onClose}
                                    className="min-h-[44px] px-4 py-2 rounded-[10px] border border-border-strong bg-surface text-sm font-medium text-ink hover:bg-subtle transition-colors disabled:opacity-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={submitting || hasSubmitted}
                                    onClick={() => void handleSubmit()}
                                    className="min-h-[44px] px-5 py-2.5 bg-rose text-surface rounded-[10px] text-sm font-medium hover:bg-rose-hover transition-colors disabled:opacity-60"
                                >
                                    {submitting ? 'Submitting…' : hasSubmitted ? 'Submitted' : 'Submit reviews'}
                                </button>
                            </div>
                        </div>
                    </motion.div>
                </div>
            )}
        </AnimatePresence>
    );
}
