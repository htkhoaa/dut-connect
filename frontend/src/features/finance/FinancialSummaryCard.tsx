import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState, useEffect } from 'react';
import { useFinancialSummary } from './hooks';
import { vnd } from '../campaigns/presentation';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { Icon } from '../../shared/components/Icon';
import { errorMessage } from '../../shared/api/errors';
import { fundraisingPercent, formatPercent } from '../../shared/lib/fundraising';

export function FinancialSummaryCard({ campaignId }: { campaignId: string }) {
    useLanguage();
    const query = useFinancialSummary(campaignId);
    const [recentDonationNotice, setRecentDonationNotice] = useState<string | null>(null);

    // Realtime WebSocket update for Financial Stats
    useEffect(() => {
        const handler = (e: Event) => {
            const event = e as CustomEvent;
            const data = event.detail;
            if (!data) return;
            if (!data.campaignId || data.campaignId === campaignId) {
                void query.refetch();
                if (data.amount) {
                    const donor = data.donorName || 'Một tấm lòng hảo tâm';
                    setRecentDonationNotice(
                        `+${Number(data.amount).toLocaleString('vi-VN')} đ từ ${donor}`,
                    );
                    setTimeout(() => setRecentDonationNotice(null), 6000);
                }
            }
        };

        window.addEventListener('app:donation_received', handler);
        return () => window.removeEventListener('app:donation_received', handler);
    }, [campaignId, query]);

    if (query.isPending)
        return (
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
                <LoadingState />
            </div>
        );
    if (query.isError)
        return (
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
                <ErrorState
                    message={errorMessage(query.error)}
                    onRetry={() => void query.refetch()}
                />
            </div>
        );

    const d = query.data;
    const hasFinancialData =
        BigInt(d.fundraisingGoal ?? 0) > 0n ||
        BigInt(d.verifiedDonations ?? 0) > 0n ||
        d.successfulDonationCount > 0;
    if (!hasFinancialData) return null;

    const goalNum = Number(d.fundraisingGoal ?? 0);
    const percentRaw = fundraisingPercent(d.verifiedDonations ?? '0', d.fundraisingGoal) ?? 0;
    const percentDisplay = formatPercent(percentRaw);
    const barWidthPercent = percentRaw > 0 ? Math.max(1.5, Math.min(100, percentRaw)) : 0;

    return (
        <div className="relative overflow-hidden rounded-2xl border border-primary-muted/70 bg-linear-to-br from-primary-light/60 via-surface to-surface p-6 sm:p-7 shadow-xs">
            {/* Top row */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white shadow-2xs">
                        <Icon name="wallet" size={19} />
                    </span>
                    <div>
                        <h2 className="text-base font-bold tracking-tight text-text-primary">
                            {tr('Tiếp sức gây quỹ chiến dịch')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {tr('Đóng góp trực tiếp minh bạch từ cộng đồng')}
                        </p>
                    </div>
                </div>
            </div>

            {recentDonationNotice && (
                <div
                    role="status"
                    className="ui-banner-enter mb-4 flex items-center justify-between gap-2 rounded-xl border border-success-border bg-success-light px-4 py-2.5 text-xs font-semibold text-success"
                >
                    <div className="flex items-center gap-2">
                        <Icon name="checkCircle" size={16} />
                        <span>
                            {tr('Giao dịch mới vừa được ghi nhận:')}{' '}
                            <span className="font-bold">{recentDonationNotice}</span>
                        </span>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-success">
                        {tr('Realtime')}
                    </span>
                </div>
            )}

            {/* Raised Amount & Target Highlight */}
            <div className="my-5 flex flex-wrap items-baseline justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                    <span className="text-3xl font-extrabold tracking-tight text-primary sm:text-4xl">
                        {renderText(vnd(d.verifiedDonations))}
                    </span>
                    {goalNum > 0 && (
                        <span className="text-base font-medium text-text-secondary sm:text-lg">
                            / {renderText(vnd(d.fundraisingGoal))}
                        </span>
                    )}
                </div>
                {goalNum > 0 && (
                    <span className="inline-flex items-center rounded-full border border-primary-muted bg-primary-light px-3 py-1 text-xs font-bold text-primary tabular-nums">
                        {percentDisplay} {tr('mục tiêu')}
                    </span>
                )}
            </div>

            {/* Progress Bar */}
            {goalNum > 0 && (
                <div className="mb-6">
                    <div
                        role="progressbar"
                        aria-label={tr('Tiến độ gây quỹ')}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={Math.round(barWidthPercent)}
                        aria-valuetext={percentDisplay}
                        className="h-3 w-full overflow-hidden rounded-full bg-muted"
                    >
                        <div
                            className="h-full rounded-full bg-linear-to-r from-primary to-secondary transition-all duration-700 ease-out"
                            style={{ width: `${barWidthPercent}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Quick Stat Pill Cards */}
            <div className="grid grid-cols-2 gap-3 border-t border-border pt-4 sm:grid-cols-3">
                <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
                    <p className="text-xs font-medium text-text-secondary">
                        {tr('Đã quyên góp')}
                    </p>
                    <p className="mt-1 truncate text-base font-bold text-primary tabular-nums">
                        {renderText(vnd(d.verifiedDonations))}
                    </p>
                </div>
                <div className="rounded-xl border border-border bg-surface p-3.5 shadow-2xs">
                    <p className="text-xs font-medium text-text-secondary">
                        {tr('Mục tiêu chiến dịch')}
                    </p>
                    <p className="mt-1 truncate text-base font-bold text-text-primary tabular-nums">
                        {renderText(vnd(d.fundraisingGoal))}
                    </p>
                </div>
                <div className="col-span-2 rounded-xl border border-border bg-surface p-3.5 shadow-2xs sm:col-span-1">
                    <p className="text-xs font-medium text-text-secondary">
                        {tr('Lượt tiếp sức thành công')}
                    </p>
                    <p className="mt-1 text-base font-bold text-success tabular-nums">
                        {renderText(d.successfulDonationCount)} {tr('lượt')}
                    </p>
                </div>
            </div>
        </div>
    );
}
