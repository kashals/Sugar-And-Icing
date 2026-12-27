'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { X, Star, Image as ImageIcon, Video, ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { EASE_EDITORIAL } from './ui/MotionPrimitives';

interface FullReview {
    id: string;
    product_id: string | null;
    user_id: string | null;
    rating: number;
    comment: string | null;
    is_anonymous?: boolean | null;
    images: string[] | null;
    video_urls: string[] | null;
    created_at: string;
    profiles?: {
        first_name: string | null;
        last_name: string | null;
        username?: string | null;
    } | null;
}

interface ReviewsViewerModalProps {
    isOpen: boolean;
    onClose: () => void;
    productId: string;
    productName: string;
}

export default function ReviewsViewerModal({
    isOpen,
    onClose,
    productId,
    productName,
}: ReviewsViewerModalProps) {
    const supabase = createClient();
    const prefersReduced = useReducedMotion();
    const [reviews, setReviews] = useState<FullReview[]>([]);
    const [loading, setLoading] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [preview, setPreview] = useState<{ type: 'image' | 'video'; url: string } | null>(null);
    const ITEMS_PER_PAGE = 5;

    const [selectedRatings, setSelectedRatings] = useState<number[]>([1, 2, 3, 4, 5]);
    const [mediaOnly, setMediaOnly] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        let active = true;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                if (preview) setPreview(null);
                else onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        const loadReviews = async () => {
            setLoading(true);
            try {
                const { data, error } = await supabase
                    .from('reviews')
                    .select(`
                        id,
                        product_id,
                        user_id,
                        rating,
                        comment,
                        is_anonymous,
                        images,
                        video_urls,
                        created_at,
                        profiles:user_id (first_name, last_name, username)
                    `)
                    .eq('product_id', productId)
                    .order('created_at', { ascending: false });

                if (!active) return;

                if (error || !data) {
                    setReviews([]);
                    return;
                }

                const normalized: FullReview[] = data.map((row) => {
                    const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
                    return {
                        id: row.id,
                        product_id: row.product_id,
                        user_id: row.user_id,
                        rating: row.rating,
                        comment: row.comment,
                        is_anonymous: row.is_anonymous,
                        images: row.images,
                        video_urls: row.video_urls,
                        created_at: row.created_at ?? new Date().toISOString(),
                        profiles: prof ?? null,
                    };
                });
                setReviews(normalized);
            } catch {
                if (active) setReviews([]);
            } finally {
                if (active) setLoading(false);
            }
        };

        void loadReviews();
        return () => {
            active = false;
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isOpen, productId, onClose, preview, supabase]);

    const filteredReviews = reviews.filter((review) => {
        if (!selectedRatings.includes(review.rating)) return false;
        if (mediaOnly && !((review.images && review.images.length > 0) || (review.video_urls && review.video_urls.length > 0))) {
            return false;
        }
        return true;
    });

    const totalPages = Math.ceil(filteredReviews.length / ITEMS_PER_PAGE);
    const paginatedReviews = filteredReviews.slice(
        (currentPage - 1) * ITEMS_PER_PAGE,
        currentPage * ITEMS_PER_PAGE
    );

    const averageRating = reviews.length > 0
        ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
        : '0.0';

    const toggleRating = (rating: number) => {
        setSelectedRatings((prev) =>
            prev.includes(rating)
                ? prev.filter((r) => r !== rating)
                : [...prev, rating]
        );
        setCurrentPage(1);
    };

    return (
        <AnimatePresence>
            {isOpen && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={`${productName} reviews`}
                    className="fixed inset-0 z-[125] flex items-center justify-center p-4"
                >
                    <motion.div
                        className="absolute inset-0 bg-espresso/50 backdrop-blur-[2px]"
                        onClick={onClose}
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
                        className="relative bg-surface rounded-[20px] w-full max-w-2xl max-h-[85vh] overflow-y-auto shadow-[0_20px_48px_-16px_rgba(27,19,21,0.22)] border border-hairline overscroll-contain"
                    >
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close reviews"
                            className="absolute top-4 right-4 w-9 h-9 rounded-[10px] flex items-center justify-center text-ink-muted hover:text-ink hover:bg-subtle transition-colors z-10"
                        >
                            <X className="w-4 h-4" strokeWidth={1.8} aria-hidden="true" />
                        </button>

                        <div className="p-6">
                            <div className="mb-6 pr-10">
                                <h2 className="text-2xl font-serif font-medium text-ink mb-2">
                                    {productName} reviews
                                </h2>
                                <div className="flex items-center gap-4">
                                    <div className="flex items-center gap-2">
                                        <div className="flex" aria-hidden="true">
                                            {[...Array(5)].map((_, i) => (
                                                <Star
                                                    key={i}
                                                    className={`w-4 h-4 ${
                                                        Number(averageRating) > i
                                                            ? 'fill-[#C88A1E] text-[#C88A1E]'
                                                            : 'text-hairline'
                                                    }`}
                                                />
                                            ))}
                                        </div>
                                        <span className="text-base font-semibold text-ink tabular-nums">
                                            {averageRating}
                                        </span>
                                    </div>
                                    <span className="text-sm text-ink-muted tabular-nums">
                                        {reviews.length} review{reviews.length !== 1 ? 's' : ''}
                                    </span>
                                </div>
                            </div>

                            <div className="bg-subtle rounded-2xl p-4 mb-6 space-y-3 border border-hairline">
                                <div>
                                    <p className="text-xs font-medium text-ink-muted mb-2">Filter by rating</p>
                                    <div className="flex gap-2 flex-wrap">
                                        {[1, 2, 3, 4, 5].map((rating) => (
                                            <button
                                                key={rating}
                                                type="button"
                                                onClick={() => toggleRating(rating)}
                                                className={`px-3 py-1.5 min-h-[36px] rounded-[10px] text-xs font-medium border transition-colors tabular-nums ${
                                                    selectedRatings.includes(rating)
                                                        ? 'bg-ink text-canvas border-ink'
                                                        : 'bg-surface border-hairline text-ink-secondary hover:text-ink'
                                                }`}
                                            >
                                                {rating} star{rating === 1 ? '' : 's'}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                <div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setMediaOnly(!mediaOnly);
                                            setCurrentPage(1);
                                        }}
                                        className={`px-3.5 py-2 min-h-[36px] rounded-[10px] text-xs font-medium border transition-colors inline-flex items-center gap-2 ${
                                            mediaOnly
                                                ? 'bg-rose text-surface border-rose'
                                                : 'bg-surface border-hairline text-ink-secondary hover:text-ink'
                                        }`}
                                    >
                                        <ImageIcon className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                                        With media only
                                    </button>
                                </div>
                            </div>

                            {loading ? (
                                <div className="text-center py-8 text-sm text-ink-muted">Loading reviews…</div>
                            ) : paginatedReviews.length === 0 ? (
                                <div className="text-center py-8 text-sm text-ink-muted">
                                    {reviews.length === 0 ? 'No reviews yet.' : 'No reviews match your filters.'}
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {paginatedReviews.map((review) => (
                                        <div key={review.id} className="bg-canvas rounded-2xl p-4 border border-hairline">
                                            <div className="flex items-start justify-between mb-2">
                                                <div>
                                                    <div className="flex items-center gap-2 mb-0.5">
                                                        <div className="flex" aria-hidden="true">
                                                            {[...Array(5)].map((_, i) => (
                                                                <Star
                                                                    key={i}
                                                                    className={`w-3.5 h-3.5 ${
                                                                        i < review.rating
                                                                            ? 'fill-[#C88A1E] text-[#C88A1E]'
                                                                            : 'text-hairline'
                                                                    }`}
                                                                />
                                                            ))}
                                                        </div>
                                                        <span className="text-sm font-medium text-ink">
                                                            {review.is_anonymous ? 'Anonymous' : (review.profiles?.username || review.profiles?.first_name || 'Customer')}
                                                        </span>
                                                    </div>
                                                    <p className="text-xs text-ink-muted tabular-nums">
                                                        {new Date(review.created_at).toLocaleDateString()}
                                                    </p>
                                                </div>
                                            </div>

                                            {review.comment && (
                                                <p className="text-sm text-ink-secondary mb-3 leading-relaxed">{review.comment}</p>
                                            )}

                                            {((review.images && review.images.length > 0) || (review.video_urls && review.video_urls.length > 0)) && (
                                                <div className="flex gap-2 flex-wrap">
                                                    {(review.images || []).map((img, idx) => (
                                                        <button
                                                            key={`img-${idx}`}
                                                            type="button"
                                                            aria-label="Preview review photo"
                                                            onClick={() => setPreview({ type: 'image', url: img })}
                                                            className="w-16 h-16 bg-subtle rounded-[10px] overflow-hidden hover:opacity-85 transition-opacity border border-hairline"
                                                        >
                                                            <img src={img} alt="Review attachment" className="w-full h-full object-cover" />
                                                        </button>
                                                    ))}
                                                    {(review.video_urls || []).map((video, idx) => (
                                                        <button
                                                            key={`vid-${idx}`}
                                                            type="button"
                                                            aria-label="Play review video"
                                                            onClick={() => setPreview({ type: 'video', url: video })}
                                                            className="w-16 h-16 bg-subtle rounded-[10px] overflow-hidden hover:opacity-85 transition-opacity flex items-center justify-center border border-hairline"
                                                        >
                                                            <Video className="w-5 h-5 text-ink-muted" aria-hidden="true" />
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}

                            {totalPages > 1 && (
                                <div className="flex items-center justify-center gap-3 mt-6">
                                    <button
                                        type="button"
                                        aria-label="Previous page"
                                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                                        disabled={currentPage === 1}
                                        className="w-10 h-10 rounded-[10px] border border-border-strong flex items-center justify-center text-ink disabled:opacity-40 hover:bg-subtle transition-colors"
                                    >
                                        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                                    </button>

                                    <span className="text-sm text-ink-secondary tabular-nums">
                                        Page {currentPage} of {totalPages}
                                    </span>

                                    <button
                                        type="button"
                                        aria-label="Next page"
                                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                                        disabled={currentPage === totalPages}
                                        className="w-10 h-10 rounded-[10px] border border-border-strong flex items-center justify-center text-ink disabled:opacity-40 hover:bg-subtle transition-colors"
                                    >
                                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                </div>
                            )}
                        </div>
                    </motion.div>

                    {preview && (
                        <div className="fixed inset-0 z-[130] flex items-center justify-center p-4">
                            <div className="absolute inset-0 bg-espresso/85" onClick={() => setPreview(null)} />
                            <div className="relative z-[140] max-w-3xl w-full">
                                <button
                                    type="button"
                                    aria-label="Close media preview"
                                    onClick={() => setPreview(null)}
                                    className="absolute top-3 right-3 z-50 w-10 h-10 rounded-[10px] bg-espresso/70 text-surface flex items-center justify-center"
                                >
                                    <X className="w-5 h-5" aria-hidden="true" />
                                </button>
                                {preview.type === 'image' ? (
                                    <img src={preview.url} alt="Review preview" className="w-full max-h-[80vh] object-contain mx-auto rounded-xl" />
                                ) : (
                                    <video src={preview.url} controls className="w-full max-h-[80vh] mx-auto rounded-xl" />
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </AnimatePresence>
    );
}
