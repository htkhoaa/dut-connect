import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import { Link } from 'react-router-dom';
import type { Donation, DonationStatus } from './types';
import { donationStatuses, checkoutLink } from './types';
import { vnd } from '../campaigns/presentation';
import { useDonationMutation } from './hooks';
import * as api from './api';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';

const accentByStatus: Record<DonationStatus, string> = {
    PAID: 'bg-emerald-500',
    CREATED: 'bg-amber-400',
    PENDING_PAYMENT: 'bg-amber-500',
    FAILED: 'bg-rose-500',
    CANCELLED: 'bg-slate-400',
    REFUNDED: 'bg-sky-500',
};

export function DonationCard({ donation: d }: { donation: Donation }) {
    useLanguage();
    const refresh = useDonationMutation((id: string) => api.refresh(id));
    const p = d.payments[0];
    const pending = d.status === 'CREATED' || d.status === 'PENDING_PAYMENT';
    const link = pending ? checkoutLink(p?.checkoutUrl || null) : null;

    return (
        <article className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-border/90 bg-surface/95 p-5 pl-6 shadow-xs backdrop-blur-xs transition-all duration-200 hover:border-primary/35 hover:shadow-md">
            <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 w-1.5 ${accentByStatus[d.status]}`}
            />

            <div className="space-y-3">
                {/* Header: Campaign title + Badges */}
                <div className="flex items-start justify-between gap-3">
                    <h2 className="line-clamp-2 min-w-0 flex-1 text-base font-bold leading-snug text-text-primary">
                        <Link
                            className="transition-colors hover:text-primary"
                            to={'/campaigns/' + d.campaignSlug}
                        >
                            {renderText(d.campaignTitle)}
                        </Link>
                    </h2>
                    <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        {d.anonymous && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-border bg-surface-muted px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                                <Icon name="eyeOff" size={11} />
                                <span>{tr('Ẩn danh')}</span>
                            </span>
                        )}
                        <Badge tone={donationStatuses[d.status].tone}>
                            {renderText(donationStatuses[d.status].label)}
                        </Badge>
                    </div>
                </div>

                {/* Amount + Timestamps */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary-muted/50 bg-primary-light/40 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface text-primary shadow-2xs">
                            <Icon name="wallet" size={15} />
                        </span>
                        <div>
                            <p className="text-[11px] font-medium text-text-secondary">
                                {tr('Số tiền ủng hộ')}
                            </p>
                            <p className="text-lg font-extrabold leading-tight text-primary tabular-nums">
                                {renderText(vnd(d.amount))}
                            </p>
                        </div>
                    </div>
                    <div className="text-right text-[11px] text-text-secondary tabular-nums">
                        <p>{new Date(d.createdAt).toLocaleDateString(locale())}</p>
                        <p className="font-medium">
                            {new Date(d.createdAt).toLocaleTimeString(locale(), {
                                hour: '2-digit',
                                minute: '2-digit',
                            })}
                        </p>
                    </div>
                </div>

                {p?.paidAt && (
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-success">
                        <Icon name="checkCircle" size={13} />
                        <span>
                            {tr('Đã xác nhận lúc:')}{' '}
                            {renderText(new Date(p.paidAt).toLocaleString(locale()))}
                        </span>
                    </p>
                )}

                {p?.failureReason && (
                    <p
                        role="status"
                        className="rounded-lg border border-danger-border bg-danger-light/70 px-3 py-1.5 break-words text-xs text-danger"
                    >
                        {renderText(p.failureReason)}
                    </p>
                )}
            </div>

            {/* Footer actions */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                <Link
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary transition-colors hover:underline"
                    to={'/payment/result?donationId=' + d.id}
                >
                    <Icon name="file" size={13} />
                    <span>{tr('Xem chi tiết giao dịch')}</span>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                    {link && link.startsWith('/') && (
                        <Link className="ui-button ui-button-primary px-3 py-1.5 text-xs" to={link}>
                            {tr('Tiếp tục thanh toán')}
                        </Link>
                    )}
                    {pending && p && (
                        <Button
                            variant="secondary"
                            className="px-3 py-1.5 text-xs"
                            disabled={refresh.isPending}
                            onClick={() => refresh.mutate(p.id)}
                        >
                            <Icon name="refresh" size={13} />
                            <span>
                                {renderText(
                                    refresh.isPending ? tr('Đang kiểm tra…') : tr('Làm mới'),
                                )}
                            </span>
                        </Button>
                    )}
                </div>
            </div>

            {refresh.isError && (
                <div className="mt-2">
                    <ErrorState message={errorMessage(refresh.error)} />
                </div>
            )}
        </article>
    );
}
