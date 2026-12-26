import { useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLanguage, tr } from '../../../shared/lib/i18n';
import { apiClient } from '../../../shared/api/client';
import { errorMessage } from '../../../shared/api/errors';
import { ApiImage } from '../../../shared/components/ApiImage';
import { ImageViewer } from '../../../shared/components/ImageViewer';
import { Button } from '../../../shared/components/Button';
import { Icon } from '../../../shared/components/Icon';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { ErrorState } from '../../../shared/components/ErrorState';
import { campaignVisual } from '../visuals';
import type { CampaignDetail } from '../types';

const MAX_COVER_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/png', 'image/jpeg']);

export function CampaignCoverCard({ campaign: c }: { campaign: CampaignDetail }) {
    useLanguage();
    const qc = useQueryClient();
    const inputRef = useRef<HTMLInputElement>(null);
    const [fileError, setFileError] = useState('');
    const [showPreview, setShowPreview] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const editable = c.canManage && !['COMPLETED', 'CANCELLED'].includes(c.status);
    const fallback = campaignVisual(c.categoryName, c.content.title);
    const coverSrc = c.hasCoverImage
        ? `/api/v1/campaigns/${c.id}/cover-image?v=${c.version}`
        : fallback.image;

    const invalidate = () => {
        void qc.invalidateQueries({ queryKey: ['campaign', c.id] });
        void qc.invalidateQueries({ queryKey: ['campaign', c.slug] });
        void qc.invalidateQueries({ queryKey: ['campaigns'] });
    };

    const uploadMutation = useMutation({
        mutationFn: async (file: File) => {
            const formData = new FormData();
            formData.append('file', file);
            await apiClient.post(`/campaigns/${c.id}/cover-image`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
        },
        onSuccess: () => {
            setFileError('');
            invalidate();
        },
        onSettled: () => {
            if (inputRef.current) inputRef.current.value = '';
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async () => {
            await apiClient.delete(`/campaigns/${c.id}/cover-image`);
        },
        onSuccess: () => {
            setFileError('');
            invalidate();
        },
    });

    const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!ALLOWED_TYPES.has(file.type) || file.size > MAX_COVER_SIZE) {
            setFileError(tr('Chọn ảnh bìa PNG hoặc JPEG không quá 5 MB.'));
            if (inputRef.current) inputRef.current.value = '';
            return;
        }
        setFileError('');
        uploadMutation.mutate(file);
    };

    const busy = uploadMutation.isPending || deleteMutation.isPending;

    return (
        <div className="overflow-hidden rounded-3xl border border-border bg-surface p-5 shadow-sm sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="camera" size={19} />
                    </span>
                    <div>
                        <h2 className="text-lg font-bold tracking-tight text-text-primary">
                            {tr('Ảnh bìa chiến dịch')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {c.hasCoverImage
                                ? tr('Hiển thị tách biệt với thư viện ảnh & video của chiến dịch.')
                                : tr(
                                      'Đang dùng ảnh bìa mặc định theo danh mục. Bạn có thể tải lên ảnh bìa riêng.',
                                  )}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => setShowPreview(true)}
                    >
                        <Icon name="eye" size={14} />
                        <span>{tr('Xem ảnh bìa')}</span>
                    </Button>
                    {editable && (
                        <>
                            <input
                                ref={inputRef}
                                type="file"
                                accept="image/png,image/jpeg"
                                className="hidden"
                                onChange={handleFileSelected}
                            />
                            <Button
                                type="button"
                                variant="primary"
                                disabled={busy}
                                onClick={() => inputRef.current?.click()}
                                className="px-3.5 py-1.5 text-xs font-semibold"
                            >
                                <Icon name="upload" size={14} />
                                <span>
                                    {uploadMutation.isPending
                                        ? tr('Đang tải lên…')
                                        : c.hasCoverImage
                                          ? tr('Đổi ảnh bìa')
                                          : tr('Tải ảnh bìa')}
                                </span>
                            </Button>
                            {c.hasCoverImage && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    disabled={busy}
                                    onClick={() => setConfirmDelete(true)}
                                    className="border-danger/30 px-3 py-1.5 text-xs text-danger hover:bg-danger-light"
                                >
                                    <Icon name="trash" size={14} />
                                    <span>{tr('Xóa ảnh bìa')}</span>
                                </Button>
                            )}
                        </>
                    )}
                </div>
            </div>

            {(fileError || uploadMutation.isError || deleteMutation.isError) && (
                <div className="mb-4">
                    <ErrorState
                        message={
                            fileError || errorMessage(uploadMutation.error || deleteMutation.error)
                        }
                    />
                </div>
            )}

            <div className="max-w-lg">
                <button
                    type="button"
                    onClick={() => setShowPreview(true)}
                    aria-label={tr('Xem ảnh bìa')}
                    className="group relative block aspect-16/9 w-full overflow-hidden rounded-2xl border border-border bg-surface-muted shadow-xs"
                >
                    <ApiImage
                        src={coverSrc}
                        alt={fallback.alt}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                    <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full border border-white/25 bg-slate-950/65 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
                        {c.hasCoverImage ? tr('Ảnh bìa riêng') : tr('Ảnh bìa mặc định')}
                    </span>
                </button>
            </div>

            {showPreview && (
                <ImageViewer
                    src={coverSrc}
                    caption={tr('Ảnh bìa chiến dịch')}
                    onClose={() => setShowPreview(false)}
                />
            )}

            <ConfirmDialog
                open={confirmDelete}
                title={tr('Xóa ảnh bìa riêng?')}
                message={tr(
                    'Ảnh bìa sẽ quay về ảnh mặc định theo danh mục. Thư viện ảnh & video của chiến dịch không bị ảnh hưởng.',
                )}
                confirmLabel={tr('Xóa ảnh bìa')}
                busy={deleteMutation.isPending}
                onClose={() => setConfirmDelete(false)}
                onConfirm={() => {
                    deleteMutation.mutate(undefined, {
                        onSettled: () => setConfirmDelete(false),
                    });
                }}
            />
        </div>
    );
}
