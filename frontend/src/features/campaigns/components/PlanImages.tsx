import type { ChangeEventHandler, Dispatch, RefObject, SetStateAction } from 'react';
import { ApiImage } from '../../../shared/components/ApiImage';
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
                        <span>{tr('Hình ảnh chiến dịch (Ảnh bìa & Thư viện ảnh)')}</span>
                    </h3>
                    <p className="mt-1 text-xs text-text-secondary leading-relaxed">
                        {tr(
                            'Tải lên hình ảnh truyền thông hoặc kế hoạch thực hiện chiến dịch (tối đa 5MB/ảnh, PNG, JPG).',
                        )}
                    </p>
                </div>
                <div>
                    <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        accept="image/png,image/jpeg"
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
                        <span>{tr('Chọn ảnh tải lên')}</span>
                    </Button>
                </div>
            </div>

            {/* Preview grid */}
            {(existingImages && existingImages.length > 0) || pendingImages.length > 0 ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-2">
                    {/* Existing images */}
                    {existingImages?.map((img) => (
                        <div
                            key={img.id}
                            className="relative group aspect-4/3 rounded-xl overflow-hidden border border-border bg-surface-muted"
                        >
                            <ApiImage
                                src={img.imageUrl}
                                alt={img.caption || ''}
                                className="w-full h-full object-cover"
                            />
                            {img.caption && (
                                <div className="absolute inset-x-0 bottom-0 bg-black/60 p-1.5 text-[10px] text-white truncate">
                                    {img.caption}
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    if (confirm(tr('Xóa ảnh này khỏi thư viện?'))) {
                                        onDeleteImage(img.id);
                                    }
                                }}
                                aria-label={tr('Xóa ảnh')}
                                className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/70 text-white transition-colors hover:bg-danger"
                                title={tr('Xóa ảnh')}
                            >
                                <Icon name="close" size={14} />
                            </button>
                        </div>
                    ))}

                    {/* Pending newly picked images */}
                    {pendingImages.map((item) => (
                        <div
                            key={item.id}
                            className="relative group aspect-4/3 rounded-xl overflow-hidden border-2 border-dashed border-primary/50 bg-primary-light/20 flex flex-col justify-between"
                        >
                            <ApiImage
                                src={item.previewUrl}
                                alt="Preview"
                                className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 rounded-md bg-primary text-white text-[9px] font-bold px-1.5 py-0.5 shadow-2xs">
                                {tr('Mới')}
                            </span>
                            <button
                                type="button"
                                onClick={() => {
                                    URL.revokeObjectURL(item.previewUrl);
                                    setPendingImages((prev) =>
                                        prev.filter((p) => p.id !== item.id),
                                    );
                                }}
                                aria-label={tr('Hủy chọn ảnh')}
                                className="absolute right-1.5 top-1.5 inline-flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900/70 text-white transition-colors hover:bg-danger"
                                title={tr('Hủy chọn ảnh')}
                            >
                                <Icon name="close" size={14} />
                            </button>
                            <div className="absolute inset-x-0 bottom-0 bg-white/95 p-1.5 border-t border-border">
                                <input
                                    type="text"
                                    placeholder={tr('Chú thích ảnh (tùy chọn)…')}
                                    value={item.caption}
                                    onChange={(e) => {
                                        const val = e.target.value;
                                        setPendingImages((prev) =>
                                            prev.map((p) =>
                                                p.id === item.id ? { ...p, caption: val } : p,
                                            ),
                                        );
                                    }}
                                    className="w-full text-[11px] rounded bg-surface-muted px-1.5 py-0.5 border border-border focus:outline-primary"
                                />
                            </div>
                        </div>
                    ))}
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
                        {tr('Chưa có ảnh nào được chọn')}
                    </p>
                    <p className="text-xs text-text-secondary">
                        {tr(
                            'Nhấn vào đây để tải ảnh bìa hoặc ảnh hoạt động minh họa cho chiến dịch',
                        )}
                    </p>
                </button>
            )}
        </div>
    );
}
