import { ImageViewer } from '../../shared/components/ImageViewer';
import { ApiImage } from '../../shared/components/ApiImage';
import { useState, useRef, useEffect, type DragEvent } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage, tr } from '../../shared/lib/i18n';
import { apiClient } from '../../shared/api/client';
import { Icon } from '../../shared/components/Icon';
import { Button } from '../../shared/components/Button';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';

export interface GalleryItem {
    id: string;
    campaignId: string;
    caption: string;
    sortOrder: number;
    createdAt: string;
    imageUrl: string;
}

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg']);

export function CampaignGallery({
    campaignId,
    canManage = false,
}: {
    campaignId: string;
    canManage?: boolean;
}) {
    useLanguage();
    const qc = useQueryClient();
    const [selectedImage, setSelectedImage] = useState<GalleryItem | null>(null);
    const [showAll, setShowAll] = useState(false);
    const [isDragging, setIsDragging] = useState(false);
    const [fileError, setFileError] = useState('');
    const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(
        null,
    );
    const fileInputRef = useRef<HTMLInputElement>(null);

    const query = useQuery({
        queryKey: ['campaign-gallery', campaignId],
        queryFn: async () => {
            return (await apiClient.get<GalleryItem[]>(`/campaigns/${campaignId}/gallery`)).data;
        },
    });

    const batchUploadMutation = useMutation({
        mutationFn: async (files: File[]) => {
            const failed: string[] = [];
            let uploadedCount = 0;
            setUploadProgress({ done: 0, total: files.length });
            for (const file of files) {
                try {
                    const formData = new FormData();
                    formData.append('file', file);
                    await apiClient.post<GalleryItem>(
                        `/campaigns/${campaignId}/gallery`,
                        formData,
                        {
                            headers: { 'Content-Type': 'multipart/form-data' },
                        },
                    );
                    uploadedCount += 1;
                } catch {
                    failed.push(file.name);
                } finally {
                    setUploadProgress((prev) =>
                        prev ? { ...prev, done: prev.done + 1 } : null,
                    );
                }
            }
            return { uploadedCount, failed };
        },
        onSettled: () => {
            setUploadProgress(null);
            if (fileInputRef.current) fileInputRef.current.value = '';
            void qc.invalidateQueries({ queryKey: ['campaign-gallery', campaignId] });
        },
        onSuccess: ({ failed }) => {
            if (failed.length > 0) {
                setFileError(`${tr('Không thể tải lên:')} ${failed.join(', ')}`);
            }
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (imageId: string) => {
            await apiClient.delete(`/campaigns/gallery/${imageId}`);
        },
        onSuccess: () => {
            void qc.invalidateQueries({ queryKey: ['campaign-gallery', campaignId] });
            if (selectedImage) setSelectedImage(null);
        },
    });

    const handleFiles = (fileList: FileList | File[]) => {
        const picked = Array.from(fileList);
        if (picked.length === 0) return;

        setFileError('');
        batchUploadMutation.reset();

        const valid: File[] = [];
        const invalidNames: string[] = [];
        for (const file of picked) {
            if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_FILE_SIZE) {
                invalidNames.push(file.name);
            } else {
                valid.push(file);
            }
        }

        if (invalidNames.length > 0) {
            setFileError(
                `${tr('Chọn ảnh PNG hoặc JPEG không quá 5 MB.')} (${invalidNames.join(', ')})`,
            );
        }

        if (valid.length > 0) {
            batchUploadMutation.mutate(valid);
        } else if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const onDragOver = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        if (!isDragging) setIsDragging(true);
    };

    const onDragLeave = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
    };

    const onDrop = (e: DragEvent<HTMLDivElement>) => {
        e.preventDefault();
        setIsDragging(false);
        if (batchUploadMutation.isPending) return;
        if (e.dataTransfer.files?.length) {
            handleFiles(e.dataTransfer.files);
        }
    };

    const items = query.data ?? [];
    const currentIndex = selectedImage ? items.findIndex((x) => x.id === selectedImage.id) : -1;

    const showPrev = () => {
        if (items.length <= 1) return;
        const prevIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        setSelectedImage(items[prevIndex]);
    };

    const showNext = () => {
        if (items.length <= 1) return;
        const nextIndex = currentIndex >= items.length - 1 ? 0 : currentIndex + 1;
        setSelectedImage(items[nextIndex]);
    };

    useEffect(() => {
        if (!selectedImage) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowLeft') showPrev();
            else if (e.key === 'ArrowRight') showNext();
            else if (e.key === 'Escape') setSelectedImage(null);
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    });

    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );
    if (items.length === 0 && !canManage) return null;

    const useBento = !showAll && items.length >= 3;
    const visibleItems = useBento ? items.slice(0, 5) : items;
    const remainingCount = useBento ? Math.max(0, items.length - 5) : 0;

    return (
        <div className="overflow-hidden rounded-3xl border border-primary-muted/60 bg-surface p-5 shadow-sm sm:p-6">
            {/* Showcase Header */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="image" size={19} />
                    </span>
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-text-primary">
                            {tr('Thư viện ảnh')}
                        </h2>
                        {items.length > 0 && (
                            <p className="text-xs font-medium text-text-secondary tabular-nums">
                                {items.length} {tr('hình ảnh')}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {items.length > 5 && (
                        <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => setShowAll((prev) => !prev)}
                        >
                            {showAll ? tr('Thu gọn') : `${tr('Xem tất cả')} (${items.length})`}
                        </Button>
                    )}
                    {canManage && (
                        <Button
                            type="button"
                            variant="primary"
                            disabled={batchUploadMutation.isPending}
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3.5 py-1.5 text-xs font-semibold"
                        >
                            <Icon name="upload" size={15} />
                            <span>
                                {uploadProgress
                                    ? `${tr('Đang tải ảnh…')} (${uploadProgress.done}/${uploadProgress.total})`
                                    : tr('Chọn ảnh tải lên')}
                            </span>
                        </Button>
                    )}
                </div>
            </div>

            {fileError && (
                <div className="mb-4">
                    <ErrorState message={fileError} />
                </div>
            )}
            {(batchUploadMutation.isError || deleteMutation.isError) && (
                <div className="mb-4">
                    <ErrorState
                        message={errorMessage(batchUploadMutation.error || deleteMutation.error)}
                    />
                </div>
            )}

            {/* Batch Upload Progress Bar */}
            {uploadProgress && (
                <div
                    role="status"
                    className="mb-4 space-y-1.5 rounded-xl border border-primary-muted bg-primary-light/50 px-4 py-3"
                >
                    <div className="flex items-center justify-between text-xs font-semibold text-primary tabular-nums">
                        <span>{tr('Đang tải ảnh…')}</span>
                        <span>
                            {uploadProgress.done} / {uploadProgress.total}
                        </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface">
                        <div
                            className="h-full rounded-full bg-primary transition-[width] duration-300"
                            style={{
                                width: `${Math.round((uploadProgress.done / Math.max(1, uploadProgress.total)) * 100)}%`,
                            }}
                        />
                    </div>
                </div>
            )}

            {/* Showcase Gallery Grid */}
            {items.length === 0 ? null : items.length === 1 ? (
                <div className="group relative aspect-16/9 overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs">
                    <button
                        type="button"
                        onClick={() => setSelectedImage(items[0])}
                        aria-label={tr('Xem ảnh chiến dịch')}
                        className="block h-full w-full"
                    >
                        <ApiImage
                            src={items[0].imageUrl}
                            alt={tr('Hình ảnh chiến dịch')}
                            loading="lazy"
                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                        />
                    </button>
                    {canManage && (
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                if (confirm(tr('Xóa ảnh này khỏi thư viện?'))) {
                                    deleteMutation.mutate(items[0].id);
                                }
                            }}
                            aria-label={tr('Xóa ảnh')}
                            className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/70 text-white opacity-0 transition-opacity hover:bg-danger group-hover:opacity-100 focus-visible:opacity-100"
                            title={tr('Xóa ảnh')}
                        >
                            <Icon name="trash" size={15} />
                        </button>
                    )}
                </div>
            ) : items.length === 2 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {items.map((item) => (
                        <div
                            key={item.id}
                            className="group relative aspect-4/3 overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs"
                        >
                            <button
                                type="button"
                                onClick={() => setSelectedImage(item)}
                                aria-label={tr('Xem ảnh chiến dịch')}
                                className="block h-full w-full"
                            >
                                <ApiImage
                                    src={item.imageUrl}
                                    alt={tr('Hình ảnh chiến dịch')}
                                    loading="lazy"
                                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                />
                            </button>
                            {canManage && (
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (confirm(tr('Xóa ảnh này khỏi thư viện?'))) {
                                            deleteMutation.mutate(item.id);
                                        }
                                    }}
                                    aria-label={tr('Xóa ảnh')}
                                    className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/70 text-white opacity-0 transition-opacity hover:bg-danger group-hover:opacity-100 focus-visible:opacity-100"
                                    title={tr('Xóa ảnh')}
                                >
                                    <Icon name="trash" size={15} />
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            ) : (
                <div
                    className={
                        useBento
                            ? 'grid grid-cols-2 gap-2.5 sm:grid-cols-4'
                            : 'grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4'
                    }
                >
                    {visibleItems.map((item, idx) => {
                        const isFeatured = useBento && idx === 0;
                        const isOverflowTile = useBento && remainingCount > 0 && idx === 4;
                        return (
                            <div
                                key={item.id}
                                className={`group relative overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs ${
                                    isFeatured
                                        ? 'col-span-2 row-span-2 min-h-[220px] sm:min-h-[300px]'
                                        : 'aspect-4/3'
                                }`}
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedImage(item)}
                                    aria-label={tr('Xem ảnh chiến dịch')}
                                    className="block h-full w-full"
                                >
                                    <ApiImage
                                        src={item.imageUrl}
                                        alt={tr('Hình ảnh chiến dịch')}
                                        loading="lazy"
                                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                    />
                                    {isOverflowTile && (
                                        <span className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/60 text-white backdrop-blur-[2px] transition-colors group-hover:bg-slate-950/70">
                                            <span className="text-2xl font-extrabold tabular-nums">
                                                +{remainingCount}
                                            </span>
                                            <span className="mt-0.5 text-xs font-semibold">
                                                {tr('Xem tất cả')}
                                            </span>
                                        </span>
                                    )}
                                </button>
                                {canManage && !isOverflowTile && (
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (confirm(tr('Xóa ảnh này khỏi thư viện?'))) {
                                                deleteMutation.mutate(item.id);
                                            }
                                        }}
                                        aria-label={tr('Xóa ảnh')}
                                        className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/70 text-white opacity-0 transition-opacity hover:bg-danger group-hover:opacity-100 focus-visible:opacity-100"
                                        title={tr('Xóa ảnh')}
                                    >
                                        <Icon name="trash" size={14} />
                                    </button>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Batch Drag-and-Drop Uploader for Campaign Managers */}
            {canManage && (
                <div className={items.length > 0 ? 'mt-4' : ''}>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg"
                        className="hidden"
                        onChange={(e) => {
                            if (e.target.files?.length) {
                                handleFiles(e.target.files);
                            }
                        }}
                    />
                    <div
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 py-6 text-center transition-colors ${
                            isDragging
                                ? 'border-primary bg-primary-light/60'
                                : 'border-border bg-surface-muted/40 hover:border-primary-muted hover:bg-primary-light/25'
                        }`}
                    >
                        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                            <Icon name="upload" size={19} />
                        </span>
                        <div className="space-y-0.5">
                            <p className="text-sm font-semibold text-text-primary">
                                {tr('Kéo thả nhiều ảnh vào đây hoặc chọn từ thiết bị')}
                            </p>
                            <p className="text-xs text-text-secondary">
                                {tr('Hỗ trợ tải nhiều ảnh cùng lúc (PNG, JPG · tối đa 5MB / ảnh)')}
                            </p>
                        </div>
                        <Button
                            type="button"
                            variant="secondary"
                            disabled={batchUploadMutation.isPending}
                            onClick={() => fileInputRef.current?.click()}
                            className="mt-1 px-4 py-2 text-xs font-semibold"
                        >
                            <Icon name="plus" size={14} />
                            <span>{tr('Chọn nhiều ảnh')}</span>
                        </Button>
                    </div>
                </div>
            )}

            {selectedImage && (
                <ImageViewer
                    key={selectedImage.id}
                    src={selectedImage.imageUrl}
                    caption={tr('Thư viện ảnh')}
                    onClose={() => setSelectedImage(null)}
                    onPrevious={items.length > 1 ? showPrev : undefined}
                    onNext={items.length > 1 ? showNext : undefined}
                    position={`${currentIndex + 1} / ${items.length}`}
                />
            )}
        </div>
    );
}
