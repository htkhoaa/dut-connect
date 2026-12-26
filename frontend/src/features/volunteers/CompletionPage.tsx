import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import type { CompletionInput } from '../coordination/types';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useCampaign } from '../campaigns/hooks';
import { useAuth } from '../auth/store';
import { useCoordinationQuery, useCoordinationMutation } from '../coordination/hooks';
import { Field, WorkspaceLinks, date } from '../coordination/components';
import { completionStatuses, tracks } from '../coordination/types';
import { errorMessage, apiError } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Input } from '../../shared/components/Input';
import { Textarea } from '../../shared/components/Textarea';
import { Select } from '../../shared/components/Select';
import { Badge } from '../../shared/components/Badge';
import { PageHeader } from '../../shared/components/PageHeader';
import { Dialog } from '../../shared/components/Dialog';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import type { Completion, CompletionStatus } from '../coordination/types';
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
    const [edit, setEdit] = useState<Completion | null>(null);
    const [feedback, setFeedback] = useState('');
    const q = useCoordinationQuery(['completions', c, page], () => api.completions(c, page));
    const campaign = useCampaign(c);
    const user = useAuth((s) => s.user);
    const manager = !!campaign.data && (!!campaign.data.ownRole || user?.role === 'ADMIN');
    const mutable =
        manager &&
        q.isSuccess &&
        ['OPEN', 'ACTIVE', 'COMPLETED'].includes(campaign.data?.status || '');

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Xác minh hoàn thành')}
                description={
                    campaign.data?.content.title ||
                    tr('Ghi nhận số giờ đóng góp chính thức và xuất chứng nhận cho tình nguyện viên.')
                }
            />

            {manager && <WorkspaceLinks id={c} mode={campaign.data?.content.contributionMode} />}

            {feedback && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-success-border bg-success-light px-4 py-3 text-sm font-semibold text-success"
                >
                    <Icon name="checkCircle" size={16} />
                    <span>{renderText(feedback)}</span>
                </div>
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
                        {q.data.items.map((v) => (
                            <article
                                key={v.userId}
                                className="flex flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-xs transition-shadow hover:shadow-md"
                            >
                                <div className="space-y-3">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex min-w-0 items-center gap-3">
                                            <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light text-sm font-extrabold text-primary">
                                                {v.fullName.charAt(0).toUpperCase()}
                                            </span>
                                            <div className="min-w-0">
                                                <h2 className="truncate text-base font-bold text-text-primary">
                                                    {renderText(v.fullName)}
                                                </h2>
                                                <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                                                    <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono font-semibold text-text-primary">
                                                        {renderText(v.studentId)}
                                                    </span>
                                                    <span className="rounded-md bg-primary-light px-2 py-0.5 font-semibold text-primary">
                                                        {renderText(tracks[v.assignedTrack])}
                                                    </span>
                                                </p>
                                            </div>
                                        </div>
                                        <Badge
                                            tone={
                                                v.status === 'VERIFIED'
                                                    ? 'success'
                                                    : v.status === 'COMPLETED'
                                                      ? 'info'
                                                      : 'neutral'
                                            }
                                        >
                                            {renderText(completionStatuses[v.status])}
                                        </Badge>
                                    </div>

                                    <div className="flex items-center justify-between rounded-xl border border-border/80 bg-surface-muted/45 px-3.5 py-2.5 text-xs">
                                        <span className="flex items-center gap-1.5 text-text-secondary">
                                            <Icon name="clock" size={14} className="text-primary" />
                                            <span>
                                                {v.status === 'VERIFIED'
                                                    ? tr('Số giờ đã xác minh')
                                                    : tr('Số giờ ghi nhận')}
                                            </span>
                                        </span>
                                        <strong className="text-sm font-extrabold text-primary tabular-nums">
                                            {v.verifiedHours
                                                ? `${v.verifiedHours} ${tr('giờ')}`
                                                : tr('Chưa ghi nhận')}
                                        </strong>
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
                                            ? `${tr('Xác minh lúc:')} ${date(v.verifiedAt)}`
                                            : tr('Chờ xác minh hoàn thành')}
                                    </span>
                                    <div className="flex flex-wrap gap-2">
                                        {mutable && v.status !== 'VERIFIED' && (
                                            <Button
                                                variant="primary"
                                                className="text-xs"
                                                onClick={() => setEdit(v)}
                                            >
                                                <Icon name="checkCircle" size={14} />
                                                <span>{tr('Ghi nhận hoàn thành')}</span>
                                            </Button>
                                        )}
                                        {v.status === 'VERIFIED' && (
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
                                                        verifiedHours: v.verifiedHours || '0',
                                                        verifiedAt: v.verifiedAt || undefined,
                                                        organizerName: campaign.data?.organizerName,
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
                        ))}
                    </div>
                    <Pagination {...q.data} onPageChange={setPage} />
                </>
            )}

            {edit && (
                <Dialog
                    open
                    title={`${tr('Xác minh hoàn thành')} · ${edit.fullName}`}
                    onClose={() => setEdit(null)}
                >
                    <CompletionForm
                        key={edit.userId}
                        c={c}
                        value={edit}
                        onClose={() => setEdit(null)}
                        onSaved={() => {
                            setEdit(null);
                            setFeedback(tr('Đã lưu kết quả hoàn thành.'));
                        }}
                    />
                </Dialog>
            )}
        </div>
    );
}

