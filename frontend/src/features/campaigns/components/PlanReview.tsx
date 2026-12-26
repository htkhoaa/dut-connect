import { tr, useLanguage } from '../../../shared/lib/i18n';
import { catalogLabel } from '../../../shared/lib/catalogLabels';
import { Button } from '../../../shared/components/Button';
import { Icon } from '../../../shared/components/Icon';
import { isVideoContentType } from '../../../shared/components/ApiVideo';
import { modes } from '../presentation';
import type { Category, FormValues, OrganizationOption } from '../types';
import type { PendingPlanImage } from './planTypes';

interface PlanReviewProps {
    values: FormValues;
    categories: Category[];
    organizations: OrganizationOption[];
    pendingImages: PendingPlanImage[];
    coverPreviewUrl?: string | null;
    hasUploadedCover?: boolean;
    qrPreviewUrl?: string | null;
    hasUploadedQr?: boolean;
    onEditDetails: () => void;
    onEditResources: () => void;
}
export function PlanReview({
    values,
    categories,
    organizations,
    pendingImages,
    coverPreviewUrl,
    hasUploadedCover,
    qrPreviewUrl,
    hasUploadedQr,
    onEditDetails,
    onEditResources,
}: PlanReviewProps) {
    useLanguage();
    return (
        <section className="space-y-4 rounded-2xl border border-border p-5">
            <h3 className="text-lg font-bold">{tr('Kiểm tra kế hoạch trước khi gửi')}</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-3 text-sm">
                <dt>{tr('Tiêu đề')}</dt>
                <dd className="break-words font-semibold">{values.title}</dd>
                <dt>{tr('Đơn vị tổ chức')}</dt>
                <dd>
                    {values.organizerType === 'INDIVIDUAL'
                        ? tr('Cá nhân')
                        : organizations.find((o) => o.id === values.organizationId)?.name}
                </dd>
                <dt>{tr('Danh mục')}</dt>
                <dd>
                    {catalogLabel(categories.find((c) => c.id === values.categoryId)?.name || '')}
                </dd>
                <dt>{tr('Hình thức đóng góp')}</dt>
                <dd>{tr(modes[values.contributionMode as keyof typeof modes])}</dd>
                <dt>{tr('Thời gian')}</dt>
                <dd>
                    {values.startDate} → {values.endDate}
                </dd>
                <dt>{tr('Ảnh bìa chiến dịch')}</dt>
                <dd>
                    {coverPreviewUrl || hasUploadedCover
                        ? tr('Ảnh bìa riêng')
                        : tr('Ảnh bìa mặc định')}
                </dd>
                <dt>{tr('Thư viện ảnh & video')}</dt>
                <dd>{pendingImages.length}</dd>
            </dl>
            <p className="whitespace-pre-wrap break-words text-sm text-text-secondary">
                {values.summary}
            </p>
            <details className="rounded-xl bg-surface-muted p-4 text-sm">
                <summary className="cursor-pointer font-semibold">
                    {tr('Xem nội dung chi tiết')}
                </summary>
                <p className="mt-3 whitespace-pre-wrap break-words">{values.description}</p>
                <p className="mt-3 whitespace-pre-wrap break-words">{values.expectedImpact}</p>
            </details>
            {values.contributionMode !== 'VOLUNTEER_ONLY' && (
                <div className="space-y-3 rounded-xl border border-border bg-surface-muted/40 p-4">
                    <p className="text-sm">
                        {tr('Mục tiêu gây quỹ (VND) *')}:{' '}
                        <strong>{values.fundraisingGoal} VND</strong> · {tr('Hạn gây quỹ *')}:{' '}
                        <strong>{values.fundraisingDeadline}</strong>
                    </p>
                    {qrPreviewUrl ? (
                        <div className="flex items-center gap-3">
                            <img
                                src={qrPreviewUrl}
                                alt={tr('Mã QR nhận giải ngân')}
                                className="h-24 w-24 rounded-xl border border-border bg-white object-contain p-1"
                            />
                            <p className="text-xs font-semibold text-success">
                                {tr('Đã đính kèm mã QR nhận giải ngân')}
                            </p>
                        </div>
                    ) : hasUploadedQr ? (
                        <p className="text-xs font-semibold text-success">
                            {tr('Đã đính kèm mã QR nhận giải ngân')}
                        </p>
                    ) : null}
                </div>
            )}
            {values.contributionMode !== 'DONATION_ONLY' && (
                <p className="text-sm">
                    {tr('Tổng tình nguyện viên *')}: {values.targetVolunteerCount} ·{' '}
                    {tr('Hạn đăng ký')}: {values.applicationDeadline}
                </p>
            )}
            {coverPreviewUrl && (
                <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-text-secondary">
                        {tr('Ảnh bìa chiến dịch')}
                    </p>
                    <img
                        src={coverPreviewUrl}
                        alt={tr('Ảnh bìa chiến dịch')}
                        className="aspect-16/9 w-64 rounded-xl border border-border object-cover"
                    />
                </div>
            )}
            {pendingImages.length > 0 && (
                <div className="flex gap-2 overflow-x-auto">
                    {pendingImages.map((image) =>
                        isVideoContentType(image.contentType || image.file.type) ? (
                            <div
                                key={image.id}
                                className="relative h-24 w-32 shrink-0 overflow-hidden rounded-lg bg-slate-900"
                            >
                                <video
                                    src={image.previewUrl}
                                    muted
                                    playsInline
                                    preload="metadata"
                                    className="h-full w-full object-cover"
                                />
                                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded bg-slate-950/75 px-1.5 py-0.5 text-[9px] font-bold text-white">
                                    <Icon name="video" size={10} />
                                    <span>VIDEO</span>
                                </span>
                            </div>
                        ) : (
                            <img
                                key={image.id}
                                src={image.previewUrl}
                                alt={image.caption || tr('Hình ảnh chiến dịch')}
                                className="h-24 w-32 shrink-0 rounded-lg object-cover"
                            />
                        ),
                    )}
                </div>
            )}
            <div className="flex gap-3">
                <Button type="button" variant="secondary" onClick={onEditDetails}>
                    {tr('Sửa nội dung')}
                </Button>
                <Button type="button" variant="secondary" onClick={onEditResources}>
                    {tr('Sửa thời gian và nguồn lực')}
                </Button>
            </div>
            <p className="text-sm text-text-secondary">
                {tr('Sau khi gửi, theo dõi kết quả xét duyệt trong Đề xuất của tôi.')}
            </p>
        </section>
    );
}
