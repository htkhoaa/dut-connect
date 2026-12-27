import type { ChangeEventHandler, Dispatch, RefObject, SetStateAction } from 'react';
import { ApiImage } from '../../../shared/components/ApiImage';
import { ApiVideo, isVideoContentType } from '../../../shared/components/ApiVideo';
import { Button } from '../../../shared/components/Button';
import { Icon } from '../../../shared/components/Icon';
import { tr, useLanguage } from '../../../shared/lib/i18n';
import type { PendingPlanImage, PlanGalleryImage } from './planTypes';

interface PlanImagesProps {
    existingImages: PlanGalleryImage[] | undefined;
    pendingImages: PendingPlanImage[];
    setPendingImages: Dispatch<SetStateAction<PendingPlanImage[]>>;
    fileInputRef: RefObject<HTMLInputElement | null>;
    handleFilesSelected: ChangeEventHandler<HTMLInputElement>;
    onDeleteImage: (id: string) => void;
}
export function PlanImages({
    existingImages,
    pendingImages,
    setPendingImages,
    fileInputRef,
    handleFilesSelected,
    onDeleteImage,
}: PlanImagesProps) {
    useLanguage();
    return (
        <div className="space-y-4 rounded-2xl border border-border bg-white p-5 shadow-2xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                <div>
                    <h3 className="flex items-center gap-2 text-base font-bold text-text-primary">
                        <Icon name="image" size={18} className="text-primary" />
                        <span>{tr('Thư viện ảnh & video')}</span>
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                        {tr(
                            'Tải lên ảnh hoạt động (PNG, JPG tối đa 5 MB) hoặc video giới thiệu chiến dịch (MP4, WebM, MOV tối đa 25 MB). Tối đa 15 mục, trong đó tối đa 2 video.',
                        )}
                    </p>
                </div>
                <div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg,video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        onChange={handleFilesSelected}
                    />
                    <Button
                        type="button"
                        variant="secondary"
                        className="rounded-xl px-3 py-2 text-xs font-semibold"
                        onClick={() => fileInputRef.current?.click()}
                    >
                        <Icon name="upload" size={14} />
                        <span>{tr('Chọn ảnh / video tải lên')}</span>
                    </Button>
                </div>
            </div>

            {/* Preview grid */}
            {(existingImages && existingImages.length > 0) || pendingImages.length > 0 ? (
                <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3 md:grid-cols-4">
                    {/* Existing media */}
                    {existingImages?.map((img) => {
                        const isVideo = isVideoContentType(img.contentType);
                        return (
                            <div
                                key={img.id}
                                className="group relative aspect-4/3 overflow-hidden rounded-xl border border-border bg-surface-muted"
                            >
                                {isVideo ? (
                                    <>
                                        <ApiVideo
                                            authenticated
                                            src={img.imageUrl}
                                            muted
                                            playsInline
                                            preload="metadata"
                                            className="absolute inset-0 h-full w-full bg-slate-900 object-cover"
                                        />
                                        <span className="pointer-events-none absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                            <Icon name="video" size={10} />
                                            <span>VIDEO</span>
                                        </span>
                                    </>
                                ) : (
                                    <ApiImage
                                        src={img.imageUrl}
                                        alt={tr('Hình ảnh chiến dịch')}
                                        className="h-full w-full object-cover"
                                    />
                                )}
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (confirm(tr('Xóa mục này khỏi thư viện?'))) {
                                            onDeleteImage(img.id);
                                        }
                                    }}
                                    aria-label={isVideo ? tr('Xóa video') : tr('Xóa ảnh')}
                                    className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/70 text-white transition-colors hover:bg-danger"
                                    title={isVideo ? tr('Xóa video') : tr('Xóa ảnh')}
                                >
                                    <Icon name="close" size={14} />
                                </button>
                            </div>
                        );
                    })}

                    {/* Pending newly picked media */}
                    {pendingImages.map((item) => {
                        const isVideo = isVideoContentType(item.contentType || item.file.type);
                        return (
                            <div
                                key={item.id}
                                className="group relative flex aspect-4/3 flex-col justify-between overflow-hidden rounded-xl border-2 border-dashed border-primary/50 bg-primary-light/20"
                            >
                                {isVideo ? (
                                    <video
                                        src={item.previewUrl}
                                        muted
                                        playsInline
                                        preload="metadata"
                                        className="absolute inset-0 h-full w-full bg-slate-900 object-cover"
                                    />
                                ) : (
                                    <ApiImage
                                        src={item.previewUrl}
                                        alt="Preview"
                                        className="h-full w-full object-cover"
                                    />
                                )}
                                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-primary px-1.5 py-0.5 text-[9px] font-bold text-white shadow-2xs">
                                    {isVideo && <Icon name="video" size={10} />}
                                    <span>{tr('Mới')}</span>
                                </span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        URL.revokeObjectURL(item.previewUrl);
                                        setPendingImages((prev) =>
                                            prev.filter((p) => p.id !== item.id),
                                        );
                                    }}
                                    aria-label={tr('Hủy chọn mục này')}
                                    className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/70 text-white transition-colors hover:bg-danger"
                                    title={tr('Hủy chọn mục này')}
                                >
                                    <Icon name="close" size={14} />
                                </button>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface-muted/40 px-4 py-7 text-center transition-colors hover:border-primary-muted hover:bg-primary-light/30"
                >
                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="image" size={20} />
                    </span>
                    <p className="text-xs font-semibold text-text-primary">
                        {tr('Chưa có ảnh hoặc video nào được chọn')}
                    </p>
                    <p className="text-xs text-text-secondary">
                        {tr(
                            'Nhấn vào đây để tải ảnh hoạt động hoặc video minh họa vào thư viện chiến dịch',
                        )}
                    </p>
                </button>
            )}
        </div>
    );
}
