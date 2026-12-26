import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import { useState, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useApplications, useChangeApplication, useRecruitmentSummary } from './hooks';
import { useCampaign } from '../campaigns/hooks';
import { WorkspaceLinks, CampaignEndedNotice } from '../coordination/components';
import type {
    ApplicationAction,
    ApplicationFilters,
    VolunteerApplication,
    RecruitmentSummary,
} from './types';
import type { SkillTrack } from '../campaigns/types';
import { applicationStatuses, tracks } from './presentation';
import { apiError, errorMessage } from '../../shared/api/errors';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { PageHeader } from '../../shared/components/PageHeader';
import { Select } from '../../shared/components/Select';
import { Textarea } from '../../shared/components/Textarea';
import { FormField } from '../../shared/components/FormField';
import { Dialog } from '../../shared/components/Dialog';
import { Pagination } from '../../shared/components/Pagination';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { EmptyState } from '../../shared/components/EmptyState';

export function ApplicationsPage({
    mine = false,
    team = false,
}: {
    mine?: boolean;
    team?: boolean;
}) {
    useLanguage();
    const { campaignId } = useParams();
    return (
        <Applications
            key={String(mine) + String(team) + campaignId}
            campaignId={campaignId}
            mine={mine}
            team={team}
        />
    );
}

function RecruitmentMeter({
    label,
    current,
    target,
    accentClass,
}: {
    label: string;
    current: number;
    target: number | null;
    accentClass: string;
}) {
    const pct = target && target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
    return (
        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-text-secondary">{label}</p>
                <span className="text-xs font-bold text-text-secondary tabular-nums">
                    {target !== null ? `${pct}%` : '—'}
                </span>
            </div>
            <p className="mt-1.5 text-2xl font-extrabold text-text-primary tabular-nums">
                {current}
                <span className="text-sm font-medium text-text-secondary">
                    {' '}
                    / {target ?? tr('Không giới hạn')}
                </span>
            </p>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                    className={`h-full rounded-full transition-all duration-300 ${accentClass}`}
                    style={{ width: `${target ? pct : current > 0 ? 100 : 0}%` }}
                />
            </div>
        </div>
    );
}

