'use client';

import { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { Camera, Upload, X, Loader2, ZoomIn, ZoomOut, RotateCw } from 'lucide-react';
import { uploadAvatar, deleteAvatar } from '@/lib/services/profileService';
import Cropper, { ReactCropperElement } from 'react-cropper';
import 'cropperjs/dist/cropper.css';
import { Modal, ModalFooter, ModalHeader } from '@/app/components/ui/Modal';
import { buttonClass } from '@/app/components/ui/Button';
import AlertModal from './AlertModal';

const circleCropStyle = `
  .cropper-view-box, .cropper-face {
    border-radius: 50%;
  }
  .cropper-view-box {
    outline: 0;
    box-shadow: 0 0 0 1px #39f;
  }
`;

interface AvatarUploadProps {
    userId: string;
    currentAvatarUrl: string | null;
    onAvatarUpdate: (newUrl: string | null) => void;
}

export default function AvatarUpload({ userId, currentAvatarUrl, onAvatarUpdate }: AvatarUploadProps) {
    const [preview, setPreview] = useState<string | null>(currentAvatarUrl);
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const fileInputRef = useRef<HTMLInputElement>(null);
    const cropperRef = useRef<ReactCropperElement>(null);

    // Sync preview when currentAvatarUrl changes (e.g., from another device)
    useEffect(() => {
        setPreview(currentAvatarUrl);
    }, [currentAvatarUrl]);

    const [imageSrc, setImageSrc] = useState<string | null>(null);
    const [showCropModal, setShowCropModal] = useState(false);
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            const file = e.target.files[0];

            if (file.size > 5 * 1024 * 1024) {
                setError('File size too large. Maximum 5MB allowed.');
                return;
            }

            const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
            if (!allowedTypes.includes(file.type)) {
                setError('Invalid file type. Only JPEG, PNG, and WebP are allowed.');
                return;
            }

            const reader = new FileReader();
            reader.onload = () => {
                setImageSrc(reader.result as string);
                setShowCropModal(true);
            };
            reader.readAsDataURL(file);

            e.target.value = '';
        }
    };

    const handleSaveCrop = async () => {
        if (!cropperRef.current) return;

        try {
            setUploading(true);
            const cropper = cropperRef.current?.cropper;

            const canvas = cropper.getCroppedCanvas({
                width: 500,
                height: 500,
                imageSmoothingQuality: 'high',
            });

            canvas.toBlob(async (blob) => {
                if (!blob) {
                    setError('Failed to create image.');
                    setUploading(false);
                    return;
                }

                const file = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
                await handleUpload(file);

                setShowCropModal(false);
                setImageSrc(null);
            }, 'image/jpeg', 0.95);

        } catch (e) {
            console.error(e);
            setError('Failed to crop image.');
            setUploading(false);
        }
    };

    const handleUpload = async (file: File) => {
        setError(null);
        const result = await uploadAvatar(file, userId);

        if (result.success && result.url) {
            const timestampUrl = `${result.url}?t=${Date.now()}`;
            setPreview(timestampUrl);
            onAvatarUpdate(timestampUrl);
            window.dispatchEvent(new Event('profile-updated'));
        } else {
            console.error(result.error);
            setError('Failed to upload image. Please try again later.');
        }
        setUploading(false);
    };

    const confirmDelete = async () => {
        setShowDeleteModal(false);
        setUploading(true);
        setError(null);

        const result = await deleteAvatar(userId);

        if (result.success) {
            setPreview(null);
            onAvatarUpdate(null);
            window.dispatchEvent(new Event('profile-updated'));
        } else {
            setError(result.error || 'Failed to delete avatar');
        }
        setUploading(false);
    };

    return (
        <div className="flex flex-col items-center gap-4">
            <style>{circleCropStyle}</style>

            <div className="relative group">
                <div className="w-32 h-32 relative rounded-full overflow-hidden bg-surface border-4 border-surface shadow-[var(--shadow-card)] shrink-0">
                    {preview ? (
                        <Image
                            src={preview}
                            alt="Profile"
                            fill
                            sizes="128px"
                            className="object-cover"
                            unoptimized={preview.startsWith('blob:') || preview.startsWith('data:')}
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center bg-blush text-rose">
                            <Camera className="w-10 h-10" strokeWidth={1.6} aria-hidden="true" />
                        </div>
                    )}
                </div>

                {!uploading && (
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white z-10"
                    >
                        <Upload className="w-6 h-6" />
                    </button>
                )}

                {uploading && (
                    <div className="absolute inset-0 rounded-full bg-black/40 flex items-center justify-center z-20">
                        <Loader2 className="w-8 h-8 text-white animate-spin" />
                    </div>
                )}
            </div>

            <div className="flex gap-2">
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="h-10 px-4 bg-rose text-surface rounded-[10px] text-sm font-medium hover:bg-rose-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    {preview ? 'Change photo' : 'Upload photo'}
                </button>

                {preview && (
                    <button
                        type="button"
                        onClick={() => setShowDeleteModal(true)}
                        disabled={uploading}
                        className="h-10 px-4 bg-surface border border-border-strong text-ink rounded-[10px] text-sm font-medium hover:bg-subtle disabled:opacity-50 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5"
                    >
                        <X className="w-4 h-4" aria-hidden="true" />
                        Remove
                    </button>
                )}
            </div>

            {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-2 rounded-lg text-sm">
                    {error}
                </div>
            )}

            <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={handleFileSelect}
            />

            <Modal
                isOpen={Boolean(showCropModal && imageSrc)}
                onClose={() => setShowCropModal(false)}
                size="md"
                zIndex="elevated"
                preventClose={uploading}
                ariaLabel="Adjust photo"
            >
                <ModalHeader
                    title="Adjust photo"
                    description="Drag to reposition, or use the controls below to zoom and rotate."
                    onClose={() => setShowCropModal(false)}
                    closeDisabled={uploading}
                    bordered
                />

                <div className="relative h-80 w-full bg-espresso">
                    {imageSrc && (
                        <Cropper
                            src={imageSrc}
                            style={{ height: '100%', width: '100%' }}
                            initialAspectRatio={1}
                            aspectRatio={1}
                            guides={false}
                            viewMode={1}
                            dragMode="move"
                            cropBoxMovable={false}
                            cropBoxResizable={false}
                            toggleDragModeOnDblclick={false}
                            background={false}
                            ref={cropperRef}
                        />
                    )}
                </div>

                <ModalFooter className="sm:justify-between">
                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            aria-label="Zoom in"
                            onClick={() => cropperRef.current?.cropper.zoom(0.1)}
                            className={buttonClass({ variant: 'secondary', size: 'icon' })}
                        >
                            <ZoomIn className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            aria-label="Zoom out"
                            onClick={() => cropperRef.current?.cropper.zoom(-0.1)}
                            className={buttonClass({ variant: 'secondary', size: 'icon' })}
                        >
                            <ZoomOut className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            aria-label="Rotate 90 degrees"
                            onClick={() => cropperRef.current?.cropper.rotate(90)}
                            className={buttonClass({ variant: 'secondary', size: 'icon' })}
                        >
                            <RotateCw className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                        </button>
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            disabled={uploading}
                            onClick={() => setShowCropModal(false)}
                            className={buttonClass({ variant: 'secondary', size: 'md', className: 'w-full sm:w-auto' })}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSaveCrop}
                            disabled={uploading}
                            className={buttonClass({ variant: 'primary', size: 'md', className: 'w-full sm:w-auto' })}
                        >
                            {uploading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                            Set photo
                        </button>
                    </div>
                </ModalFooter>
            </Modal>

            <AlertModal
                isOpen={showDeleteModal}
                onClose={() => setShowDeleteModal(false)}
                onConfirm={confirmDelete}
                title="Remove profile photo?"
                message="This removes your current profile picture from your account."
                type="delete"
                confirmText="Remove"
            />
        </div>
    );
}