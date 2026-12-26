import { useEffect, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLanguage, tr } from '../../../shared/lib/i18n';
import { Dialog } from '../../../shared/components/Dialog';
import { Button } from '../../../shared/components/Button';
import { Icon } from '../../../shared/components/Icon';
import { Badge } from '../../../shared/components/Badge';
import { LoadingState } from '../../../shared/components/LoadingState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { errorMessage } from '../../../shared/api/errors';
import { errorLabel } from '../../../shared/api/errorLabels';
import type { ContributionMode } from '../types';
import {
    getThankYouRecipients,
    sendThankYou,
    getCertificatePreviewSvg,
    type ThankYouRecipient,
    type CampaignThankYouResponse,
} from '../thankYouApi';

interface Props {
    open: boolean;
    campaignId: string;
    campaignTitle: string;
    mode?: ContributionMode;
    onClose: () => void;
}

export function CampaignThankYouModal({ open, campaignId, campaignTitle, mode, onClose }: Props) {
    useLanguage();
    const [tab, setTab] = useState<'recipients' | 'certificate' | 'message'>('recipients');
    const [certType, setCertType] = useState<'DONATION' | 'VOLUNTEER'>(
        mode === 'VOLUNTEER_ONLY' ? 'VOLUNTEER' : 'DONATION',
    );
    const [recipientFilter, setRecipientFilter] = useState<'ALL' | 'DONATION' | 'VOLUNTEER'>('ALL');
    const [customSubject, setCustomSubject] = useState('');
    const [customMessage, setCustomMessage] = useState('');
    const [sentResult, setSentResult] = useState<CampaignThankYouResponse | null>(null);

    useEffect(() => {
        if (!open) {
            setSentResult(null);
            setTab('recipients');
        }
    }, [open, campaignId]);

    const recipientsQuery = useQuery({
        queryKey: ['campaign-thank-you-recipients', campaignId],
        queryFn: () => getThankYouRecipients(campaignId),
        enabled: open && !sentResult,
    });

    const previewQuery = useQuery({
        queryKey: ['campaign-cert-preview', campaignId, certType],
        queryFn: () => getCertificatePreviewSvg(campaignId, certType),
        enabled: open,
    });

    const sendMutation = useMutation({
        mutationFn: (recipientKeys?: string[]) =>
            sendThankYou(
                campaignId,
                customSubject || undefined,
                customMessage || undefined,
                recipientKeys,
            ),
        onSuccess: (data) => {
            setSentResult((previous) => {
                if (!previous) return data;
                const updated = new Map(
                    previous.recipients.map((r) => [r.contributionType + ':' + r.userId, r]),
                );
                data.recipients.forEach((r) => updated.set(r.contributionType + ':' + r.userId, r));
                const recipients = [...updated.values()];
                const successful = recipients.filter((r) => r.emailSent);
                return {
                    ...data,
                    recipients,
                    totalSent: successful.length,
                    donorsCount: successful.filter((r) => r.contributionType === 'DONATION').length,
                    volunteersCount: successful.filter((r) => r.contributionType === 'VOLUNTEER')
                        .length,
                };
            });
        },
    });

    if (!open) return null;

    const data = recipientsQuery.data;
    const allRecipients: ThankYouRecipient[] = [
        ...(data?.donors ?? []),
        ...(data?.volunteers ?? []),
    ];

    const filteredRecipients = allRecipients.filter((r) => {
        if (recipientFilter === 'ALL') return true;
        return r.contributionType === recipientFilter;
    });

    const totalCount = allRecipients.length;
    const failedRecipients = sentResult?.recipients.filter((r) => !r.emailSent) ?? [];
    const retryableRecipients = failedRecipients.filter((r) => r.errorCode !== 'MAIL_IN_PROGRESS');

    const handleDownloadCert = () => {
        if (!previewQuery.data?.svg) return;
        const blob = new Blob([previewQuery.data.svg], { type: 'image/svg+xml;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Giay-chung-nhan-DUT-${certType.toLowerCase()}-${campaignTitle.slice(0, 20)}.svg`;
        a.click();
        URL.revokeObjectURL(url);
    };

    return (
        <Dialog
            open={open}
            title={tr('Gửi lời cảm ơn & Chứng chỉ xác nhận')}
            onClose={onClose}
            busy={sendMutation.isPending}
            className="max-w-4xl max-h-[90vh] overflow-y-auto"
        >
            {sentResult ? (
                <div className="space-y-5 py-4">
                    <h3
                        className={`text-xl font-bold ${sentResult.totalSent === 0 ? 'text-danger' : failedRecipients.length ? 'text-amber-700' : 'text-success'}`}
                    >
                        {tr(
                            sentResult.totalSent === 0
                                ? 'Chưa gửi được thư cảm ơn'
                                : failedRecipients.length
                                  ? 'Một số thư chưa gửi được'
                                  : 'Đã gửi lời cảm ơn thành công!',
                        )}
                    </h3>
                    <p className="text-sm text-text-secondary">
                        {tr('Dịch vụ email đã tiếp nhận')}{' '}
                        <strong>
                            {sentResult.totalSent} / {sentResult.recipients.length}
                        </strong>{' '}
                        {tr('thư cảm ơn. Người nhận nên kiểm tra cả hộp thư đến và thư rác.')}
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-xl border border-border p-3">
                            <p className="text-xs text-text-secondary">{tr('Ủng hộ tài chính')}</p>
                            <strong className="text-xl">{sentResult.donorsCount}</strong>
                        </div>
                        <div className="rounded-xl border border-border p-3">
                            <p className="text-xs text-text-secondary">{tr('Tình nguyện viên')}</p>
                            <strong className="text-xl">{sentResult.volunteersCount}</strong>
                        </div>
                        <div className="rounded-xl border border-border p-3">
                            <p className="text-xs text-text-secondary">{tr('Chưa gửi được')}</p>
                            <strong className="text-xl text-danger">
                                {failedRecipients.length}
                            </strong>
                        </div>
                    </div>
                    {sentResult.totalSent > 0 && (
                        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
                            {tr(
                                'Thư đã được dịch vụ email tiếp nhận, kèm tệp chứng nhận. Những thư đã gửi thành công sẽ không được gửi trùng khi thử lại.',
                            )}
                        </p>
                    )}
                    {failedRecipients.length > 0 && (
                        <div
                            role="alert"
                            className="space-y-3 rounded-xl border border-danger/20 p-4"
                        >
                            <h4 className="font-semibold">{tr('Các thư chưa gửi được')}</h4>
                            <ul className="max-h-64 space-y-3 overflow-y-auto text-sm">
                                {failedRecipients.map((r) => (
                                    <li key={r.contributionType + r.userId}>
                                        <p className="break-words font-medium">
                                            {r.fullName} — {r.email}
                                        </p>
                                        <p className="mt-1 text-danger">
                                            {tr(
                                                errorLabel(
                                                    r.errorCode || 'MAIL_DELIVERY_FAILED',
                                                    502,
                                                ),
                                            )}
                                        </p>
                                    </li>
                                ))}
                            </ul>
                            {retryableRecipients.length > 0 && (
                                <Button
                                    variant="secondary"
                                    disabled={sendMutation.isPending}
                                    onClick={() =>
                                        sendMutation.mutate(
                                            retryableRecipients.map(
                                                (r) => r.contributionType + ':' + r.userId,
                                            ),
                                        )
                                    }
                                >
                                    {tr(sendMutation.isPending ? 'Đang gửi…' : 'Thử lại thư lỗi')}
                                </Button>
                            )}
                        </div>
                    )}
                    {sendMutation.isError && (
                        <ErrorState message={errorMessage(sendMutation.error)} />
                    )}
                    <div className="flex justify-end">
                        <Button disabled={sendMutation.isPending} onClick={onClose}>
                            {tr('Đóng')}
                        </Button>
                    </div>
                </div>
            ) : recipientsQuery.isPending ? (
                <LoadingState message={tr('Đang tổng hợp danh sách sinh viên đóng góp…')} />
            ) : recipientsQuery.isError ? (
                <ErrorState
                    message={errorMessage(recipientsQuery.error)}
                    onRetry={() => void recipientsQuery.refetch()}
                />
            ) : (
                <div className="space-y-5">
                    {/* Summary statistics bar */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-primary-muted bg-primary-light/60 p-3.5">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-primary shadow-2xs">
                                    <Icon name="wallet" size={18} />
                                </span>
                                <div>
                                    <p className="text-xs font-medium text-text-secondary">
                                        {tr('Sinh viên ủng hộ tài chính')}
                                    </p>
                                    <p className="text-xl font-bold text-primary tabular-nums">
                                        {data?.donorsCount ?? 0} {tr('bạn')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border border-success-border bg-success-light/70 p-3.5">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-success shadow-2xs">
                                    <Icon name="users" size={18} />
                                </span>
                                <div>
                                    <p className="text-xs font-medium text-text-secondary">
                                        {tr('Tình nguyện viên tham gia')}
                                    </p>
                                    <p className="text-xl font-bold text-success tabular-nums">
                                        {data?.volunteersCount ?? 0} {tr('bạn')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border border-warning-border bg-warning-light/70 p-3.5">
                            <div className="flex items-center gap-3">
                                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-warning shadow-2xs">
                                    <Icon name="mail" size={18} />
                                </span>
                                <div>
                                    <p className="text-xs font-medium text-text-secondary">
                                        {tr('Tổng sinh viên sẽ tri ân')}
                                    </p>
                                    <p className="text-xl font-bold text-warning tabular-nums">
                                        {totalCount} {tr('sinh viên')}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Navigation tabs */}
                    <div
                        role="tablist"
                        aria-label={tr('Thư cảm ơn & Chứng chỉ')}
                        className="flex flex-wrap gap-2 border-b border-border pb-3"
                    >
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'recipients'}
                            onClick={() => setTab('recipients')}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                                tab === 'recipients'
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'bg-surface-muted text-text-secondary hover:bg-border hover:text-text-primary'
                            }`}
                        >
                            <Icon name="users" size={14} />
                            <span>
                                {tr('Danh sách nhận tri ân')} ({totalCount})
                            </span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'certificate'}
                            onClick={() => setTab('certificate')}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                                tab === 'certificate'
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'bg-surface-muted text-text-secondary hover:bg-border hover:text-text-primary'
                            }`}
                        >
                            <Icon name="award" size={14} />
                            <span>{tr('Xem trước chứng chỉ DUT')}</span>
                        </button>
                        <button
                            type="button"
                            role="tab"
                            aria-selected={tab === 'message'}
                            onClick={() => setTab('message')}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                                tab === 'message'
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'bg-surface-muted text-text-secondary hover:bg-border hover:text-text-primary'
                            }`}
                        >
                            <Icon name="edit" size={14} />
                            <span>{tr('Nội dung thư cảm ơn')}</span>
                        </button>
                    </div>

                    {/* Tab 1: Recipients List */}
                    {tab === 'recipients' && (
                        <div className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setRecipientFilter('ALL')}
                                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                            recipientFilter === 'ALL'
                                                ? 'bg-text-primary text-surface'
                                                : 'bg-surface-muted text-text-secondary hover:bg-border'
                                        }`}
                                    >
                                        {tr('Tất cả')} ({totalCount})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setRecipientFilter('DONATION')}
                                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                                            recipientFilter === 'DONATION'
                                                ? 'bg-primary text-white'
                                                : 'bg-surface-muted text-text-secondary hover:bg-border'
                                        }`}
                                    >
                                        {tr('Ủng hộ tài chính')} ({data?.donorsCount ?? 0})
                                    </button>
                                    <button
                                        type="button"
                                        aria-pressed={recipientFilter === 'VOLUNTEER'}
                                        onClick={() => setRecipientFilter('VOLUNTEER')}
                                        className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                                            recipientFilter === 'VOLUNTEER'
                                                ? 'bg-success text-white'
                                                : 'bg-surface-muted text-text-secondary hover:bg-border'
                                        }`}
                                    >
                                        {tr('Tình nguyện viên')} ({data?.volunteersCount ?? 0})
                                    </button>
                                </div>
                                <span className="text-xs text-text-secondary">
                                    {tr('Kèm chứng chỉ xác nhận có chữ ký & con dấu')}
                                </span>
                            </div>

                            {filteredRecipients.length === 0 ? (
                                <div className="rounded-xl border border-dashed border-border py-8 text-center text-sm text-text-secondary">
                                    {tr('Không có sinh viên nào trong mục này.')}
                                </div>
                            ) : (
                                <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-xl border border-border">
                                    <table className="w-full min-w-[520px] text-left text-xs">
                                        <thead className="sticky top-0 z-10 border-b border-border">
                                            <tr>
                                                <th className="p-2.5 font-semibold">
                                                    {tr('Họ và tên')}
                                                </th>
                                                <th className="p-2.5 font-semibold">
                                                    {tr('MSSV')}
                                                </th>
                                                <th className="p-2.5 font-semibold">
                                                    {tr('Email')}
                                                </th>
                                                <th className="p-2.5 font-semibold">
                                                    {tr('Hình thức')}
                                                </th>
                                                <th className="p-2.5 font-semibold text-right">
                                                    {tr('Chi tiết')}
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border/40">
                                            {filteredRecipients.map((r, i) => (
                                                <tr
                                                    key={
                                                        r.userId +
                                                        '-' +
                                                        r.contributionType +
                                                        '-' +
                                                        i
                                                    }
                                                >
                                                    <td className="p-2.5 font-medium text-text-primary">
                                                        {r.fullName}
                                                    </td>
                                                    <td className="p-2.5 font-mono text-text-secondary">
                                                        {r.studentId}
                                                    </td>
                                                    <td className="p-2.5 text-text-secondary truncate max-w-[150px]">
                                                        {r.email}
                                                    </td>
                                                    <td className="p-2.5">
                                                        <Badge
                                                            tone={
                                                                r.contributionType === 'DONATION'
                                                                    ? 'neutral'
                                                                    : 'success'
                                                            }
                                                        >
                                                            {r.contributionType === 'DONATION'
                                                                ? tr('Ủng hộ tài chính')
                                                                : tr('Tình nguyện viên')}
                                                        </Badge>
                                                    </td>
                                                    <td className="p-2.5 font-semibold text-right text-text-primary">
                                                        {r.detail}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Tab 2: Certificate Preview */}
                    {tab === 'certificate' && (
                        <div className="space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-muted p-2.5 rounded-xl">
                                <div className="flex flex-wrap gap-2">
                                    <button
                                        type="button"
                                        aria-pressed={certType === 'DONATION'}
                                        onClick={() => setCertType('DONATION')}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            certType === 'DONATION'
                                                ? 'bg-primary text-white shadow-xs'
                                                : 'text-text-secondary hover:text-text-primary'
                                        }`}
                                    >
                                        <Icon name="wallet" size={14} />
                                        <span>{tr('Mẫu: Chứng chỉ Ủng hộ tài chính')}</span>
                                    </button>
                                    <button
                                        type="button"
                                        aria-pressed={certType === 'VOLUNTEER'}
                                        onClick={() => setCertType('VOLUNTEER')}
                                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                                            certType === 'VOLUNTEER'
                                                ? 'bg-success text-white shadow-xs'
                                                : 'text-text-secondary hover:text-text-primary'
                                        }`}
                                    >
                                        <Icon name="award" size={14} />
                                        <span>{tr('Mẫu: Chứng chỉ Tham gia tình nguyện')}</span>
                                    </button>
                                </div>

                                <Button
                                    variant="secondary"
                                    onClick={handleDownloadCert}
                                    className="text-xs py-1 px-2.5"
                                >
                                    <Icon name="file" size={14} />
                                    {tr('Tải file SVG mẫu')}
                                </Button>
                            </div>

                            {previewQuery.isPending ? (
                                <LoadingState message={tr('Đang kết xuất chứng chỉ DUT…')} />
                            ) : previewQuery.isError ? (
                                <ErrorState message={errorMessage(previewQuery.error)} />
                            ) : previewQuery.data?.svg ? (
                                <div className="overflow-hidden rounded-xl border border-border bg-white shadow-md p-1">
                                    <div className="flex max-h-[380px] aspect-[16/11] w-full items-center justify-center overflow-hidden">
                                        <img
                                            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewQuery.data.svg)}`}
                                            alt={tr('Xem trước chứng chỉ DUT')}
                                            className="h-full w-full object-contain"
                                        />
                                    </div>
                                    <div className="flex items-center justify-center gap-1.5 border-t border-border bg-surface-muted/60 p-2.5 text-center text-xs text-text-secondary">
                                        <Icon name="checkCircle" size={14} className="text-success" />
                                        <span>
                                            {tr(
                                                'Mỗi sinh viên sẽ nhận được chứng chỉ cá nhân hóa với họ tên, MSSV, đóng góp cụ thể và con dấu đỏ Trường ĐH Bách khoa.',
                                            )}
                                        </span>
                                    </div>
                                </div>
                            ) : null}
                        </div>
                    )}

                    {/* Tab 3: Message Customization */}
                    {tab === 'message' && (
                        <div className="space-y-3">
                            <div>
                                <label
                                    htmlFor="thankyou-subject"
                                    className="mb-1 block text-xs font-semibold text-text-secondary"
                                >
                                    {tr('Tiêu đề email cảm ơn (Tùy chọn)')}
                                </label>
                                <input
                                    id="thankyou-subject"
                                    type="text"
                                    value={customSubject}
                                    onChange={(e) => setCustomSubject(e.target.value)}
                                    placeholder={`[DUT Connect] Thư cảm ơn & Chứng nhận tham gia: ${campaignTitle}`}
                                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:ring-3 focus:ring-primary/20"
                                />
                            </div>

                            <div>
                                <label
                                    htmlFor="thankyou-message"
                                    className="mb-1 block text-xs font-semibold text-text-secondary"
                                >
                                    {tr('Lời nhắn riêng từ Ban Tổ chức (Tùy chọn)')}
                                </label>
                                <textarea
                                    id="thankyou-message"
                                    rows={4}
                                    value={customMessage}
                                    onChange={(e) => setCustomMessage(e.target.value)}
                                    placeholder={tr(
                                        'Nhập thêm lời nhắn gửi, lời chúc hoặc ghi chú đặc biệt từ Ban Tổ chức gửi đến các bạn sinh viên...',
                                    )}
                                    className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text-primary focus:border-primary focus:ring-3 focus:ring-primary/20"
                                />
                            </div>

                            <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 text-xs text-primary/90 space-y-1">
                                <p className="font-semibold">
                                    {tr('Cấu trúc email được gửi tự động:')}
                                </p>
                                <p>
                                    •{' '}
                                    {tr(
                                        'Thư cảm ơn trang trọng với nhận diện thương hiệu Trường Đại học Bách khoa - ĐHĐN.',
                                    )}
                                </p>
                                <p>
                                    •{' '}
                                    {tr(
                                        'Kèm hình ảnh Giấy chứng nhận tham gia chính thức (đính kèm tệp PNG và hiển thị trong email).',
                                    )}
                                </p>
                                <p>
                                    •{' '}
                                    {tr(
                                        'Gửi thông báo realtime đến chuông thông báo trong ứng dụng.',
                                    )}
                                </p>
                            </div>
                        </div>
                    )}

                    {sendMutation.isError && (
                        <div className="pt-2">
                            <ErrorState message={errorMessage(sendMutation.error)} />
                        </div>
                    )}

                    {/* Action buttons footer */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                        <div className="text-xs text-text-secondary">
                            {totalCount > 0 ? (
                                <span>
                                    {tr('Sẵn sàng gửi email đến')} <strong>{totalCount}</strong>{' '}
                                    {tr('sinh viên.')}
                                </span>
                            ) : (
                                <span>
                                    {tr('Chưa ghi nhận sinh viên đóng góp cho chiến dịch này.')}
                                </span>
                            )}
                        </div>

                        <div className="flex gap-2">
                            <Button
                                variant="secondary"
                                onClick={onClose}
                                disabled={sendMutation.isPending}
                            >
                                {tr('Hủy')}
                            </Button>
                            <Button
                                variant="primary"
                                onClick={() => sendMutation.mutate(undefined)}
                                disabled={sendMutation.isPending || totalCount === 0}
                                className="font-semibold shadow-xs"
                            >
                                {sendMutation.isPending ? (
                                    <span className="flex items-center gap-1.5">
                                        <Icon name="clock" size={14} className="animate-spin" />
                                        {tr('Đang gửi email & chứng chỉ…')}
                                    </span>
                                ) : (
                                    <span className="flex items-center gap-1.5">
                                        <Icon name="mail" size={15} />
                                        <span>
                                            {tr('Gửi thư cảm ơn & Chứng chỉ')} ({totalCount})
                                        </span>
                                    </span>
                                )}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </Dialog>
    );
}
