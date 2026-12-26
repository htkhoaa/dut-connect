import { AttachmentLink } from '../../../shared/components/AttachmentLink';
import { ApiImage } from '../../../shared/components/ApiImage';
import { ImageViewer } from '../../../shared/components/ImageViewer';
import { useLanguage, tr, renderText } from '../../../shared/lib/i18n';
import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../../shared/api/client';
import { vnd } from '../../campaigns/presentation';
import { Card } from '../../../shared/components/Card';
import { Badge, type BadgeTone } from '../../../shared/components/Badge';
import { Button } from '../../../shared/components/Button';
import { Icon } from '../../../shared/components/Icon';
import { PageHeader } from '../../../shared/components/PageHeader';
import { LoadingState } from '../../../shared/components/LoadingState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Dialog } from '../../../shared/components/Dialog';
import { Pagination } from '../../../shared/components/Pagination';
import { errorMessage } from '../../../shared/api/errors';

export interface PayoutCampaign {
    id: string;
    slug: string;
    title: string;
    organizerName: string;
    primaryContactName: string;
    donationBankName: string | null;
    donationAccountNumber: string | null;
    donationAccountHolder: string | null;
    fundraisingGoal: string;
    currentBalance: string;
    campaignStatus: string;
    payoutStatus: 'PENDING_FUNDS' | 'GOAL_REACHED' | 'READY_FOR_PAYOUT' | 'PAID_OUT' | string;
    payoutAmount: string;
    payoutTransferredAt: string | null;
    payoutNote: string | null;
    hasPayoutReceipt: boolean;
    hasDonationQr: boolean;
    version: number;
}

const payoutStatusConfig: Record<string, { label: string; tone: BadgeTone }> = {
    PENDING_FUNDS: { label: 'Đang quyên góp', tone: 'neutral' },
    GOAL_REACHED: { label: 'Đã đạt mục tiêu', tone: 'info' },
    READY_FOR_PAYOUT: { label: 'Đã kết thúc - Chờ giải ngân', tone: 'warning' },
    PAID_OUT: { label: 'Đã giải ngân', tone: 'success' },
};

