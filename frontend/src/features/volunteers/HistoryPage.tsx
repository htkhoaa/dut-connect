import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCoordinationQuery } from '../coordination/hooks';
import { date } from '../coordination/components';
import { tracks } from '../coordination/types';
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
                    'Các chiến dịch tình nguyện bạn đã tham gia và trạng thái công nhận hoàn thành.',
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
                    {q.data.items.map((v) => {
                        const isVerified = v.completionStatus === 'VERIFIED';
                        return (
                            <article
                                key={v.campaignId}
                                className="flex flex-col justify-between rounded-2xl border border-border/90 bg-surface/95 p-5 shadow-xs backdrop-blur-xs transition-shadow hover:shadow-md"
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
                                        <Badge tone={isVerified ? 'success' : 'neutral'}>
                                            {isVerified
                                                ? tr('Đã công nhận')
                                                : tr('Đang tham gia')}
                                        </Badge>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2 text-xs">
                                        <span className="rounded-md border border-primary/20 bg-primary-light/60 px-2.5 py-1 font-semibold text-primary">
                                            {renderText(tracks[v.assignedTrack])}
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                                    <span className="text-xs text-text-secondary">
                                        {isVerified && v.verifiedAt
                                            ? `${tr('Công nhận lúc:')} ${date(v.verifiedAt)}`
                                            : tr('Chưa công nhận hoàn thành')}
                                    </span>
                                    {isVerified ? (
                                        <Link
                                            className="ui-button ui-button-secondary text-xs"
                                            to={'/campaigns/' + v.campaignSlug}
                                        >
                                            <span>{tr('Xem chiến dịch')}</span>
                                            <Icon name="arrow" size={14} />
                                        </Link>
                                    ) : (
                                        <Link
                                            className="ui-button ui-button-secondary text-xs"
                                            to={'/me/campaigns/' + v.campaignId + '/meetings'}
                                        >
                                            <Icon name="calendar" size={14} />
                                            <span>{tr('Lịch họp chiến dịch')}</span>
                                        </Link>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
            {q.data && <Pagination {...q.data} onPageChange={setPage} />}
        </div>
    );
}
