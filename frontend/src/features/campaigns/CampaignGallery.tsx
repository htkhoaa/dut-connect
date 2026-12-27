import { ImageViewer } from '../../shared/components/ImageViewer';
import { ApiImage } from '../../shared/components/ApiImage';
import { ApiVideo, isVideoContentType } from '../../shared/components/ApiVideo';
import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage, tr } from '../../shared/lib/i18n';
import { apiClient } from '../../shared/api/client';
import { Icon } from '../../shared/components/Icon';
import { Button } from '../../shared/components/Button';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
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
    contentType?: string;
}

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MAX_VIDEO_SIZE = 25 * 1024 * 1024;
const MAX_GALLERY_ITEMS = 15;
const MAX_GALLERY_VIDEOS = 2;
const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg']);
const ALLOWED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const ACCEPT_MEDIA = 'image/png,image/jpeg,video/mp4,video/webm,video/quicktime';

function isValidGalleryFile(file: File): boolean {
    if (ALLOWED_IMAGE_TYPES.has(file.type)) return file.size <= MAX_IMAGE_SIZE;
    if (ALLOWED_VIDEO_TYPES.has(file.type)) return file.size <= MAX_VIDEO_SIZE;
    return false;
}

export function CampaignGallery({
    campaignId,
    canManage = false,
}: {
    campaignId: string;
    canManage?: boolean;
}) {
    useLanguage();
    const qc = useQueryClient();
    const [selectedItem, setSelectedItem] = useState<GalleryItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<GalleryItem | null>(null);
    const [showAll, setShowAll] = useState(false);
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
                            timeout: 120_000,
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
            if (selectedItem) setSelectedItem(null);
        },
    });

    const handleFiles = (fileList: FileList | File[]) => {
        const picked = Array.from(fileList);
        if (picked.length === 0) return;

        setFileError('');
        batchUploadMutation.reset();

        const valid: File[] = [];
        const invalidNames: string[] = [];
        const errors: string[] = [];
        const existingItems = query.data ?? [];
        let projectedTotal = existingItems.length;
        let projectedVideos = existingItems.filter((item) =>
            isVideoContentType(item.contentType),
        ).length;
        let totalLimitHit = false;
        let videoLimitHit = false;

        for (const file of picked) {
            if (!isValidGalleryFile(file)) {
                invalidNames.push(file.name);
                continue;
            }
            const isVideo = ALLOWED_VIDEO_TYPES.has(file.type);
            if (projectedTotal >= MAX_GALLERY_ITEMS) {
                totalLimitHit = true;
                continue;
            }
            if (isVideo && projectedVideos >= MAX_GALLERY_VIDEOS) {
                videoLimitHit = true;
                continue;
            }
            projectedTotal += 1;
            if (isVideo) projectedVideos += 1;
            valid.push(file);
        }

        if (invalidNames.length > 0) {
            errors.push(
                `${tr('Chọn ảnh PNG/JPEG (tối đa 5 MB) hoặc video MP4/WebM/MOV (tối đa 25 MB).')} (${invalidNames.join(', ')})`,
            );
        }
        if (totalLimitHit) {
            errors.push(
                `${tr('Thư viện chỉ cho phép tối đa')} ${MAX_GALLERY_ITEMS} ${tr('tệp (ảnh & video).')}`,
            );
        }
        if (videoLimitHit) {
            errors.push(
                `${tr('Thư viện chỉ cho phép tối đa')} ${MAX_GALLERY_VIDEOS} ${tr('video.')}`,
            );
        }
        if (errors.length > 0) {
            setFileError(errors.join(' '));
        }

        if (valid.length > 0) {
            batchUploadMutation.mutate(valid);
        } else if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const items = query.data ?? [];
    const currentIndex = selectedItem ? items.findIndex((x) => x.id === selectedItem.id) : -1;

    const showPrev = () => {
        if (items.length <= 1) return;
        const prevIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        setSelectedItem(items[prevIndex]);
    };

    const showNext = () => {
        if (items.length <= 1) return;
        const nextIndex = currentIndex >= items.length - 1 ? 0 : currentIndex + 1;
        setSelectedItem(items[nextIndex]);
    };

    useEffect(() => {
        if (!selectedItem) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setSelectedItem(null);
                return;
            }
            if (e.target instanceof HTMLVideoElement) return;
            if (e.key === 'ArrowLeft') showPrev();
            else if (e.key === 'ArrowRight') showNext();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedItem, currentIndex, items]);

    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );
    if (items.length === 0 && !canManage) return null;

    const videoCount = items.filter((item) => isVideoContentType(item.contentType)).length;
    const photoCount = items.length - videoCount;
    const countLabel =
        photoCount > 0 && videoCount > 0
            ? `${photoCount} ${tr('hình ảnh')} · ${videoCount} ${tr('video')}`
            : videoCount > 0
              ? `${videoCount} ${tr('video')}`
              : `${photoCount} ${tr('hình ảnh')}`;

    const limit = 8;
    const isCollapsed = !showAll && items.length > limit;
    const visibleItems = isCollapsed ? items.slice(0, limit) : items;
    const remainingCount = isCollapsed ? items.length - limit : 0;

    const renderMediaTile = (
        item: GalleryItem,
        {
            containerClass,
            deletePosClass,
            deleteIconSize = 14,
            isOverflowTile = false,
            scaleClass = 'group-hover:scale-105',
        }: {
            containerClass: string;
            deletePosClass: string;
            deleteIconSize?: number;
            isOverflowTile?: boolean;
            scaleClass?: string;
        },
    ) => {
        const isVideo = isVideoContentType(item.contentType);
        return (
            <div
                key={item.id}
                className={`group relative overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs ${containerClass}`}
            >
                <button
                    type="button"
                    onClick={() => (isOverflowTile ? setShowAll(true) : setSelectedItem(item))}
                    aria-label={isVideo ? tr('Xem video chiến dịch') : tr('Xem ảnh chiến dịch')}
                    className="absolute inset-0 block h-full w-full"
                >
                    {isVideo ? (
                        <ApiVideo
                            src={item.imageUrl}
                            muted
                            playsInline
                            preload="metadata"
                            className={`h-full w-full bg-slate-900 object-cover transition-transform duration-500 ${scaleClass}`}
                        />
                    ) : (
                        <ApiImage
                            src={item.imageUrl}
                            alt={tr('Hình ảnh chiến dịch')}
                            loading="lazy"
                            className={`h-full w-full object-cover transition-transform duration-500 ${scaleClass}`}
                        />
                    )}
                    {isVideo && !isOverflowTile && (
                        <>
                            <span className="pointer-events-none absolute left-2 top-2 inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold tracking-wide text-white backdrop-blur-xs">
                                <Icon name="video" size={11} />
                                <span>VIDEO</span>
                            </span>
                            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-950/20 transition-colors group-hover:bg-slate-950/35">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/40 bg-slate-950/70 text-white shadow-lg backdrop-blur-xs transition-transform duration-200 group-hover:scale-110 group-hover:bg-primary/90">
                                    <Icon name="play" size={18} className="translate-x-0.5" />
                                </span>
                            </span>
                        </>
                    )}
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
                            setDeleteTarget(item);
                        }}
                        aria-label={isVideo ? tr('Xóa video') : tr('Xóa ảnh')}
                        className={`absolute ${deletePosClass} z-10 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/75 text-white opacity-100 transition-opacity hover:bg-danger sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100`}
                        title={isVideo ? tr('Xóa video') : tr('Xóa ảnh')}
                    >
                        <Icon name="trash" size={deleteIconSize} />
                    </button>
                )}
            </div>
        );
    };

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
                            {tr('Thư viện ảnh & video')}
                        </h2>
                        {items.length > 0 && (
                            <p className="text-xs font-medium text-text-secondary tabular-nums">
                                {countLabel}
                            </p>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {items.length > limit && (
                        <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            onClick={() => setShowAll((prev) => !prev)}
                        >
                            {showAll ? tr('Thu gọn') : `${tr('Xem tất cả')} (${items.length})`}
                        </Button>
                    )}
                    {canManage && (
                        <>
                            <input
                                ref={fileInputRef}
                                type="file"
                                multiple
                                accept={ACCEPT_MEDIA}
                                className="hidden"
                                onChange={(e) => {
                                    if (e.target.files?.length) {
                                        handleFiles(e.target.files);
                                    }
                                }}
                            />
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
                                        ? `${tr('Đang tải lên…')} (${uploadProgress.done}/${uploadProgress.total})`
                                        : tr('Chọn ảnh / video tải lên')}
                                </span>
                            </Button>
                        </>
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

            {/* Showcase Gallery Grid */}
            {items.length === 0 ? (
                <p className="py-6 text-center text-sm text-text-secondary">
                    {tr('Chưa có hình ảnh hoặc video nào được tải lên cho chiến dịch này.')}
                </p>
            ) : items.length === 1 ? (
                <div className="max-w-md">
                    {renderMediaTile(items[0], {
                        containerClass: 'aspect-4/3',
                        deletePosClass: 'right-2.5 top-2.5',
                        scaleClass: 'group-hover:scale-[1.03]',
                    })}
                </div>
            ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                    {visibleItems.map((item, idx) => {
                        const isOverflowTile =
                            isCollapsed && remainingCount > 0 && idx === limit - 1;
                        return renderMediaTile(item, {
                            containerClass: 'aspect-4/3',
                            deletePosClass: 'right-2 top-2',
                            deleteIconSize: 14,
                            isOverflowTile,
                        });
                    })}
                </div>
            )}

            {selectedItem && (
                <ImageViewer
                    key={selectedItem.id}
                    src={selectedItem.imageUrl}
                    contentType={selectedItem.contentType}
                    caption={tr('Thư viện ảnh & video')}
                    onClose={() => setSelectedItem(null)}
                    onPrevious={items.length > 1 ? showPrev : undefined}
                    onNext={items.length > 1 ? showNext : undefined}
                    position={`${currentIndex + 1} / ${items.length}`}
                    thumbnails={items.map((x) => ({
                        id: x.id,
                        src: x.imageUrl,
                        contentType: x.contentType,
                    }))}
                    activeIndex={currentIndex}
                    onSelectIndex={(idx) => setSelectedItem(items[idx])}
                />
            )}
            <ConfirmDialog
                open={deleteTarget !== null}
                title={
                    isVideoContentType(deleteTarget?.contentType) ? tr('Xóa video') : tr('Xóa ảnh')
                }
                message={tr('Xóa mục này khỏi thư viện?')}
                confirmLabel={tr('Xóa')}
                busy={deleteMutation.isPending}
                onClose={() => setDeleteTarget(null)}
                onConfirm={() => {
                    if (deleteTarget) {
                        deleteMutation.mutate(deleteTarget.id, {
                            onSettled: () => setDeleteTarget(null),
                        });
                    }
                }}
            />
        </div>
    );
}