function Applications({
    campaignId,
    mine,
    team,
}: {
    campaignId?: string;
    mine: boolean;
    team: boolean;
}) {
    useLanguage();
    const [filters, setFilters] = useState<ApplicationFilters>({
        page: 0,
        status: team ? 'ACCEPTED' : '',
        track: '',
    });
    const query = useApplications(campaignId, filters, mine);
    const campaign = useCampaign(mine ? '' : campaignId || '');
    const summary = useRecruitmentSummary(mine ? '' : campaignId || '');
    const mutation = useChangeApplication();
    const [action, setAction] = useState<ApplicationAction | null>(null);
    const [review, setReview] = useState<{
        application: VolunteerApplication;
        command: 'accept' | 'reject';
    } | null>(null);
    const [feedback, setFeedback] = useState('');
    const [preparing, setPreparing] = useState(false);
    const [preparationError, setPreparationError] = useState('');

    async function prepareDecision(next: ApplicationAction) {
        setPreparationError('');
        setPreparing(true);
        try {
            const fresh = await summary.refetch();
            if (fresh.error) {
                setPreparationError(errorMessage(fresh.error));
                return;
            }
            if (!fresh.data?.canReview) {
                setPreparationError(tr('Chiến dịch không còn cho phép xét duyệt đăng ký.'));
                return;
            }
            setAction(next);
        } finally {
            setPreparing(false);
        }
    }

    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );
    if (!mine && summary.isPending) return <LoadingState />;
    if (!mine && summary.isError && !summary.data)
        return (
            <ErrorState
                message={errorMessage(summary.error)}
                onRetry={() => void summary.refetch()}
            />
        );

    const data = query.data;
    const s = summary.data;
    const warning =
        action?.command === 'accept' && s ? capacityWarning(s, action.assignedTrack) : '';

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={mine ? tr('KHÔNG GIAN CỦA BẠN') : tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={
                    mine
                        ? tr('Đăng ký của tôi')
                        : team
                          ? tr('Đội tình nguyện')
                          : tr('Đăng ký tình nguyện')
                }
                description={
                    !mine && campaign.data
                        ? campaign.data.content.title
                        : mine
                          ? tr('Theo dõi trạng thái xét duyệt đơn đăng ký tình nguyện của bạn.')
                          : undefined
                }
                actions={
                    !mine && campaignId ? (
                        <Link
                            className="ui-button ui-button-secondary"
                            to={
                                '/manage/campaigns/' +
                                campaignId +
                                (team ? '/applications' : '/team')
                            }
                        >
                            <Icon name={team ? 'heart' : 'users'} size={15} />
                            <span>
                                {renderText(team ? tr('Xem đơn đăng ký') : tr('Xem đội chính thức'))}
                            </span>
                        </Link>
                    ) : (
                        <Link className="ui-button ui-button-secondary" to="/campaigns">
                            {tr('Khám phá chiến dịch')}
                        </Link>
                    )
                }
            />

            {!mine && campaignId && (
                <WorkspaceLinks id={campaignId} mode={campaign.data?.content.contributionMode} />
            )}

            {!mine && campaign.data && (
                <CampaignEndedNotice
                    status={campaign.data.status}
                    message={
                        team
                            ? tr(
                                  'Không thể chỉnh sửa đội tình nguyện ở trạng thái chiến dịch hiện tại.',
                              )
                            : tr('Không thể sửa đăng ký ở trạng thái chiến dịch hiện tại.')
                    }
                />
            )}

            {s && !mine && (
                <div className="space-y-3">
                    <div className="grid gap-3.5 sm:grid-cols-3">
                        <RecruitmentMeter
                            label={tr('Tổng tình nguyện viên đã duyệt')}
                            current={s.accepted}
                            target={s.targetVolunteerCount}
                            accentClass="bg-primary"
                        />
                        <RecruitmentMeter
                            label={tr('Nhóm Kỹ thuật')}
                            current={s.technical}
                            target={s.targetTechnicalCount}
                            accentClass="bg-sky-500"
                        />
                        <RecruitmentMeter
                            label={tr('Nhóm Hậu cần')}
                            current={s.logistics}
                            target={s.targetLogisticsCount}
                            accentClass="bg-amber-500"
                        />
                    </div>
                    {!s.canReview &&
                        campaign.data?.status !== 'COMPLETED' &&
                        campaign.data?.status !== 'CANCELLED' && (
                            <div className="flex items-center gap-2 rounded-xl border border-warning-border bg-warning-light px-4 py-2.5 text-xs font-medium text-warning">
                                <Icon name="info" size={15} />
                                <span>
                                    {tr('Không thể sửa đăng ký ở trạng thái chiến dịch hiện tại.')}
                                </span>
                            </div>
                        )}
                </div>
            )}

            {/* Filters Bar */}
            <div className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-surface p-4 shadow-xs">
                <div className="flex flex-wrap items-end gap-4">
                    {!team && (
                        <div className="w-48">
                            <FormField id="application-status" label={tr('Trạng thái')}>
                                <Select
                                    id="application-status"
                                    value={filters.status}
                                    onChange={(e) =>
                                        setFilters({
                                            ...filters,
                                            page: 0,
                                            status: e.target.value as ApplicationFilters['status'],
                                        })
                                    }
                                >
                                    <option value="">{tr('Tất cả trạng thái')}</option>
                                    {renderText(
                                        Object.entries(applicationStatuses).map(([value, style]) => (
                                            <option key={value} value={value}>
                                                {renderText(style.label)}
                                            </option>
                                        )),
                                    )}
                                </Select>
                            </FormField>
                        </div>
                    )}
                    <div className="w-48">
                        <FormField id="application-track" label={tr('Nhóm đóng góp')}>
                            <Select
                                id="application-track"
                                value={filters.track}
                                onChange={(e) =>
                                    setFilters({
                                        ...filters,
                                        page: 0,
                                        track: e.target.value as ApplicationFilters['track'],
                                    })
                                }
                            >
                                <option value="">{tr('Tất cả nhóm')}</option>
                                {renderText(
                                    Object.entries(tracks).map(([value, label]) => (
                                        <option key={value} value={value}>
                                            {renderText(label)}
                                        </option>
                                    )),
                                )}
                            </Select>
                        </FormField>
                    </div>
                </div>
                <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-text-secondary tabular-nums">
                    {data.totalElements} {tr('bản ghi')}
                </span>
            </div>

            {feedback && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-success-border bg-success-light px-4 py-3 text-sm font-semibold text-success"
                >
                    <Icon name="checkCircle" size={16} />
                    <span>{renderText(feedback)}</span>
                </div>
            )}
            {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}
            {preparationError && <ErrorState message={preparationError} />}

            {!data.items.length ? (
                <EmptyState
                    message={
                        team
                            ? tr('Chưa có tình nguyện viên nào trong đội.')
                            : tr('Không có đăng ký phù hợp với bộ lọc.')
                    }
                />
            ) : (
                <div className={team || mine ? 'grid gap-4 md:grid-cols-2' : 'space-y-4'}>
                    {data.items.map((a) => {
                        const initial = (mine ? a.campaignTitle : a.fullName)
                            .trim()
                            .charAt(0)
                            .toUpperCase();
                        return (
                            <article
                                key={a.id}
                                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
                            >
                                <div className="space-y-3.5">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-sm font-extrabold text-primary">
                                                {initial}
                                            </span>
                                            <div className="min-w-0">
                                                <h2 className="truncate text-base font-bold text-text-primary">
                                                    {renderText(mine ? a.campaignTitle : a.fullName)}
                                                </h2>
                                                {!mine ? (
                                                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                                                        <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono font-semibold text-text-primary">
                                                            {renderText(a.studentId)}
                                                        </span>
                                                        <span className="inline-flex items-center gap-1 rounded-md bg-primary-light px-2 py-0.5 font-semibold text-primary">
                                                            {renderText(
                                                                tracks[
                                                                    a.assignedTrack ||
                                                                        a.preferredTrack
                                                                ],
                                                            )}
                                                        </span>
                                                    </p>
                                                ) : (
                                                    <Link
                                                        className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                                                        to={'/campaigns/' + a.campaignSlug}
                                                    >
                                                        <span>{tr('Xem chiến dịch')}</span>
                                                        <Icon name="arrow" size={12} />
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                        <Badge tone={applicationStatuses[a.status].tone}>
                                            {renderText(applicationStatuses[a.status].label)}
                                        </Badge>
                                    </div>

                                    {/* Track details */}
                                    <div className="flex flex-wrap gap-2 text-xs">
                                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted/50 px-2.5 py-1 text-text-secondary">
                                            <Icon name="users" size={13} className="text-primary" />
                                            <span>{tr('Mong muốn:')}</span>
                                            <strong className="text-text-primary">
                                                {renderText(tracks[a.preferredTrack])}
                                            </strong>
                                        </span>
                                        {a.assignedTrack && (
                                            <span className="inline-flex items-center gap-1.5 rounded-lg border border-success-border bg-success-light/60 px-2.5 py-1 text-success">
                                                <Icon name="check" size={13} />
                                                <span>{tr('Phân công:')}</span>
                                                <strong>{renderText(tracks[a.assignedTrack])}</strong>
                                            </span>
                                        )}
                                    </div>

                                    {/* Motivation & Availability */}
                                    <div className="space-y-2 rounded-xl border border-border/80 bg-surface-muted/40 p-3.5 text-xs">
                                        <div>
                                            <p className="font-semibold text-text-secondary">
                                                {tr('Lý do tham gia')}
                                            </p>
                                            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-text-primary">
                                                {renderText(a.motivation)}
                                            </p>
                                        </div>
                                        {a.availability && (
                                            <div className="border-t border-border/60 pt-2">
                                                <p className="font-semibold text-text-secondary">
                                                    {tr('Thời gian có thể tham gia')}
                                                </p>
                                                <p className="mt-0.5 whitespace-pre-wrap break-words text-text-primary">
                                                    {renderText(a.availability)}
                                                </p>
                                            </div>
                                        )}
                                    </div>

                                    {a.rejectionReason && (
                                        <div className="rounded-xl border border-danger-border bg-danger-light/70 px-3.5 py-2.5 text-xs text-danger">
                                            <span className="font-semibold">
                                                {tr('Lý do từ chối:')}{' '}
                                            </span>
                                            <span className="whitespace-pre-wrap break-words">
                                                {renderText(a.rejectionReason)}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border/70 pt-3.5">
                                    <p className="flex items-center gap-1.5 text-xs text-text-secondary">
                                        <Icon name="clock" size={13} />
                                        <span>
                                            {tr('Đăng ký lúc')}{' '}
                                            {renderText(
                                                new Date(a.createdAt).toLocaleString(locale()),
                                            )}
                                        </span>
                                    </p>

                                    {a.status === 'PENDING' && (
                                        <div className="flex flex-wrap items-center gap-2">
                                            {mine ? (
                                                <Button
                                                    variant="secondary"
                                                    className="border-danger/30 text-xs text-danger hover:bg-danger-light"
                                                    disabled={mutation.isPending || preparing}
                                                    onClick={() => {
                                                        mutation.reset();
                                                        setFeedback('');
                                                        setPreparationError('');
                                                        setAction({
                                                            id: a.id,
                                                            command: 'cancel',
                                                            version: a.version,
                                                        });
                                                    }}
                                                >
                                                    {tr('Hủy đăng ký')}
                                                </Button>
                                            ) : (
                                                s?.canReview && (
                                                    <>
                                                        <Button
                                                            variant="primary"
                                                            className="text-xs"
                                                            disabled={
                                                                mutation.isPending || preparing
                                                            }
                                                            onClick={() => {
                                                                mutation.reset();
                                                                setFeedback('');
                                                                setPreparationError('');
                                                                setReview({
                                                                    application: a,
                                                                    command: 'accept',
                                                                });
                                                            }}
                                                        >
                                                            <Icon name="check" size={14} />
                                                            <span>{tr('Chấp nhận')}</span>
                                                        </Button>
                                                        <Button
                                                            variant="secondary"
                                                            className="border-danger/30 text-xs text-danger hover:bg-danger-light"
                                                            disabled={
                                                                mutation.isPending || preparing
                                                            }
                                                            onClick={() => {
                                                                mutation.reset();
                                                                setFeedback('');
                                                                setPreparationError('');
                                                                setReview({
                                                                    application: a,
                                                                    command: 'reject',
                                                                });
                                                            }}
                                                        >
                                                            <Icon name="close" size={14} />
                                                            <span>{tr('Từ chối')}</span>
                                                        </Button>
                                                    </>
                                                )
                                            )}
                                        </div>
                                    )}
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}

            <Pagination {...data} onPageChange={(page) => setFilters({ ...filters, page })} />

            {review && (
                <Dialog
                    open
                    title={
                        (review.command === 'accept' ? tr('Chấp nhận') : tr('Từ chối')) +
                        ' · ' +
                        review.application.fullName
                    }
                    busy={mutation.isPending || preparing}
                    onClose={() => {
                        setPreparationError('');
                        setReview(null);
                    }}
                >
                    <ReviewForm
                        key={review.application.id + review.command}
                        application={review.application}
                        command={review.command}
                        busy={mutation.isPending || preparing}
                        error={mutation.error}
                        onClose={() => {
                            setPreparationError('');
                            setReview(null);
                        }}
                        onSubmit={(next) => void prepareDecision(next)}
                    />
                </Dialog>
            )}

            <ConfirmDialog
                open={action !== null}
                title={
                    action?.command === 'accept'
                        ? tr('Chấp nhận tình nguyện viên?')
                        : action?.command === 'reject'
                          ? tr('Từ chối đăng ký?')
                          : tr('Hủy đăng ký?')
                }
                message={
                    action?.command === 'accept'
                        ? tr('Phân công ') +
                          tr(tracks[action.assignedTrack]) +
                          tr(' cho ') +
                          (review?.application.fullName || tr('tình nguyện viên này')) +
                          '.' +
                          (warning ? ' ' + warning + tr(' Xác nhận chấp nhận vượt chỉ tiêu.') : '')
                        : action?.command === 'reject'
                          ? tr(
                                'Đây là quyết định cuối cùng. Sinh viên không thể đăng ký lại chiến dịch này.',
                            )
                          : tr('Sau khi hủy, bạn không thể đăng ký lại chiến dịch này.')
                }
                busy={mutation.isPending}
                confirmLabel={tr('Xác nhận')}
                onClose={() => setAction(null)}
                onConfirm={() => {
                    if (action)
                        mutation.mutate(action, {
                            onSuccess: () => {
                                setReview(null);
                                setFeedback(tr('Đã cập nhật đăng ký.'));
                            },
                            onSettled: () => setAction(null),
                        });
                }}
            />
        </div>
    );
}

function capacityWarning(s: RecruitmentSummary, track: SkillTrack) {
    const exceedsTotal = s.targetVolunteerCount !== null && s.accepted + 1 > s.targetVolunteerCount;
    const target = track === 'TECHNICAL' ? s.targetTechnicalCount : s.targetLogisticsCount;
    const count = track === 'TECHNICAL' ? s.technical : s.logistics;
    return exceedsTotal || (target !== null && count + 1 > target)
        ? tr('Việc chấp nhận này vượt chỉ tiêu tổng hoặc nhóm đóng góp.')
        : '';
}

function ReviewForm({
    application,
    command,
    busy,
    error,
    onSubmit,
    onClose,
}: {
    application: VolunteerApplication;
    command: 'accept' | 'reject';
    busy: boolean;
    error: unknown;
    onSubmit: (action: ApplicationAction) => void;
    onClose: () => void;
}) {
    useLanguage();
    const form = useForm<{ assignedTrack: SkillTrack; reason: string }>({
        defaultValues: { assignedTrack: application.preferredTrack, reason: '' },
    });
    useEffect(() => {
        for (const field of apiError(error)?.fieldErrors || [])
            if (field.field === 'reason' || field.field === 'assignedTrack')
                form.setError(field.field, { message: field.message });
    }, [error, form]);
    return (
        <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit((v) => {
                if (command === 'accept') {
                    const parsed = z.enum(['TECHNICAL', 'LOGISTICS']).safeParse(v.assignedTrack);
                    if (parsed.success)
                        onSubmit({
                            id: application.id,
                            command,
                            assignedTrack: parsed.data,
                            version: application.version,
                        });
                    else form.setError('assignedTrack', { message: tr('Chọn nhóm đóng góp') });
                } else {
                    const parsed = z
                        .string()
                        .trim()
                        .min(1, tr('Nhập lý do từ chối'))
                        .max(1000)
                        .safeParse(v.reason);
                    if (parsed.success)
                        onSubmit({
                            id: application.id,
                            command,
                            reason: parsed.data,
                            version: application.version,
                        });
                    else form.setError('reason', { message: parsed.error.issues[0].message });
                }
            })}
        >
            {renderText(
                command === 'accept' ? (
                    <FormField
                        id="review-track"
                        label={tr('Nhóm đóng góp được phân công')}
                        error={form.formState.errors.assignedTrack?.message}
                    >
                        <Select
                            id="review-track"
                            autoFocus
                            disabled={busy}
                            {...form.register('assignedTrack')}
                        >
                            {renderText(
                                Object.entries(tracks).map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {renderText(label)}
                                    </option>
                                )),
                            )}
                        </Select>
                    </FormField>
                ) : (
                    <FormField
                        id="review-reason"
                        label={tr('Lý do từ chối')}
                        error={form.formState.errors.reason?.message}
                    >
                        <Textarea
                            id="review-reason"
                            autoFocus
                            rows={4}
                            maxLength={1000}
                            disabled={busy}
                            {...form.register('reason')}
                        />
                    </FormField>
                ),
            )}
            <div className="flex justify-end gap-2.5 border-t border-border pt-3">
                <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>
                    {tr('Đóng')}
                </Button>
                <Button
                    type="submit"
                    variant={command === 'reject' ? 'danger' : 'primary'}
                    disabled={busy}
                >
                    {tr('Quyết định xét duyệt')}
                </Button>
            </div>
        </form>
    );
}
