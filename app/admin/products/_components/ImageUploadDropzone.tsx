'use client';

import { useCallback, useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { X, Loader2, ImagePlus, AlertCircle } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { detectImageFormatFromBytes } from '@/lib/chat-media';
import { deleteUploadedProductImage } from '../_actions';
import { cn } from '@/lib/utils';

const MAX_FILE_SIZE_MB = 5;
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE_MB * 1024 * 1024;
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
const SUPABASE_BUCKET = 'product-images';

interface ImageUploadDropzoneProps {
    initialUrls: string[];
    maxFiles: number;
    onUrlsChange: (urls: string[]) => void;
    onUploadingChange?: (isUploading: boolean) => void;
    label: string;
}

interface UploadingFile {
    id: string;
    file: File;
    preview: string;
    progress: 'uploading' | 'done' | 'error';
    url?: string;
    error?: string;
}

export default function ImageUploadDropzone({
    initialUrls,
    maxFiles,
    onUrlsChange,
    onUploadingChange,
    label,
}: ImageUploadDropzoneProps) {
    const [isDragOver, setIsDragOver] = useState(false);
    const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [keptUrls, setKeptUrls] = useState<string[]>(initialUrls);

    const inputRef = useRef<HTMLInputElement>(null);
    const keptUrlsRef = useRef<string[]>(initialUrls);
    const objectUrlsRef = useRef<Set<string>>(new Set());
    const onUrlsChangeRef = useRef(onUrlsChange);
    const onUploadingChangeRef = useRef(onUploadingChange);

    useEffect(() => {
        onUrlsChangeRef.current = onUrlsChange;
    }, [onUrlsChange]);

    useEffect(() => {
        onUploadingChangeRef.current = onUploadingChange;
    }, [onUploadingChange]);

    useEffect(() => {
        keptUrlsRef.current = keptUrls;
    }, [keptUrls]);

    useEffect(() => {
        const urls = objectUrlsRef.current;
        return () => {
            urls.forEach((u) => URL.revokeObjectURL(u));
            urls.clear();
        };
    }, []);

    useEffect(() => {
        const activeCount = uploadingFiles.filter((f) => f.progress === 'uploading').length;
        onUploadingChangeRef.current?.(activeCount > 0);
    }, [uploadingFiles]);

    const totalSlotsTaken =
        keptUrls.length + uploadingFiles.filter((f) => f.progress !== 'error').length;
    const slotsRemaining = maxFiles - totalSlotsTaken;

    const notifyParent = useCallback((kept: string[], files: UploadingFile[]) => {
        const doneUrls = files
            .filter((f) => f.progress === 'done' && f.url)
            .map((f) => f.url!);
        const allUrls = [...kept, ...doneUrls];
        setTimeout(() => onUrlsChangeRef.current(allUrls), 0);
    }, []);

    const validateFile = (file: File): string | null => {
        if (!ACCEPTED_TYPES.includes(file.type)) {
            return `"${file.name}" is not a supported image type. Use JPG, PNG, WebP, or AVIF.`;
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
            return `"${file.name}" is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max ${MAX_FILE_SIZE_MB} MB.`;
        }
        return null;
    };

    const uploadFile = useCallback(
        async (file: File, fileId: string) => {
            const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
            const detected = detectImageFormatFromBytes(headerBytes);
            if (!detected) {
                setUploadingFiles((prev) =>
                    prev.map((f) =>
                        f.id === fileId
                            ? { ...f, progress: 'error', error: 'Invalid image file' }
                            : f
                    )
                );
                setError('Only valid JPG, PNG, WebP, or AVIF images are allowed.');
                return;
            }

            const supabase = createClient();
            const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${detected.ext}`;
            const filePath = `products/${fileName}`;

            const { error: uploadError } = await supabase.storage
                .from(SUPABASE_BUCKET)
                .upload(filePath, file, {
                    cacheControl: '3600',
                    contentType: detected.mime,
                    upsert: false,
                });

            if (uploadError) {
                setUploadingFiles((prev) =>
                    prev.map((f) =>
                        f.id === fileId
                            ? { ...f, progress: 'error', error: 'Upload failed' }
                            : f
                    )
                );
                setError('Upload failed. Check your connection and try again.');
                return;
            }

            const { data: publicData } = supabase.storage
                .from(SUPABASE_BUCKET)
                .getPublicUrl(filePath);
            const publicUrl = publicData.publicUrl;

            setUploadingFiles((prev) => {
                const updated = prev.map((f) =>
                    f.id === fileId
                        ? { ...f, progress: 'done' as const, url: publicUrl }
                        : f
                );
                notifyParent(keptUrlsRef.current, updated);
                return updated;
            });
        },
        [notifyParent]
    );

    const processFiles = useCallback(
        (files: File[]) => {
            setError(null);
            if (files.length === 0) return;

            if (files.length > slotsRemaining) {
                setError(
                    `You can add ${slotsRemaining} more image${slotsRemaining === 1 ? '' : 's'} (max ${maxFiles}).`
                );
                return;
            }

            for (const file of files) {
                const validationError = validateFile(file);
                if (validationError) {
                    setError(validationError);
                    return;
                }
            }

            const newFiles: UploadingFile[] = files.map((file) => {
                const preview = URL.createObjectURL(file);
                objectUrlsRef.current.add(preview);
                return {
                    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                    file,
                    preview,
                    progress: 'uploading',
                };
            });

            setUploadingFiles((prev) => [...prev, ...newFiles]);
            newFiles.forEach((f) => {
                void uploadFile(f.file, f.id);
            });
        },
        [slotsRemaining, maxFiles, uploadFile]
    );

    const handleDrop = useCallback(
        (e: React.DragEvent) => {
            e.preventDefault();
            setIsDragOver(false);
            processFiles(Array.from(e.dataTransfer.files));
        },
        [processFiles]
    );

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            processFiles(Array.from(e.target.files));
            e.target.value = '';
        }
    };

    const removeKeptUrl = (urlToRemove: string) => {
        const newKept = keptUrlsRef.current.filter((url) => url !== urlToRemove);
        keptUrlsRef.current = newKept;
        setKeptUrls(newKept);
        notifyParent(newKept, uploadingFiles);
    };

    const removeUploadedFile = (fileId: string) => {
        const target = uploadingFiles.find((f) => f.id === fileId);
        if (target) {
            URL.revokeObjectURL(target.preview);
            objectUrlsRef.current.delete(target.preview);
            if (target.url) {
                void deleteUploadedProductImage(target.url);
            }
        }
        setUploadingFiles((prev) => {
            const updated = prev.filter((f) => f.id !== fileId);
            notifyParent(keptUrlsRef.current, updated);
            return updated;
        });
    };

    const allImages = [
        ...keptUrls.map((url) => ({ type: 'existing' as const, url, id: url })),
        ...uploadingFiles.map((f) => ({
            type: 'uploading' as const,
            url: f.url || f.preview,
            id: f.id,
            progress: f.progress,
        })),
    ];

    return (
        <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-ink-secondary">{label}</span>
                <span className="text-ink-muted tabular-nums">
                    {totalSlotsTaken}/{maxFiles}
                </span>
            </div>

            {allImages.length > 0 ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {allImages.map((img, idx) => (
                        <div
                            key={img.id}
                            className="relative aspect-square rounded-xl overflow-hidden border border-hairline bg-canvas group"
                        >
                            <Image
                                src={img.url}
                                alt={`${label} ${idx + 1}`}
                                fill
                                sizes="(max-width: 640px) 33vw, 180px"
                                className="object-cover"
                                unoptimized={img.url.startsWith('blob:') || img.url.startsWith('data:')}
                            />

                            {img.type === 'uploading' && img.progress === 'uploading' && (
                                <div className="absolute inset-0 bg-ink/50 flex items-center justify-center">
                                    <Loader2
                                        className="w-5 h-5 text-white animate-spin"
                                        aria-label="Uploading"
                                    />
                                </div>
                            )}

                            {img.type === 'uploading' && img.progress === 'error' && (
                                <div className="absolute inset-0 bg-red-700/80 flex items-center justify-center p-2">
                                    <span className="text-white text-[11px] font-medium text-center">
                                        Failed
                                    </span>
                                </div>
                            )}

                            <button
                                type="button"
                                aria-label="Remove image"
                                onClick={() =>
                                    img.type === 'existing'
                                        ? removeKeptUrl(img.id)
                                        : removeUploadedFile(img.id)
                                }
                                className="absolute top-1.5 right-1.5 w-6 h-6 bg-ink/75 hover:bg-red-700 text-white rounded-full flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                            >
                                <X className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                        </div>
                    ))}

                    {slotsRemaining > 0 && (
                        <button
                            type="button"
                            onDragOver={(e) => {
                                e.preventDefault();
                                setIsDragOver(true);
                            }}
                            onDragLeave={() => setIsDragOver(false)}
                            onDrop={handleDrop}
                            onClick={() => inputRef.current?.click()}
                            className={cn(
                                'aspect-square rounded-xl border border-dashed flex flex-col items-center justify-center gap-1 transition-colors',
                                isDragOver
                                    ? 'border-rose bg-blush/50'
                                    : 'border-border-strong bg-canvas/50 hover:border-ink'
                            )}
                        >
                            <ImagePlus className="w-4 h-4 text-ink-muted" strokeWidth={1.6} aria-hidden="true" />
                            <span className="text-[11px] font-medium text-ink-secondary">Add</span>
                        </button>
                    )}
                </div>
            ) : (
                slotsRemaining > 0 && (
                    <button
                        type="button"
                        onDragOver={(e) => {
                            e.preventDefault();
                            setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={handleDrop}
                        onClick={() => inputRef.current?.click()}
                        className={cn(
                            'w-full border border-dashed rounded-xl px-4 py-6 flex flex-col items-center justify-center gap-2 transition-colors',
                            isDragOver
                                ? 'border-rose bg-blush/50'
                                : 'border-border-strong bg-canvas/50 hover:border-ink'
                        )}
                    >
                        <div className="w-9 h-9 rounded-xl bg-surface border border-hairline text-ink-muted flex items-center justify-center">
                            <ImagePlus className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        </div>
                        <span className="text-sm font-medium text-ink">
                            {isDragOver ? 'Drop images here' : 'Click or drag images to upload'}
                        </span>
                        <span className="text-[11px] text-ink-muted">
                            JPG, PNG, WebP, or AVIF up to {MAX_FILE_SIZE_MB} MB
                        </span>
                    </button>
                )
            )}

            <input
                ref={inputRef}
                type="file"
                accept={ACCEPTED_TYPES.join(',')}
                multiple={maxFiles > 1}
                className="hidden"
                onChange={handleFileSelect}
            />

            {error && (
                <div
                    className="flex items-start gap-2 text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2"
                    role="alert"
                >
                    <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                    <p className="text-xs font-medium">{error}</p>
                </div>
            )}
        </div>
    );
}