function CompletionForm({
    c,
    value,
    onClose,
    onSaved,
}: {
    c: string;
    value: Completion;
    onClose: () => void;
    onSaved: () => void;
}) {
    useLanguage();
    const f = useForm<{
        status: CompletionStatus;
        verifiedHours: string;
        note: string;
    }>({
        defaultValues: {
            status: value.status === 'PENDING' ? 'COMPLETED' : value.status,
            verifiedHours: value.verifiedHours || '',
            note: value.note || '',
        },
    });
    const [confirm, setConfirm] = useState<{
        status: CompletionStatus;
        verifiedHours: string | null;
        note: string;
        version: number | null;
    } | null>(null);
    const m = useCoordinationMutation((body: CompletionInput) =>
        api.saveCompletion(c, value.userId, body),
    );
    return (
        <form
            noValidate
            className="space-y-4"
            onSubmit={f.handleSubmit((v) => {
                const hours = z
                    .string()
                    .regex(
                        /^[0-9]{1,6}([.][0-9]{1,2})?$/,
                        tr('Nhập từ 0 đến 999999,99 với tối đa hai chữ số thập phân'),
                    );
                if (v.status === 'VERIFIED' && !v.verifiedHours) {
                    f.setError('verifiedHours', {
                        message: tr('Vui lòng nhập số giờ để xác minh'),
                    });
                    return;
                }
                if (v.verifiedHours && !hours.safeParse(v.verifiedHours).success) {
                    f.setError('verifiedHours', {
                        message: tr('Nhập từ 0 đến 999999,99 với tối đa hai chữ số thập phân'),
                    });
                    return;
                }
                const p = z.string().max(1000).safeParse(v.note);
                if (!p.success) {
                    f.setError('note', { message: p.error.issues[0].message });
                    return;
                }
                setConfirm({
                    ...v,
                    verifiedHours: v.verifiedHours || null,
                    version: value.version,
                });
            })}
        >
            <Field label={tr('Trạng thái hoàn thành')}>
                <Select autoFocus {...f.register('status')}>
                    {renderText(
                        Object.entries(completionStatuses)
                            .filter(([s]) => value.status !== 'COMPLETED' || s !== 'PENDING')
                            .map(([s, l]) => (
                                <option key={s} value={s}>
                                    {renderText(l)}
                                </option>
                            )),
                    )}
                </Select>
            </Field>
            <Field label={tr('Số giờ đóng góp')} error={f.formState.errors.verifiedHours?.message}>
                <Input inputMode="decimal" placeholder="VD: 12.5" {...f.register('verifiedHours')} />
            </Field>
            <Field label={tr('Ghi chú')} error={f.formState.errors.note?.message}>
                <Textarea rows={3} maxLength={1000} {...f.register('note')} />
            </Field>
            {m.isError && <ErrorState message={errorMessage(m.error)} />}
            <div className="flex justify-end gap-2.5 border-t border-border pt-3">
                <Button type="button" variant="secondary" disabled={m.isPending} onClick={onClose}>
                    {tr('Hủy')}
                </Button>
                <Button type="submit" variant="primary" disabled={m.isPending}>
                    {tr('Lưu hoàn thành')}
                </Button>
            </div>
            <ConfirmDialog
                open={!!confirm}
                title={
                    confirm?.status === 'VERIFIED'
                        ? tr('Xác minh hoàn thành chính thức?')
                        : tr('Lưu kết quả hoàn thành?')
                }
                message={
                    confirm?.status === 'VERIFIED'
                        ? tr('Ghi nhận số giờ chính thức và là quyết định cuối cùng.')
                        : tr('Ghi nhận hoàn thành, chưa xác minh kết quả chính thức.')
                }
                busy={m.isPending}
                confirmLabel={tr('Xác nhận')}
                onClose={() => setConfirm(null)}
                onConfirm={() => {
                    if (confirm)
                        m.mutate(confirm, {
                            onSuccess: onSaved,
                            onError: (e) => {
                                setConfirm(null);
                                for (const field of apiError(e)?.fieldErrors || [])
                                    f.setError(field.field as 'verifiedHours' | 'note' | 'status', {
                                        message: field.message,
                                    });
                            },
                        });
                }}
            />
        </form>
    );
}
