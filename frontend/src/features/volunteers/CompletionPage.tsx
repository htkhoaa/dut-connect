import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import type { Completion, CompletionInput } from '../coordination/types';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useCampaign } from '../campaigns/hooks';
import { useAuth } from '../auth/store';
import { useCoordinationQuery, useCoordinationMutation } from '../coordination/hooks';
import { WorkspaceLinks, CampaignEndedNotice, date } from '../coordination/components';
import { tracks } from '../coordination/types';
import { errorMessage } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Badge } from '../../shared/components/Badge';
import { PageHeader } from '../../shared/components/PageHeader';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import * as api from './completionApi';
import { exportVolunteerCertificate } from '../../shared/lib/pdfExport';

export function CompletionPage() {
    useLanguage();
    const { campaignId = '' } = useParams();
    return <Completions key={campaignId} c={campaignId} />;
}

function Completions({ c }: { c: string }) {
    useLanguage();
    const [page, setPage] = useState(0);
    const [target, setTarget] = useState<Completion | null>(null);
    const [feedback, setFeedback] = useState('');
    const q = useCoordinationQuery(['completions', c, page], () => api.completions(c, page));
    const campaign = useCampaign(c);
    const user = useAuth((s) => s.user);
    const manager = !!campaign.data && (!!campaign.data.ownRole || user?.role === 'ADMIN');
    const mutable =
        manager &&
        q.isSuccess &&
        ['OPEN', 'ACTIVE', 'COMPLETED'].includes(campaign.data?.status || '');

    const verifyMutation = useCoordinationMutation(
        ({ userId, body }: { userId: string; body: CompletionInput }) =>
            api.saveCompletion(c, userId, body),
    );

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Công nhận hoàn thành')}
                description={
                    campaign.data?.content.title ||
                    tr('Công nhận các tình nguyện viên đã hoàn thành tham gia chiến dịch.')
                }
            />

            {manager && <WorkspaceLinks id={c} mode={campaign.data?.content.contributionMode} />}

            {manager && (
                <CampaignEndedNotice
                    status={campaign.data?.status}
                    message={
                        campaign.data?.status === 'CANCELLED'
                            ? tr('Không thể công nhận hoàn thành ở trạng thái chiến dịch hiện tại.')
                            : tr(
                                  'Chiến dịch đã kết thúc — bạn vẫn có thể công nhận hoàn thành và xuất chứng nhận cho tình nguyện viên.',
                              )
                    }
                />
            )}

            {feedback && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-success-border bg-success-light px-4 py-3 text-sm font-semibold text-success"
                >
                    <Icon name="checkCircle" size={16} />
                    <span>{renderText(feedback)}</span>
                </div>
            )}

            {verifyMutation.isError && (
                <ErrorState message={errorMessage(verifyMutation.error)} />
            )}

            {q.isPending ? (
                <LoadingState />
            ) : q.isError ? (
                <ErrorState message={errorMessage(q.error)} />
            ) : !q.data.items.length ? (
                <EmptyState message={tr('Chưa có tình nguyện viên được chấp nhận.')} />
            ) : (
                <>
                    <div className="grid gap-4 md:grid-cols-2">
                        {q.data.items.map((v) => {
                            const isVerified = v.status === 'VERIFIED';
                            return (
                                <article
                                    key={v.userId}
                                    className="flex flex-col justify-between rounded-2xl border border-border/90 bg-surface/95 p-5 shadow-xs backdrop-blur-xs transition-shadow hover:shadow-md"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary-light/70 text-sm font-extrabold text-primary">
                                                {v.fullName.charAt(0).toUpperCase()}
                                            </span>
                                            <div className="min-w-0">
                                                <h2 className="truncate text-base font-bold text-text-primary">
                                                    {renderText(v.fullName)}
                                                </h2>
                                                <p className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                                                    <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono font-semibold text-text-primary">
                                                        {renderText(v.studentId)}
                                                    </span>
                                                    <span className="rounded-md border border-primary/20 bg-primary-light/60 px-2 py-0.5 font-semibold text-primary">
                                                        {renderText(tracks[v.assignedTrack])}
                                                    </span>
                                                </p>
                                            </div>
                                        </div>
                                        <Badge tone={isVerified ? 'success' : 'neutral'}>
                                            {isVerified
                                                ? tr('Đã công nhận')
                                                : tr('Chưa công nhận')}
                                        </Badge>
                                    </div>

                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                                        <span className="text-xs text-text-secondary">
                                            {isVerified && v.verifiedAt
                                                ? `${tr('Công nhận lúc:')} ${date(v.verifiedAt)}`
                                                : tr('Chờ công nhận hoàn thành')}
                                        </span>
                                        <div className="flex flex-wrap gap-2">
                                            {mutable && !isVerified && (
                                                <Button
                                                    variant="secondary"
                                                    className="border-primary/40 text-xs text-primary hover:bg-primary-light"
                                                    disabled={verifyMutation.isPending}
                                                    onClick={() => {
                                                        verifyMutation.reset();
                                                        setTarget(v);
                                                    }}
                                                >
                                                    <Icon name="checkCircle" size={14} />
                                                    <span>{tr('Công nhận hoàn thành')}</span>
                                                </Button>
                                            )}
                                            {isVerified && (
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs"
                                                    onClick={() =>
                                                        exportVolunteerCertificate({
                                                            fullName: v.fullName,
                                                            studentId: v.studentId,
                                                            campaignTitle:
                                                                campaign.data?.content.title ||
                                                                tr('Chiến dịch tình nguyện'),
                                                            verifiedAt: v.verifiedAt || undefined,
                                                            organizerName:
                                                                campaign.data?.organizerName,
                                                        })
                                                    }
                                                >
                                                    <Icon name="award" size={14} />
                                                    <span>{tr('Xuất chứng nhận PDF')}</span>
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                </article>
                            );
                        })}
                    </div>
                    <Pagination {...q.data} onPageChange={setPage} />
                </>
            )}

            <ConfirmDialog
                open={!!target}
                title={tr('Công nhận hoàn thành tình nguyện?')}
                message={
                    target
                        ? `${tr('Xác nhận công nhận sinh viên')} ${target.fullName} (${target.studentId}) ${tr('đã hoàn thành tham gia chiến dịch này.')}`
                        : ''
                }
                confirmLabel={tr('Công nhận')}
                busy={verifyMutation.isPending}
                onClose={() => setTarget(null)}
                onConfirm={() => {
                    if (!target) return;
                    verifyMutation.mutate(
                        {
                            userId: target.userId,
                            body: {
                                status: 'VERIFIED',
                                verifiedHours: '0',
                                note: '',
                                version: target.version,
                            },
                        },
                        {
                            onSuccess: () => {
                                setTarget(null);
                                setFeedback(tr('Đã công nhận hoàn thành cho tình nguyện viên.'));
                            },
                            onError: () => setTarget(null),
                        },
                    );
                }}
            />
        </div>
    );
}
