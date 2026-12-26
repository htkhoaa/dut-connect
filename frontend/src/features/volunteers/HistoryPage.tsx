import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCoordinationQuery } from '../coordination/hooks';
import { date } from '../coordination/components';
import { completionStatuses, tracks } from '../coordination/types';
import { errorMessage } from '../../shared/api/errors';
import { Badge } from '../../shared/components/Badge';
import { Icon } from '../../shared/components/Icon';
import { PageHeader } from '../../shared/components/PageHeader';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import * as api from './completionApi';

export function HistoryPage() {
    useLanguage();
    const [page, setPage] = useState(0);
    const q = useCoordinationQuery(['history', page], () => api.history(page));
    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CỦA BẠN')}
                title={tr('Lịch sử tham gia')}
                description={tr(
                    'Các chiến dịch đã tham gia và kết quả số giờ hoàn thành được xác nhận.',
                )}
            />
            {q.isPending ? (
                <LoadingState />
            ) : q.isError ? (
                <ErrorState message={errorMessage(q.error)} />
            ) : !q.data.items.length ? (
                <EmptyState message={tr('Bạn chưa có chiến dịch được chấp nhận tham gia.')} />
            ) : (
                <div className="grid gap-4 md:grid-cols-2">
                    {q.data.items.map((v) => (
                        <article
                            key={v.campaignId}
                            className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
                        >
                            <div className="space-y-3">
                                <div className="flex items-start justify-between gap-3">
                                    <h2 className="break-words text-base font-bold text-text-primary">
                                        <Link
                                            className="transition-colors hover:text-primary"
                                            to={'/campaigns/' + v.campaignSlug}
                                        >
                                            {renderText(v.campaignTitle)}
                                        </Link>
                                    </h2>
                                    <Badge
                                        tone={
                                            v.completionStatus === 'VERIFIED'
                                                ? 'success'
                                                : 'neutral'
                                        }
                                    >
                                        {renderText(completionStatuses[v.completionStatus])}
                                    </Badge>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                    <span className="rounded-md bg-primary-light px-2.5 py-1 font-semibold text-primary">
                                        {renderText(tracks[v.assignedTrack])}
                                    </span>
                                    <span className="inline-flex items-center gap-1 rounded-md bg-surface-muted px-2.5 py-1 font-semibold text-text-primary tabular-nums">
                                        <Icon name="clock" size={13} className="text-primary" />
                                        <span>
                                            {v.verifiedHours
                                                ? `${v.verifiedHours} ${tr('giờ đã xác minh')}`
                                                : tr('Chưa xác minh giờ')}
                                        </span>
                                    </span>
                                </div>

                                {v.note && (
                                    <p className="whitespace-pre-wrap break-words rounded-xl bg-surface-muted/50 px-3 py-2 text-xs text-text-secondary">
                                        {renderText(v.note)}
                                    </p>
                                )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                                <span className="text-xs text-text-secondary">
                                    {v.verifiedAt
                                        ? `${tr('Đã xác minh lúc:')} ${date(v.verifiedAt)}`
                                        : tr('Đang ghi nhận')}
                                </span>
                                <Link
                                    className="ui-button ui-button-secondary text-xs"
                                    to={'/me/campaigns/' + v.campaignId + '/meetings'}
                                >
                                    <Icon name="calendar" size={14} />
                                    <span>{tr('Lịch họp chiến dịch')}</span>
                                </Link>
                            </div>
                        </article>
                    ))}
                </div>
            )}
            {q.data && <Pagination {...q.data} onPageChange={setPage} />}
        </div>
    );
}