export function AdminPayoutPage() {
    useLanguage();
    const queryClient = useQueryClient();
    const [page, setPage] = useState(0);
    const [selected, setSelected] = useState<PayoutCampaign | null>(null);
    const [zoomQrCampaign, setZoomQrCampaign] = useState<PayoutCampaign | null>(null);
    const [amount, setAmount] = useState<string>('');
    const [note, setNote] = useState<string>('');
    const [receiptFile, setReceiptFile] = useState<File | null>(null);
    const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);

    useEffect(() => {
        return () => {
            if (receiptPreview) URL.revokeObjectURL(receiptPreview);
        };
    }, [receiptPreview]);

    const { data, isPending, isError, error, refetch } = useQuery({
        queryKey: ['admin', 'payouts'],
        queryFn: async () =>
            (await apiClient.get<PayoutCampaign[]>('/admin/campaign-payouts')).data,
    });

    const pageSize = 6;
    const totalPages = Math.ceil((data?.length ?? 0) / pageSize);
    const safePage = totalPages > 0 ? Math.min(page, totalPages - 1) : 0;
    const pagedData = data ? data.slice(safePage * pageSize, (safePage + 1) * pageSize) : [];

    const payoutMutation = useMutation({
        mutationFn: async ({
            id,
            amount,
            note,
            version,
            file,
        }: {
            id: string;
            amount: string;
            note: string;
            version: number;
            file: File;
        }) => {
            const formData = new FormData();
            formData.append('amount', amount);
            formData.append('version', String(version));
            if (note) formData.append('note', note);
            formData.append('receipt', file);
            return (
                await apiClient.post(`/admin/campaigns/${id}/payout`, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                })
            ).data;
        },
        onSuccess: async () => {
            setSelected(null);
            setReceiptFile(null);
            setReceiptPreview(null);
            setAmount('');
            setNote('');
            await queryClient.invalidateQueries({ queryKey: ['admin', 'payouts'] });
        },
        onError: (err) => {
            setActionError(errorMessage(err));
        },
    });

    const openPayoutModal = (item: PayoutCampaign) => {
        setSelected(item);
        setAmount(item.currentBalance);
        setNote(`Giải ngân tiền quyên góp cho chiến dịch ${item.title}`);
        setReceiptFile(null);
        setReceiptPreview(null);
        setActionError(null);
    };

    const handleReceiptSelected = (file: File | null) => {
        if (receiptPreview) URL.revokeObjectURL(receiptPreview);
        setActionError(null);
        if (!file) {
            setReceiptFile(null);
            setReceiptPreview(null);
            return;
        }
        if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024) {
            setActionError(tr('Chọn ảnh PNG hoặc JPEG không quá 5 MB.'));
            setReceiptFile(null);
            setReceiptPreview(null);
            return;
        }
        setReceiptFile(file);
        setReceiptPreview(URL.createObjectURL(file));
    };

    const handleConfirmPayout = () => {
        if (!selected) return;
        setActionError(null);
        if (
            !/^[0-9]{1,19}$/.test(amount) ||
            BigInt(amount) <= 0n ||
            BigInt(amount) > BigInt(selected.currentBalance)
        ) {
            setActionError(tr('Nhập số tiền VND nguyên lớn hơn 0 và không vượt quá số dư.'));
            return;
        }
        if (!receiptFile) {
            setActionError(tr('Vui lòng tải lên ảnh biên lai chuyển khoản thành công.'));
            return;
        }
        payoutMutation.mutate({
            id: selected.id,
            amount,
            note,
            version: selected.version,
            file: receiptFile,
        });
    };

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('QUẢN TRỊ HỆ THỐNG')}
                title={tr('Quản lý giải ngân quyên góp')}
                description={tr(
                    'Quét mã QR nhận giải ngân của chủ chiến dịch và tải lên biên lai chuyển khoản thành công để hoàn tất đối soát.',
                )}
                actions={
                    <Button variant="secondary" onClick={() => void refetch()} disabled={isPending}>
                        <Icon name="refresh" size={16} />
                        <span>{tr('Làm mới danh sách')}</span>
                    </Button>
                }
            />

            <Card>
                {renderText(
                    isPending ? (
                        <LoadingState message={tr('Đang tải danh sách giải ngân…')} />
                    ) : isError ? (
                        <ErrorState message={errorMessage(error)} onRetry={() => void refetch()} />
                    ) : !data || data.length === 0 ? (
                        <p className="py-8 text-center text-text-secondary">
                            {tr('Chưa có chiến dịch gây quỹ nào.')}
                        </p>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-sm">
                                <thead>
                                    <tr className="border-b border-border text-xs font-semibold uppercase">
                                        <th className="py-3 px-3">
                                            {tr('Tên Campaign / Người tạo')}
                                        </th>
                                        <th className="py-3 px-3">{tr('Mã QR nhận giải ngân')}</th>
                                        <th className="py-3 px-3">{tr('Mục tiêu')}</th>
                                        <th className="py-3 px-3">{tr('Số tiền hiện tại')}</th>
                                        <th className="py-3 px-3">{tr('Trạng thái')}</th>
                                        <th className="py-3 px-3 text-right">{tr('Thao tác')}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border/40">
                                    {pagedData.map((item) => {
                                        const statusCfg = payoutStatusConfig[item.payoutStatus] || {
                                            label: item.payoutStatus,
                                            tone: 'neutral' as const,
                                        };
                                        const isEnded =
                                            ['COMPLETED', 'CLOSED', 'ENDED'].includes(
                                                item.campaignStatus,
                                            ) || item.payoutStatus === 'READY_FOR_PAYOUT';
                                        const hasBalance = BigInt(item.currentBalance || '0') > 0n;
                                        return (
                                            <tr key={item.id}>
                                                <td className="py-3.5 px-3">
                                                    <p className="font-semibold text-text-primary">
                                                        {item.title}
                                                    </p>
                                                    <p className="text-xs text-text-secondary mt-0.5">
                                                        {item.organizerName}
                                                        {item.primaryContactName &&
                                                        item.primaryContactName !==
                                                            item.organizerName
                                                            ? ` · ${item.primaryContactName}`
                                                            : ''}
                                                    </p>
                                                </td>
                                                <td className="py-3.5 px-3">
                                                    {item.hasDonationQr ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => setZoomQrCampaign(item)}
                                                            className="inline-flex items-center gap-1.5 rounded-xl border border-primary-muted bg-primary-light px-2.5 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary hover:text-white"
                                                        >
                                                            <Icon name="qrCode" size={14} />
                                                            <span>{tr('Xem mã QR')}</span>
                                                        </button>
                                                    ) : item.donationAccountNumber ? (
                                                        <div className="text-xs space-y-0.5">
                                                            <p className="font-medium text-text-primary">
                                                                {item.donationBankName ||
                                                                    tr('Ngân hàng')}
                                                            </p>
                                                            <p className="font-mono text-primary font-bold">
                                                                {item.donationAccountNumber}
                                                            </p>
                                                            <p className="text-text-secondary uppercase">
                                                                {item.donationAccountHolder || ''}
                                                            </p>
                                                        </div>
                                                    ) : (
                                                        <span className="text-xs italic text-text-secondary">
                                                            {tr('Chưa tải mã QR')}
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3.5 font-medium text-text-secondary tabular-nums">
                                                    {item.fundraisingGoal &&
                                                    BigInt(item.fundraisingGoal) > 0n
                                                        ? vnd(item.fundraisingGoal)
                                                        : tr('Không đặt')}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3.5 font-bold text-primary tabular-nums">
                                                    {vnd(item.currentBalance)}
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3.5">
                                                    <Badge tone={statusCfg.tone}>
                                                        {renderText(tr(statusCfg.label))}
                                                    </Badge>
                                                </td>
                                                <td className="whitespace-nowrap px-3 py-3.5 text-right">
                                                    {item.payoutStatus === 'PAID_OUT' ? (
                                                        <div className="inline-flex items-center gap-2">
                                                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-success">
                                                                <Icon name="checkCircle" size={14} />
                                                                <span>{tr('Đã giải ngân')}</span>
                                                            </span>
                                                            {item.hasPayoutReceipt && (
                                                                <AttachmentLink
                                                                    className="rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-light"
                                                                    path={`/api/v1/campaigns/${item.id}/payout-receipt`}
                                                                >
                                                                    {tr('Xem biên lai')}
                                                                </AttachmentLink>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="inline-flex flex-col items-end gap-1">
                                                            <Button
                                                                variant="primary"
                                                                onClick={() =>
                                                                    openPayoutModal(item)
                                                                }
                                                                disabled={!isEnded || !hasBalance}
                                                                title={
                                                                    !isEnded
                                                                        ? tr(
                                                                              'Chỉ giải ngân khi chiến dịch kết thúc',
                                                                          )
                                                                        : !hasBalance
                                                                          ? tr(
                                                                                'Số dư hiện tại bằng 0',
                                                                            )
                                                                          : undefined
                                                                }
                                                            >
                                                                {tr('Giải ngân')}
                                                            </Button>
                                                            {!isEnded && (
                                                                <span className="text-[11px] italic text-text-secondary">
                                                                    {tr('Chờ kết thúc chiến dịch')}
                                                                </span>
                                                            )}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ),
                )}
            </Card>

            {totalPages > 1 && (
                <Pagination
                    page={safePage}
                    totalPages={totalPages}
                    hasNext={safePage + 1 < totalPages}
                    hasPrevious={safePage > 0}
                    onPageChange={setPage}
                />
            )}

            {/* MODAL XÁC NHẬN GIẢI NGÂN */}
            {selected && (
                <Dialog
                    open={true}
                    title={tr('Xác nhận giải ngân cho chiến dịch')}
                    busy={payoutMutation.isPending}
                    onClose={() => setSelected(null)}
                    className="max-w-xl max-h-[92vh] overflow-y-auto"
                >
                    <div className="space-y-4">
                        <div className="rounded-2xl border border-primary-muted bg-primary-light/50 p-4 text-sm space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="font-bold text-text-primary">{selected.title}</p>
                                <span className="rounded-full bg-surface px-3 py-1 text-xs font-extrabold text-primary shadow-2xs tabular-nums">
                                    {vnd(selected.currentBalance)}
                                </span>
                            </div>
                            <p className="text-xs text-text-secondary">
                                {tr('Người đại diện:')}{' '}
                                <strong className="text-text-primary">
                                    {selected.primaryContactName || selected.organizerName}
                                </strong>
                            </p>

                            {selected.hasDonationQr ? (
                                <div className="flex flex-col items-center gap-2 rounded-xl border border-border bg-white p-4">
                                    <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                                        <Icon name="qrCode" size={14} />
                                        <span>{tr('Mã QR nhận giải ngân của chủ chiến dịch')}</span>
                                    </p>
                                    <button
                                        type="button"
                                        onClick={() => setZoomQrCampaign(selected)}
                                        className="group relative rounded-xl border border-border p-1.5 transition-shadow hover:shadow-md"
                                        title={tr('Nhấn để phóng to mã QR')}
                                    >
                                        <ApiImage
                                            src={`/api/v1/campaigns/${selected.id}/donation-qr`}
                                            alt={tr('Mã QR nhận giải ngân')}
                                            className="h-56 w-56 rounded-lg object-contain"
                                        />
                                    </button>
                                    <span className="text-[11px] text-text-secondary">
                                        {tr('Quét mã QR bằng ứng dụng ngân hàng để chuyển khoản giải ngân')}
                                    </span>
                                </div>
                            ) : selected.donationAccountNumber ? (
                                <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-white p-3 text-xs">
                                    <div>
                                        <span className="text-text-secondary">{tr('Ngân hàng:')} </span>
                                        <strong>{selected.donationBankName || tr('Chưa có')}</strong>
                                    </div>
                                    <div>
                                        <span className="text-text-secondary">
                                            {tr('Số tài khoản:')}{' '}
                                        </span>
                                        <strong className="font-mono text-primary font-bold">
                                            {selected.donationAccountNumber}
                                        </strong>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-text-secondary">
                                            {tr('Chủ tài khoản:')}{' '}
                                        </span>
                                        <strong>
                                            {selected.donationAccountHolder || tr('Chưa có')}
                                        </strong>
                                    </div>
                                </div>
                            ) : (
                                <p className="rounded-xl border border-warning-border bg-warning-light p-3 text-xs font-medium text-warning">
                                    {tr('Chủ chiến dịch chưa tải lên mã QR nhận giải ngân.')}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label
                                className="block text-xs font-semibold text-text-secondary"
                                htmlFor="payout-amount"
                            >
                                {tr('Số tiền giải ngân (VND)')}
                            </label>
                            <input
                                id="payout-amount"
                                type="text"
                                inputMode="numeric"
                                className="w-full rounded-xl border border-border p-2.5 text-sm font-semibold tabular-nums"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                            />
                        </div>

                        <div className="space-y-2">
                            <label
                                className="block text-xs font-semibold text-text-primary"
                                htmlFor="payout-receipt"
                            >
                                {tr('Biên lai chuyển khoản thành công (bắt buộc) *')}
                            </label>
                            <input
                                id="payout-receipt"
                                type="file"
                                accept="image/png,image/jpeg"
                                required
                                onChange={(e) =>
                                    handleReceiptSelected(e.target.files?.[0] || null)
                                }
                                className="block w-full text-xs text-text-secondary file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-primary-light file:text-primary hover:file:bg-primary-muted cursor-pointer"
                            />
                            {receiptPreview && (
                                <div className="flex items-center gap-3 rounded-xl border border-success-border bg-success-light/40 p-2.5">
                                    <img
                                        src={receiptPreview}
                                        alt={tr('Biên lai chuyển khoản')}
                                        className="h-16 w-16 rounded-lg border border-border bg-white object-cover"
                                    />
                                    <span className="text-xs font-semibold text-success">
                                        {receiptFile?.name}
                                    </span>
                                </div>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <label
                                className="block text-xs font-semibold text-text-secondary"
                                htmlFor="payout-note"
                            >
                                {tr('Ghi chú minh chứng (tùy chọn)')}
                            </label>
                            <textarea
                                id="payout-note"
                                rows={2}
                                className="w-full rounded-xl border border-border p-2.5 text-sm"
                                value={note}
                                onChange={(e) => setNote(e.target.value)}
                            />
                        </div>

                        {actionError && (
                            <p role="alert" className="text-xs text-danger font-medium">
                                {actionError}
                            </p>
                        )}

                        <div className="flex justify-end gap-3 pt-3 border-t border-border">
                            <Button
                                variant="secondary"
                                onClick={() => setSelected(null)}
                                disabled={payoutMutation.isPending}
                            >
                                {tr('Hủy')}
                            </Button>
                            <Button
                                variant="primary"
                                onClick={handleConfirmPayout}
                                disabled={payoutMutation.isPending || !amount || !receiptFile}
                            >
                                {renderText(
                                    payoutMutation.isPending
                                        ? tr('Đang xử lý…')
                                        : tr('Xác nhận đã giải ngân'),
                                )}
                            </Button>
                        </div>
                    </div>
                </Dialog>
            )}

            {zoomQrCampaign && (
                <ImageViewer
                    src={`/api/v1/campaigns/${zoomQrCampaign.id}/donation-qr`}
                    caption={`${tr('Mã QR nhận giải ngân')} · ${zoomQrCampaign.title}`}
                    onClose={() => setZoomQrCampaign(null)}
                />
            )}
        </div>
    );
}
