import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/store';
import type { CampaignDetail } from '../campaigns/types';
import { vnd } from '../campaigns/presentation';
import { useDonationSettings, useDonationMutation } from './hooks';
import * as api from './api';
import { checkoutLink } from './types';
import { Card } from '../../shared/components/Card';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Input } from '../../shared/components/Input';
import { FormField } from '../../shared/components/FormField';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage, apiError } from '../../shared/api/errors';
import { useUserPreferences } from '../settings/preferences';

const QUICK_AMOUNTS = ['50000', '100000', '200000', '500000', '1000000'];

interface ActiveDonation {
    donationId: string;
    amount: string;
    vietQrUrl: string;
    orderCode: string;
    checkoutUrl?: string;
    paymentId?: string;
    accountNumber?: string;
    accountName?: string;
    bankName?: string;
    isDirectPayos?: boolean;
}

export function DonationPanel({ campaign }: { campaign: CampaignDetail }) {
    useLanguage();
    const { user, initialized } = useAuth();
    const settings = useDonationSettings();
    const queryClient = useQueryClient();
    const defaultAnonymous = useUserPreferences((s) => s.defaultAnonymousDonation);
    const f = useForm<{ amount: string }>({ defaultValues: { amount: '100000' } });
    const [anonymous, setAnonymous] = useState(defaultAnonymous);
    const [confirm, setConfirm] = useState<string | null>(null);
    const [activeDonation, setActiveDonation] = useState<ActiveDonation | null>(null);
    const [secondsLeft, setSecondsLeft] = useState(600); // 10 minutes limit
    const [checking, setChecking] = useState(false);
    const [checkMessage, setCheckMessage] = useState<string | null>(null);
    const [isPaid, setIsPaid] = useState(false);
    const [copiedField, setCopiedField] = useState<string | null>(null);

    useEffect(() => {
        if (!activeDonation) {
            setAnonymous(defaultAnonymous);
        }
    }, [defaultAnonymous, activeDonation]);

    const copyToClipboard = (text: string, fieldName: string) => {
        void navigator.clipboard.writeText(text);
        setCopiedField(fieldName);
        setTimeout(() => setCopiedField(null), 2000);
    };

    const mutation = useDonationMutation((input: { amount: string; anonymous: boolean }) =>
        api.create(campaign.id, input.amount, input.anonymous),
    );

    // Reset 10-minute timer when activeDonation is set
    useEffect(() => {
        if (!activeDonation || isPaid) return;
        setSecondsLeft(600);
        const timer = setInterval(() => {
            setSecondsLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [activeDonation, isPaid]);

    // Realtime WebSocket listener for donation settlement (Zero polling)
    useEffect(() => {
        if (!activeDonation || isPaid) return;

        const onDonationEvent = (e: Event) => {
            const event = e as CustomEvent;
            const data = event.detail;
            if (!data) return;

            const isCurrentDonation =
                (data.donationId && data.donationId === activeDonation.donationId) ||
                (data.orderCode && data.orderCode === activeDonation.orderCode);

            if (isCurrentDonation) {
                setIsPaid(true);
                setCheckMessage(tr('Đã nhận được tiền ủng hộ thành công!'));
                if ('vibrate' in navigator) navigator.vibrate([100, 50, 200]);
                void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
                void queryClient.invalidateQueries({ queryKey: ['finance'] });
                void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
                void queryClient.invalidateQueries({
                    queryKey: ['campaign-activities', campaign.id],
                });
                void queryClient.invalidateQueries({ queryKey: ['notifications'] });
                void queryClient.invalidateQueries({ queryKey: ['donations'] });
                void queryClient.invalidateQueries({ queryKey: ['me', 'donations'] });
            }
        };

        window.addEventListener('app:donation_received', onDonationEvent);
        return () => {
            window.removeEventListener('app:donation_received', onDonationEvent);
        };
    }, [activeDonation, isPaid, campaign.id, queryClient]);

    const checkManual = async () => {
        if (!activeDonation) return;
        setChecking(true);
        setCheckMessage(null);
        try {
            let res = await api.detail(activeDonation.donationId);
            if (res.status !== 'PAID' && activeDonation.paymentId) {
                try {
                    res = await api.refresh(activeDonation.paymentId);
                } catch {
                    // ignore
                }
            }
            if (res.status === 'PAID') {
                setIsPaid(true);
                setCheckMessage(tr('Xác nhận thành công! Cảm ơn tấm lòng hảo tâm của bạn.'));
                void queryClient.invalidateQueries({ queryKey: ['campaigns'] });
                void queryClient.invalidateQueries({ queryKey: ['finance'] });
                void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
                void queryClient.invalidateQueries({
                    queryKey: ['campaign-activities', campaign.id],
                });
                void queryClient.invalidateQueries({ queryKey: ['donations'] });
            } else {
                setCheckMessage(
                    tr(
                        'Hệ thống chưa nhận được thông báo chuyển khoản. Vui lòng thử lại sau vài giây sau khi chuyển tiền.',
                    ),
                );
            }
        } catch (e) {
            setCheckMessage(errorMessage(e));
        } finally {
            setChecking(false);
        }
    };

    if (campaign.content.contributionMode === 'VOLUNTEER_ONLY') return null;

    const closed = !['OPEN', 'ACTIVE'].includes(campaign.status)
        ? tr('Chiến dịch hiện không nhận đóng góp tài chính.')
        : campaign.content.fundraisingDeadline &&
            Date.now() >= new Date(campaign.content.fundraisingDeadline).getTime()
          ? tr('Đã hết hạn gây quỹ.')
          : null;

    return (
        <Card className="border border-primary-muted/40 shadow-sm">
            <div className="mb-3 flex items-center gap-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-light text-accent">
                    <Icon name="wallet" size={16} />
                </span>
                <h2 className="text-lg font-bold text-text-primary">
                    {tr('Tiếp sức cho chiến dịch')}
                </h2>
            </div>

            {closed ? (
                <p className="text-sm text-text-secondary">{renderText(closed)}</p>
            ) : !initialized ? (
                <LoadingState />
            ) : !user ? (
                <div className="space-y-3">
                    <p className="text-xs text-text-secondary leading-relaxed">
                        {tr(
                            'Đăng nhập để ủng hộ và lưu lại lịch sử đóng góp của bạn trên hệ thống.',
                        )}
                    </p>
                    <Link
                        className="ui-button ui-button-primary w-full text-center"
                        to="/login"
                        state={{ from: '/campaigns/' + campaign.slug }}
                    >
                        {tr('Đăng nhập để ủng hộ')}
                    </Link>
                </div>
            ) : settings.isPending ? (
                <LoadingState />
            ) : settings.isError ? (
                <ErrorState
                    message={errorMessage(settings.error)}
                    onRetry={() => void settings.refetch()}
                />
            ) : !settings.data.available ? (
                <p role="status" className="text-sm text-text-secondary">
                    {tr(
                        'Cổng thanh toán hiện chưa khả dụng. Bạn vẫn có thể tham gia các hoạt động khác.',
                    )}
                </p>
            ) : isPaid ? (
                <div className="space-y-4 rounded-2xl border border-success-border bg-success-light p-5 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-success shadow-2xs">
                        <Icon name="checkCircle" size={24} />
                    </div>
                    <div>
                        <h3 className="text-base font-bold text-text-primary">
                            {tr('Ủng hộ thành công!')}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                            {tr(
                                'Khoản đóng góp của bạn đã được ghi nhận tự động vào chiến dịch. Cảm ơn sự đồng hành của bạn!',
                            )}
                        </p>
                    </div>
                    <Button
                        variant="secondary"
                        className="w-full text-xs font-semibold"
                        onClick={() => {
                            setActiveDonation(null);
                            setIsPaid(false);
                            setCheckMessage(null);
                        }}
                    >
                        {tr('Tiếp tục ủng hộ')}
                    </Button>
                </div>
            ) : activeDonation && secondsLeft <= 0 ? (
                <div className="ui-banner-enter space-y-4 rounded-2xl border border-warning-border bg-warning-light p-5 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-surface text-warning shadow-2xs">
                        <Icon name="clock" size={22} />
                    </div>
                    <div>
                        <h4 className="text-sm font-bold text-text-primary">
                            {tr('Mã QR đã hết hạn')}
                        </h4>
                        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                            {tr(
                                'Thời gian thanh toán (10 phút) đã kết thúc. Vui lòng tạo mã QR mới để đảm bảo việc xử lý chính xác.',
                            )}
                        </p>
                    </div>
                    <Button
                        variant="accent"
                        className="w-full text-xs font-bold"
                        onClick={() => {
                            setActiveDonation(null);
                            setSecondsLeft(600);
                            setCheckMessage(null);
                        }}
                    >
                        {tr('Tạo mã QR mới')}
                    </Button>
                </div>
            ) : activeDonation ? (
                <div className="space-y-4 rounded-2xl border border-primary-muted bg-primary-light/40 p-4 text-center">
                    <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                            <Icon name="qrCode" size={14} />
                            <span>
                                {activeDonation.isDirectPayos
                                    ? tr('Cổng PayOS Trực Tuyến')
                                    : tr('Mã VietQR tiếp sức')}
                            </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-warning-border bg-warning-light px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                            <span
                                aria-hidden="true"
                                className="h-2 w-2 rounded-full bg-warning"
                            />
                            {tr('Đang chờ xác nhận')}
                        </span>
                    </div>

                    {activeDonation.vietQrUrl && (
                        <div className="flex justify-center py-1">
                            <div className="rounded-2xl border border-border bg-surface p-2.5 shadow-md">
                                <img
                                    src={activeDonation.vietQrUrl || undefined}
                                    alt="Mã VietQR ủng hộ"
                                    className="h-56 w-56 rounded-xl object-contain"
                                />
                            </div>
                        </div>
                    )}

                    {/* 10-Minute Expiry Countdown Bar */}
                    <div className="flex items-center justify-center gap-2 rounded-xl border border-warning-border bg-surface px-3 py-2 text-xs text-text-primary shadow-2xs">
                        <Icon name="clock" size={15} className="text-warning" />
                        <span>{tr('Mã QR hết hạn sau:')}</span>
                        <span className="font-mono text-sm font-extrabold text-warning tabular-nums">
                            {Math.floor(secondsLeft / 60)
                                .toString()
                                .padStart(2, '0')}
                            :{(secondsLeft % 60).toString().padStart(2, '0')}
                        </span>
                    </div>

                    {activeDonation.checkoutUrl && (
                        <a
                            href={activeDonation.checkoutUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="ui-button ui-button-primary w-full text-xs font-bold"
                        >
                            <Icon name="creditCard" size={15} />
                            <span>{tr('Mở trang thanh toán')}</span>
                            <Icon name="externalLink" size={14} />
                        </a>
                    )}

                    <div className="space-y-2 rounded-xl border border-border bg-surface p-3 text-left text-xs">
                        <div className="flex items-center justify-between">
                            <span className="text-text-secondary">{tr('Số tiền:')}</span>
                            <strong className="text-sm font-bold text-primary tabular-nums">
                                {vnd(activeDonation.amount)}
                            </strong>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-text-secondary">{tr('Ngân hàng:')}</span>
                            <span className="font-semibold text-text-primary">
                                {activeDonation.bankName || '—'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-text-secondary">{tr('Số tài khoản:')}</span>
                            <div className="flex items-center gap-1.5">
                                <span className="select-all font-mono font-semibold text-text-primary">
                                    {activeDonation.accountNumber || ''}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        copyToClipboard(
                                            activeDonation.accountNumber || '',
                                            'accountNumber',
                                        )
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                    title={tr('Sao chép số tài khoản')}
                                >
                                    <Icon
                                        name={copiedField === 'accountNumber' ? 'check' : 'copy'}
                                        size={12}
                                    />
                                    <span>
                                        {copiedField === 'accountNumber'
                                            ? tr('Đã chép')
                                            : tr('Chép')}
                                    </span>
                                </button>
                            </div>
                        </div>
                        <div className="flex items-center justify-between">
                            <span className="text-text-secondary">{tr('Chủ tài khoản:')}</span>
                            <span className="font-semibold text-text-primary">
                                {activeDonation.accountName || '—'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-border pt-2">
                            <span className="text-text-secondary">{tr('Nội dung:')}</span>
                            <div className="flex items-center gap-1.5">
                                <span className="select-all rounded bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-bold text-primary">
                                    DUT {activeDonation.orderCode}
                                </span>
                                <button
                                    type="button"
                                    onClick={() =>
                                        copyToClipboard(`DUT ${activeDonation.orderCode}`, 'memo')
                                    }
                                    className="inline-flex items-center gap-1 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                    title={tr('Sao chép nội dung chuyển khoản')}
                                >
                                    <Icon
                                        name={copiedField === 'memo' ? 'check' : 'copy'}
                                        size={12}
                                    />
                                    <span>
                                        {copiedField === 'memo' ? tr('Đã chép') : tr('Chép')}
                                    </span>
                                </button>
                            </div>
                        </div>
                    </div>

                    {checkMessage && (
                        <p
                            role="status"
                            className="rounded-xl border border-warning-border bg-warning-light p-2.5 text-xs font-medium text-warning"
                        >
                            {checkMessage}
                        </p>
                    )}

                    <div className="space-y-2 pt-1">
                        <Button
                            className="w-full text-xs font-bold"
                            disabled={checking}
                            onClick={checkManual}
                        >
                            {checking ? tr('Đang kiểm tra…') : tr('Kiểm tra trạng thái thanh toán')}
                        </Button>
                        {user?.role === 'ADMIN' && (
                            <Button
                                variant="secondary"
                                disabled={checking}
                                className="w-full border-warning-border bg-warning-light text-xs font-bold text-warning hover:bg-warning-light/80"
                                onClick={async () => {
                                    setChecking(true);
                                    setCheckMessage(null);
                                    try {
                                        await api.adminSettle(activeDonation.donationId);
                                        setIsPaid(true);
                                        setCheckMessage(
                                            tr('Quản trị viên đã xác nhận thanh toán thành công!'),
                                        );
                                        void queryClient.invalidateQueries({
                                            queryKey: ['campaigns'],
                                        });
                                        void queryClient.invalidateQueries({
                                            queryKey: ['finance'],
                                        });
                                        void queryClient.invalidateQueries({
                                            queryKey: ['dashboard'],
                                        });
                                        void queryClient.invalidateQueries({
                                            queryKey: ['campaign-activities', campaign.id],
                                        });
                                        void queryClient.invalidateQueries({
                                            queryKey: ['donations'],
                                        });
                                    } catch (e) {
                                        setCheckMessage(errorMessage(e));
                                    } finally {
                                        setChecking(false);
                                    }
                                }}
                            >
                                <Icon name="shield" size={15} />
                                <span>{tr('Xác nhận đã nhận tiền (Dành cho Quản trị viên)')}</span>
                            </Button>
                        )}
                        <div className="flex items-center justify-between px-1 text-xs">
                            <button
                                type="button"
                                className="text-text-secondary transition-colors hover:text-danger hover:underline"
                                onClick={() => {
                                    setActiveDonation(null);
                                    setCheckMessage(null);
                                }}
                            >
                                {tr('← Nhập số tiền khác')}
                            </button>
                            {activeDonation.checkoutUrl && (
                                <a
                                    href={activeDonation.checkoutUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                                >
                                    <span>{tr('Mở trang thanh toán')}</span>
                                    <Icon name="externalLink" size={12} />
                                </a>
                            )}
                        </div>
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <form
                        noValidate
                        className="space-y-4"
                        onSubmit={f.handleSubmit(({ amount }) => {
                            const parsed = z
                                .string()
                                .trim()
                                .regex(/^[0-9]{1,19}$/, tr('Nhập số tiền VND nguyên'))
                                .safeParse(amount);
                            if (!parsed.success) {
                                f.setError('amount', { message: parsed.error.issues[0].message });
                                return;
                            }
                            const n = BigInt(parsed.data);
                            if (
                                n < BigInt(settings.data.minimumVnd) ||
                                n > BigInt(settings.data.maximumVnd)
                            ) {
                                f.setError('amount', {
                                    message: tr('Số tiền nằm ngoài giới hạn đóng góp'),
                                });
                                return;
                            }
                            setConfirm(n.toString());
                        })}
                    >
                        <div>
                            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
                                {tr('Chọn nhanh số tiền:')}
                            </label>
                            <div className="grid grid-cols-3 gap-1.5">
                                {QUICK_AMOUNTS.map((amt) => (
                                    <button
                                        key={amt}
                                        type="button"
                                        aria-pressed={f.watch('amount') === amt}
                                        onClick={() =>
                                            f.setValue('amount', amt, { shouldValidate: true })
                                        }
                                        className={`rounded-lg border px-2 py-2 text-xs font-semibold tabular-nums transition-colors ${
                                            f.watch('amount') === amt
                                                ? 'border-primary bg-primary text-white shadow-xs'
                                                : 'border-border bg-surface text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                        }`}
                                    >
                                        {vnd(amt)}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <FormField
                            id="donation-amount"
                            label={tr('Hoặc tự nhập số tiền đóng góp (VND)')}
                            error={f.formState.errors.amount?.message}
                        >
                            <Input
                                id="donation-amount"
                                inputMode="numeric"
                                maxLength={19}
                                placeholder="Ví dụ: 100000"
                                disabled={mutation.isPending}
                                {...f.register('amount')}
                            />
                        </FormField>

                        <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-muted/40 px-3 py-2.5 transition-colors hover:border-primary/40 hover:bg-primary-light/30">
                            <input
                                type="checkbox"
                                checked={anonymous}
                                disabled={mutation.isPending}
                                onChange={(e) => setAnonymous(e.target.checked)}
                                className="mt-0.5 h-4 w-4 shrink-0 rounded border-border text-primary focus:ring-primary"
                            />
                            <span className="min-w-0 flex-1">
                                <span className="block text-xs font-semibold text-text-primary">
                                    {tr('Ủng hộ ẩn danh')}
                                </span>
                                <span className="mt-0.5 block text-[11px] leading-snug text-text-secondary">
                                    {tr(
                                        'Hiển thị là "Nhà hảo tâm ẩn danh" trong danh sách hoạt động công khai.',
                                    )}
                                </span>
                            </span>
                        </label>

                        {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}

                        <Button
                            type="submit"
                            variant="accent"
                            className="w-full font-bold"
                            disabled={mutation.isPending}
                        >
                            <Icon name="qrCode" size={16} />
                            <span>
                                {mutation.isPending
                                    ? tr('Đang tạo mã VietQR…')
                                    : tr('Tạo mã VietQR ủng hộ')}
                            </span>
                        </Button>
                    </form>

                    <ConfirmDialog
                        open={confirm !== null}
                        title={tr('Xác nhận tạo mã quyên góp?')}
                        message={
                            confirm
                                ? anonymous
                                    ? `${tr('Bạn muốn quyên góp ẩn danh')} ${vnd(confirm)} ${tr('cho chiến dịch này? Hệ thống sẽ tạo mã VietQR động ngay bên dưới để bạn quét chuyển khoản.')}`
                                    : `${tr('Bạn muốn quyên góp')} ${vnd(confirm)} ${tr('cho chiến dịch này? Hệ thống sẽ tạo mã VietQR động ngay bên dưới để bạn quét chuyển khoản.')}`
                                : ''
                        }
                        confirmLabel={tr('Tạo mã QR')}
                        busy={mutation.isPending}
                        onClose={() => setConfirm(null)}
                        onConfirm={() => {
                            if (confirm) {
                                mutation.mutate(
                                    { amount: confirm, anonymous },
                                    {
                                        onSuccess: (r) => {
                                        setConfirm(null);
                                        setIsPaid(r.status === 'PAID');
                                        const orderCode =
                                            r.orderCode || r.donationId.substring(0, 15);
                                        const qrUrl = r.qrCodeUrl || '';
                                        const isDirectPayos = Boolean(
                                            r.checkoutUrl &&
                                            r.checkoutUrl.startsWith('https://pay.payos.vn'),
                                        );
                                        setActiveDonation({
                                            donationId: r.donationId,
                                            amount: confirm,
                                            vietQrUrl: qrUrl,
                                            orderCode: orderCode,
                                            checkoutUrl: checkoutLink(r.checkoutUrl) || undefined,
                                            paymentId: r.paymentTransactionId,
                                            accountNumber: r.accountNumber || undefined,
                                            accountName: r.accountName || undefined,
                                            bankName: r.bankName || undefined,
                                            isDirectPayos,
                                        });
                                    },
                                    onError: (e) => {
                                        setConfirm(null);
                                        for (const field of apiError(e)?.fieldErrors || []) {
                                            if (field.field === 'amount')
                                                f.setError('amount', { message: field.message });
                                        }
                                    },
                                });
                            }
                        }}
                    />
                </div>
            )}
        </Card>
    );
}
