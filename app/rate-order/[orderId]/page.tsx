'use client';

import { useEffect, useState, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Star, Camera, Video, CheckCircle, AlertCircle, X, Loader2 } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { createClient } from '@/lib/supabase/client';
import type { Order, OrderItem } from '@/types';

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

export default function RateOrderPage({ params }: { params: Promise<{ orderId: string }> }) {
    const { orderId } = use(params);
    const router = useRouter();
    const [currentUserId, setCurrentUserId] = useState<string | null>(null);

    const [order, setOrder] = useState<Order | null>(null);
    const [loading, setLoading] = useState(true);
    const [reviews, setReviews] = useState<Record<string, ProductReview>>({});
    const [submitting, setSubmitting] = useState(false);
    const [hasSubmitted, setHasSubmitted] = useState(false);
    const [preview, setPreview] = useState<{ type: 'image' | 'video'; url: string } | null>(null);
    const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);

    useEffect(() => {
        if (window.innerWidth >= 1024) {
            router.replace('/profile?tab=dashboard&open=orders');
            return;
        }

        const fetchOrder = async () => {
            try {
                const { data: authData } = await supabase.auth.getUser();
                const currentUserId = authData.user?.id;
                if (!currentUserId) {
                    router.replace('/login');
                    return;
                }
                setCurrentUserId(currentUserId);

                const { data, error } = await supabase
                    .from('orders')
                    .select('*, order_items(*, products(id, name, image_url, gallery_images))')
                    .eq('id', orderId)
                    .eq('user_id', currentUserId)
                    .in('status', ['completed', 'delivered'])
                    .single();

                if (error || !data) throw error ?? new Error('Order not found');

                const formattedOrder: Order = {
                    id: data.id,
                    user_id: data.user_id,
                    status: data.status,
                    total_amount: Number(data.total_amount) || 0,
                    payment_method: data.payment_method,
                    created_at: data.created_at ?? new Date().toISOString(),
                    order_items: (data.order_items ?? []) as unknown as OrderItem[],
                };
                setOrder(formattedOrder);

                const initial: Record<string, ProductReview> = {};
                (formattedOrder.order_items ?? []).forEach((it) => {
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
            } catch {
                router.push('/orders');
            } finally {
                setLoading(false);
            }
        };

        void fetchOrder();
    }, [orderId, router]);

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
        if (reviews[itemId]?.media?.video) {
            setSubmitResult({
                success: false,
                message: 'Only one video is allowed per item. Remove the existing video first.',
            });
            return;
        }
        const entry: MediaFileEntry = {
            file: files[0],
            previewUrl: URL.createObjectURL(files[0]),
        };
        setReviews((r) => ({
            ...r,
            [itemId]: {
                ...r[itemId],
                media: { ...(r[itemId].media ?? { images: [], video: null }), video: entry },
            },
        }));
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

    const validateMedia = (media?: ReviewMedia) => {
        if (!media) return { ok: true };
        const IMG_MAX = 5 * 1024 * 1024;
        const VID_MAX = 50 * 1024 * 1024;

        if (media.images.length > 5) return { ok: false, msg: 'Max 5 images per item.' };
        for (const img of media.images) {
            if (img.file.size > IMG_MAX) return { ok: false, msg: 'Image too large (max 5MB).' };
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(img.file.type)) {
                return { ok: false, msg: 'Invalid image format.' };
            }
        }

        if (media.video) {
            if (media.video.file.size > VID_MAX) return { ok: false, msg: 'Video too large (max 50MB).' };
            if (!['video/mp4', 'video/webm', 'video/quicktime'].includes(media.video.file.type)) {
                return { ok: false, msg: 'Invalid video format.' };
            }
        }

        return { ok: true };
    };

    const handleSubmit = async () => {
        if (hasSubmitted) return;
        setSubmitting(true);
        try {
            if (!currentUserId) {
                throw new Error('You must be signed in to submit a review.');
            }
            const reviewerId = currentUserId;

            for (const key of Object.keys(reviews)) {
                const res = validateMedia(reviews[key].media);
                if (!res.ok) throw new Error(res.msg);
                if (!reviews[key].productId) throw new Error('Missing product info.');
            }

            for (const key of Object.keys(reviews)) {
                const r = reviews[key];
                if (!r.productId) continue;

                const mediaUrls: { images: string[]; video?: string | null } = { images: [], video: null };

                if (r.media) {
                    for (const img of r.media.images) {
                        try {
                            const ext = img.file.type === 'image/png' ? 'png' : img.file.type === 'image/webp' ? 'webp' : 'jpg';
                            const path = `reviews/${reviewerId}/${orderId}/${r.itemId}/${crypto.randomUUID()}.${ext}`;
                            const { error: upErr } = await supabase.storage
                                .from('reviews')
                                .upload(path, img.file, { cacheControl: '3600', upsert: false });
                            if (!upErr) {
                                const { data } = supabase.storage.from('reviews').getPublicUrl(path);
                                mediaUrls.images.push(data.publicUrl);
                            }
                        } catch {
                            // Continue without image
                        }
                    }

                    if (r.media.video) {
                        try {
                            const v = r.media.video.file;
                            const ext = v.type === 'video/webm' ? 'webm' : 'mp4';
                            const path = `reviews/${reviewerId}/${orderId}/${r.itemId}/${crypto.randomUUID()}.${ext}`;
                            const { error: upErr } = await supabase.storage
                                .from('reviews')
                                .upload(path, v, { cacheControl: '3600', upsert: false });
                            if (!upErr) {
                                const { data } = supabase.storage.from('reviews').getPublicUrl(path);
                                mediaUrls.video = data.publicUrl;
                            }
                        } catch {
                            // Continue without video
                        }
                    }
                }

                const res = await fetch('/api/reviews', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        orderId,
                        productId: r.productId,
                        rating: r.rating,
                        comment: r.text || null,
                        images: mediaUrls.images.length > 0 ? mediaUrls.images : null,
                        videoUrls: mediaUrls.video ? [mediaUrls.video] : null,
                        isAnonymous: Boolean(r.anonymous),
                    }),
                });

                if (!res.ok) {
                    const errBody = (await res.json().catch(() => null)) as { error?: string } | null;
                    throw new Error(errBody?.error ?? 'Unable to submit review. Please try again.');
                }
            }

            setHasSubmitted(true);
            setSubmitResult({ success: true, message: 'Reviews submitted successfully.' });
            window.dispatchEvent(new Event('reviews-updated'));

            setTimeout(() => {
                router.push('/orders');
            }, 2000);
        } catch (error) {
            setSubmitResult({
                success: false,
                message: error instanceof Error ? error.message : 'Failed to submit reviews.',
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-sai-white flex flex-col">
                <div className="bg-white/90 backdrop-blur-md border-b border-neutral-200 px-4 py-3 sticky top-0 z-10">
                    <div className="h-6 w-24 bg-neutral-200 animate-pulse rounded" />
                </div>
                <div className="flex-1 p-4 space-y-6">
                    <div className="h-8 w-48 bg-neutral-200 animate-pulse rounded" />
                    {[1, 2].map((i) => (
                        <div key={i} className="bg-white rounded-2xl p-4 border border-neutral-100 shadow-sm space-y-4">
                            <div className="flex gap-4">
                                <div className="w-20 h-20 bg-neutral-200 animate-pulse rounded-lg" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 w-3/4 bg-neutral-200 animate-pulse rounded" />
                                    <div className="h-3 w-1/2 bg-neutral-200 animate-pulse rounded" />
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        );
    }

    if (!order) return null;

    return (
        <div className="min-h-screen bg-sai-white pb-40">
            <div className="sticky top-0 z-20 w-full bg-white/95 backdrop-blur-md border-b border-neutral-200 px-4 py-3 flex items-center justify-between shadow-sm">
                <Link href="/orders" aria-label="Back to orders" className="p-2 -ml-2 text-sai-charcoal hover:bg-neutral-100 rounded-full transition-colors">
                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                </Link>
                <h1 className="font-serif font-bold text-lg text-sai-charcoal">Rate Order</h1>
                <div className="w-9" />
            </div>

            <div className="max-w-md mx-auto p-4 space-y-6">
                {submitResult && (
                    <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        role={submitResult.success ? 'status' : 'alert'}
                        className={`p-4 rounded-xl flex gap-3 ${
                            submitResult.success
                                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                                : 'bg-red-50 border border-red-200 text-red-800'
                        }`}
                    >
                        {submitResult.success ? <CheckCircle className="w-5 h-5" aria-hidden="true" /> : <AlertCircle className="w-5 h-5" aria-hidden="true" />}
                        <p className="text-sm font-medium">{submitResult.message}</p>
                    </motion.div>
                )}

                <div className="bg-white rounded-2xl p-5 border border-pink-100 shadow-sm">
                    <h2 className="font-semibold text-sai-charcoal mb-1">Order #{order.id.slice(0, 8).toUpperCase()}</h2>
                    <p className="text-sm text-neutral-500">How did you like your items?</p>
                </div>

                <div className="space-y-6">
                    {(order.order_items ?? []).map((it) => {
                        const id = it.id;
                        const state = reviews[id];
                        const product = Array.isArray(it.products) ? it.products[0] : it.products;
                        const productName = product?.name ?? it.product_name ?? 'Bakery item';

                        return (
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                key={id}
                                className="bg-white rounded-2xl p-5 border border-neutral-100 shadow-sm"
                            >
                                <div className="flex gap-4 mb-4">
                                    <div className="w-16 h-16 bg-neutral-50 rounded-xl overflow-hidden flex-shrink-0 border border-neutral-100">
                                        {product?.image_url ? (
                                            <img src={product.image_url} alt={productName} className="w-full h-full object-cover" />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-[10px] text-neutral-400">
                                                No Img
                                            </div>
                                        )}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="font-medium text-sai-charcoal line-clamp-2 text-sm mb-1">{productName}</h3>
                                        <div className="flex items-center gap-1">
                                            {[1, 2, 3, 4, 5].map((n) => (
                                                <button
                                                    type="button"
                                                    key={n}
                                                    aria-label={`Rate ${n} stars`}
                                                    disabled={submitting || hasSubmitted}
                                                    onClick={() => handleStar(id, n)}
                                                    className="p-1 -ml-1 disabled:opacity-50"
                                                >
                                                    <Star
                                                        className={`w-6 h-6 ${
                                                            (state?.rating ?? 0) >= n
                                                                ? 'fill-yellow-400 text-yellow-400'
                                                                : 'text-neutral-200 fill-neutral-50'
                                                        }`}
                                                        aria-hidden="true"
                                                    />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>

                                <div className="space-y-3">
                                    <textarea
                                        maxLength={1000}
                                        placeholder="What did you like? What could be better?"
                                        value={state?.text ?? ''}
                                        onChange={(e) => handleText(id, e.target.value)}
                                        disabled={submitting || hasSubmitted}
                                        className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl text-sm focus:ring-2 focus:ring-sai-pink/20 focus:border-sai-pink-dark outline-none resize-none min-h-[100px]"
                                    />

                                    <div className="grid grid-cols-2 gap-3">
                                        <label className="flex flex-col items-center justify-center gap-2 p-3 bg-neutral-50 border border-dashed border-neutral-200 rounded-xl cursor-pointer">
                                            <Camera className="w-5 h-5 text-neutral-500" aria-hidden="true" />
                                            <span className="text-xs font-medium text-neutral-600">Add Photos</span>
                                            <input
                                                type="file"
                                                multiple
                                                accept="image/*"
                                                className="hidden"
                                                disabled={submitting || hasSubmitted}
                                                onChange={(e) => handleImageSelect(id, e.target.files)}
                                            />
                                        </label>
                                        <label className="flex flex-col items-center justify-center gap-2 p-3 bg-neutral-50 border border-dashed border-neutral-200 rounded-xl cursor-pointer">
                                            <Video className="w-5 h-5 text-neutral-500" aria-hidden="true" />
                                            <span className="text-xs font-medium text-neutral-600">Add Video</span>
                                            <input
                                                type="file"
                                                accept="video/*"
                                                className="hidden"
                                                disabled={submitting || hasSubmitted}
                                                onChange={(e) => handleVideoSelect(id, e.target.files)}
                                            />
                                        </label>
                                    </div>

                                    {((state?.media?.images.length ?? 0) > 0 || state?.media?.video) && (
                                        <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
                                            {(state?.media?.images ?? []).map((entry, i) => (
                                                <div
                                                    key={entry.previewUrl}
                                                    className="relative w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-neutral-100"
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
                                                        onClick={() => removeImage(id, i)}
                                                        className="absolute top-0.5 right-0.5 bg-black/60 rounded-full p-0.5 text-white"
                                                    >
                                                        <X className="w-3 h-3" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            ))}
                                            {state?.media?.video && (
                                                <div className="relative w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden bg-black">
                                                    <video src={state.media.video.previewUrl} className="w-full h-full object-cover" />
                                                    <button
                                                        type="button"
                                                        aria-label="Remove video"
                                                        onClick={() => removeVideo(id)}
                                                        className="absolute top-0.5 right-0.5 bg-black/60 rounded-full p-0.5 text-white"
                                                    >
                                                        <X className="w-3 h-3" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="flex items-center gap-2 pt-2">
                                        <input
                                            type="checkbox"
                                            id={`anon-${id}`}
                                            checked={Boolean(state?.anonymous)}
                                            onChange={(e) => handleAnon(id, e.target.checked)}
                                            className="rounded border-neutral-300 accent-sai-pink-dark"
                                            disabled={submitting || hasSubmitted}
                                        />
                                        <label htmlFor={`anon-${id}`} className="text-sm text-neutral-600">
                                            Post anonymously
                                        </label>
                                    </div>
                                </div>
                            </motion.div>
                        );
                    })}
                </div>
            </div>

            <div className="fixed bottom-[80px] left-0 right-0 p-4 bg-white border-t border-neutral-200 z-10 lg:hidden">
                <button
                    type="button"
                    onClick={() => void handleSubmit()}
                    disabled={submitting || hasSubmitted}
                    className="w-full py-3.5 bg-sai-pink-dark text-white rounded-xl font-semibold shadow-sm disabled:opacity-70 flex items-center justify-center gap-2"
                >
                    {submitting ? (
                        <>
                            <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                            Submitting...
                        </>
                    ) : hasSubmitted ? (
                        <>
                            <CheckCircle className="w-5 h-5" aria-hidden="true" />
                            Submitted
                        </>
                    ) : (
                        'Submit Reviews'
                    )}
                </button>
            </div>

            <AnimatePresence>
                {preview && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 z-50 bg-black flex items-center justify-center p-4"
                    >
                        <button
                            type="button"
                            aria-label="Close preview"
                            onClick={() => setPreview(null)}
                            className="absolute top-4 right-4 p-2 bg-white/10 rounded-full text-white"
                        >
                            <X className="w-6 h-6" aria-hidden="true" />
                        </button>
                        {preview.type === 'image' ? (
                            <img src={preview.url} alt="Review preview" className="max-w-full max-h-[90vh] object-contain" />
                        ) : (
                            <video src={preview.url} controls autoPlay className="max-w-full max-h-[90vh]" />
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
