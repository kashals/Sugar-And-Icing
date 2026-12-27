'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Star, Image as ImageIcon, Video, ChevronLeft, ChevronRight } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Modal, ModalBody, ModalHeader } from './ui/Modal';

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
        };
    }, [isOpen, productId, supabase]);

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

    const handleClose = () => {
        if (preview) {
            setPreview(null);
            return;
        }
        onClose();
    };

    return (
        <>
            <Modal
                isOpen={isOpen}
                onClose={handleClose}
                size="lg"
                zIndex="elevated"
                ariaLabel={`${productName} reviews`}
                panelClassName="max-h-[85vh] flex flex-col"
            >
                <ModalHeader
                    title={`${productName} reviews`}
                    description={
                        <span className="inline-flex items-center gap-3">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="inline-flex" aria-hidden="true">
                                    {[...Array(5)].map((_, i) => (
                                        <Star
                                            key={i}
                                            className={`w-3.5 h-3.5 ${
                                                Number(averageRating) > i
                                                    ? 'fill-[#C88A1E] text-[#C88A1E]'
                                                    : 'text-hairline'
                                            }`}
                                        />
                                    ))}
                                </span>
                                <span className="font-semibold text-ink tabular-nums">{averageRating}</span>
                            </span>
                            <span className="text-ink-muted tabular-nums">
                                {reviews.length} review{reviews.length !== 1 ? 's' : ''}
                            </span>
                        </span>
                    }
                    onClose={onClose}
                    closeLabel="Close reviews"
                    bordered
                />

                <ModalBody className="flex-1 overflow-y-auto space-y-5">
                    <div className="bg-canvas rounded-2xl p-4 space-y-3 border border-hairline">
                        <div>
                            <p className="text-xs font-medium text-ink-muted mb-2">Filter by rating</p>
                            <div className="flex gap-2 flex-wrap">
                                {[1, 2, 3, 4, 5].map((rating) => (
                                    <button
                                        key={rating}
                                        type="button"
                                        onClick={() => toggleRating(rating)}
                                        className={`px-3 h-9 rounded-[10px] text-xs font-medium border transition-colors tabular-nums ${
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
                                className={`px-3.5 h-9 rounded-[10px] text-xs font-medium border transition-colors inline-flex items-center gap-2 ${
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
                        <div className="text-center py-8 text-sm text-ink-muted">Loading reviews</div>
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
                        <div className="flex items-center justify-center gap-3 pt-2">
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
                </ModalBody>
            </Modal>

            {preview && typeof document !== 'undefined' && createPortal(
                <div className="fixed inset-0 z-[1400] flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-espresso/85 backdrop-blur-[4px]" onClick={() => setPreview(null)} />
                    <div className="relative z-10 max-w-3xl w-full">
                        <button
                            type="button"
                            aria-label="Close media preview"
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
