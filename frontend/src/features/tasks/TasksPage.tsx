import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import type { TaskInput } from '../coordination/types';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useCampaign } from '../campaigns/hooks';
import { useAuth } from '../auth/store';
import { useCoordinationQuery, useCoordinationMutation } from '../coordination/hooks';
import {
    Field,
    WorkspaceLinks,
    CampaignEndedNotice,
    Roster,
    date,
    local,
    instant,
} from '../coordination/components';
import { taskStatuses, tracks, priorities } from '../coordination/types';
import { errorMessage, apiError } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Input } from '../../shared/components/Input';
import { Textarea } from '../../shared/components/Textarea';
import { Select } from '../../shared/components/Select';
import { Badge, type BadgeTone } from '../../shared/components/Badge';
import { PageHeader } from '../../shared/components/PageHeader';
import { Dialog } from '../../shared/components/Dialog';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import type { Task, Track } from '../coordination/types';
import * as api from './api';

export function TasksPage({ mine = false, detail = false }: { mine?: boolean; detail?: boolean }) {
    useLanguage();
    const { campaignId = '', taskId = '' } = useParams();
    return (
        <Tasks
            key={campaignId + taskId + mine}
            c={campaignId}
            id={detail ? taskId : ''}
            mine={mine}
        />
    );
}

const taskStatusTone: Record<Task['status'], BadgeTone> = {
    TODO: 'neutral',
    IN_PROGRESS: 'info',
    DONE: 'warning',
    VERIFIED: 'success',
};

const priorityStyle: Record<Task['priority'], { bar: string; badge: string }> = {
    HIGH: { bar: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700 border-rose-200' },
    MEDIUM: { bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700 border-amber-200' },
    LOW: { bar: 'bg-slate-400', badge: 'bg-slate-100 text-slate-600 border-slate-200' },
};

function Tasks({ c, id, mine }: { c: string; id: string; mine: boolean }) {
    useLanguage();
    const [page, setPage] = useState(0);
    const [status, setStatus] = useState('');
    const [edit, setEdit] = useState<Task | true | null>(null);
    const [action, setAction] = useState<{ task: Task; command: string } | null>(null);
    const [feedback, setFeedback] = useState('');
    const q = useCoordinationQuery(
        ['tasks', c, mine, page, status],
        () => (mine ? api.mine(page, status) : api.list(c, page, status)),
        !id,
    );
    const detail = useCoordinationQuery(['task', id], () => api.detail(id), !!id);
    const campaign = useCampaign(c || detail.data?.campaignId || '');
    const user = useAuth((s) => s.user);
    const manager = !!campaign.data && (!!campaign.data.ownRole || user?.role === 'ADMIN');
    const mutable = manager && ['OPEN', 'ACTIVE'].includes(campaign.data.status);
    const mutation = useCoordinationMutation(async (a: { task: Task; command: string }) => {
        if (a.command === 'delete') return api.remove(a.task.id, a.task.version);
        if (a.command === 'TODO' || a.command === 'IN_PROGRESS')
            return api.save(a.task.campaignId, a.task.id, {
                status: a.command,
                version: a.task.version,
            });
        return api.transition(a.task.id, a.command, a.task.version);
    });
    const data = id ? (detail.data ? [detail.data] : []) : q.data?.items || [];
    const pending = id ? detail.isPending : q.isPending;
    const error = id ? detail.error : q.error;

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={mine ? tr('KHÔNG GIAN CỦA BẠN') : tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={
                    mine
                        ? tr('Nhiệm vụ của tôi')
                        : id
                          ? tr('Chi tiết nhiệm vụ')
                          : tr('Nhiệm vụ chiến dịch')
                }
                description={
                    !mine && campaign.data
                        ? campaign.data.content.title
                        : mine
                          ? tr('Theo dõi các công việc được phân công và cập nhật tiến độ.')
                          : undefined
                }
                actions={
                    !mine && !id && mutable ? (
                        <Button variant="primary" onClick={() => setEdit(true)}>
                            <Icon name="plus" size={16} />
                            <span>{tr('Tạo nhiệm vụ')}</span>
                        </Button>
                    ) : id && !manager ? (
                        <div className="flex flex-wrap gap-2">
                            <Link className="ui-button ui-button-secondary" to="/me/tasks">
                                {tr('Nhiệm vụ của tôi')}
                            </Link>
                            {detail.data && (
                                <Link
                                    className="ui-button ui-button-secondary"
                                    to={'/me/campaigns/' + detail.data.campaignId + '/meetings'}
                                >
                                    {tr('Lịch họp chiến dịch')}
                                </Link>
                            )}
                        </div>
                    ) : undefined
                }
            />

            {!mine && manager && (c || detail.data) && (
                <WorkspaceLinks
                    id={c || detail.data!.campaignId}
                    mode={campaign.data?.content.contributionMode}
                />
            )}

            {!mine && manager && (
                <CampaignEndedNotice
                    status={campaign.data?.status}
                    message={tr('Không thể chỉnh sửa nhiệm vụ ở trạng thái chiến dịch hiện tại.')}
                />
            )}

            {/* Status Filter Pills */}
            {!id && (
                <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-surface p-3 shadow-xs">
                    {[
                        ['', tr('Tất cả')],
                        ...Object.entries(taskStatuses).map(([v, l]) => [v, tr(l)]),
                    ].map(([val, label]) => (
                        <button
                            key={val}
                            type="button"
                            onClick={() => {
                                setStatus(val);
                                setPage(0);
                            }}
                            className={`rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                status === val
                                    ? 'border-primary/40 bg-primary-light/85 text-primary shadow-2xs'
                                    : 'border-transparent bg-surface-muted/60 text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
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
            {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}

            {pending ? (
                <LoadingState />
            ) : error ? (
                <ErrorState message={errorMessage(error)} />
            ) : !data.length ? (
                <EmptyState message={tr('Chưa có nhiệm vụ phù hợp.')} />
            ) : (
                <div className="space-y-4">
                    {data.map((t) => {
                        const pStyle = priorityStyle[t.priority];
                        return (
                            <article
                                key={t.id}
                                className="relative overflow-hidden rounded-2xl border border-border bg-surface p-5 pl-6 shadow-xs transition-shadow hover:shadow-md"
                            >
                                <span
                                    aria-hidden="true"
                                    className={`absolute inset-y-0 left-0 w-1.5 ${pStyle.bar}`}
                                />
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <h2 className="break-words text-lg font-bold text-text-primary">
                                            <Link
                                                className="transition-colors hover:text-primary"
                                                to={'/tasks/' + t.id}
                                            >
                                                {renderText(t.title)}
                                            </Link>
                                        </h2>
                                        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                            <span className="inline-flex items-center gap-1 rounded-md bg-primary-light px-2 py-0.5 font-semibold text-primary">
                                                {renderText(tracks[t.track])}
                                            </span>
                                            <span
                                                className={`inline-flex items-center rounded-md border px-2 py-0.5 font-semibold ${pStyle.badge}`}
                                            >
                                                {tr('Ưu tiên:')} {renderText(priorities[t.priority])}
                                            </span>
                                            {t.dueAt && (
                                                <span className="inline-flex items-center gap-1 text-text-secondary tabular-nums">
                                                    <Icon name="clock" size={13} />
                                                    <span>
                                                        {tr('Hạn:')} {renderText(date(t.dueAt))}
                                                    </span>
                                                </span>
                                            )}
                                            {mine && (
                                                <span className="text-text-secondary">
                                                    · {renderText(t.campaignTitle)}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <Badge tone={taskStatusTone[t.status]}>
                                        {renderText(taskStatuses[t.status])}
                                    </Badge>
                                </div>

                                <p className="mt-3.5 whitespace-pre-wrap break-words rounded-xl bg-surface-muted/45 px-3.5 py-2.5 text-sm leading-relaxed text-text-primary/90">
                                    {renderText(t.description)}
                                </p>

                                {/* Assignees */}
                                <div className="mt-3.5 flex flex-wrap items-center gap-2">
                                    <span className="text-xs font-semibold text-text-secondary">
                                        {tr('Phân công:')}
                                    </span>
                                    {t.assignees.length > 0 ? (
                                        t.assignees.map((a) => (
                                            <span
                                                key={a.userId}
                                                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted/60 px-2.5 py-1 text-xs font-medium text-text-primary"
                                            >
                                                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-primary-light text-[10px] font-bold text-primary">
                                                    {a.fullName.charAt(0).toUpperCase()}
                                                </span>
                                                <span>{renderText(a.fullName)}</span>
                                                <span className="font-mono text-[11px] text-text-secondary">
                                                    {a.studentId}
                                                </span>
                                            </span>
                                        ))
                                    ) : (
                                        <span className="text-xs italic text-text-secondary">
                                            {tr('Chưa phân công')}
                                        </span>
                                    )}
                                </div>

                                {t.verifiedAt && (
                                    <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-success">
                                        <Icon name="checkCircle" size={14} />
                                        <span>
                                            {tr('Đã xác minh lúc:')} {renderText(date(t.verifiedAt))}
                                        </span>
                                    </p>
                                )}

                                {/* Action Row */}
                                {(t.canProgress || t.canManage) && (
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3.5">
                                        <div className="flex flex-wrap gap-2">
                                            {t.canProgress && t.status === 'TODO' && (
                                                <Button
                                                    variant="primary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({ task: t, command: 'start' })
                                                    }
                                                >
                                                    {tr('Bắt đầu')}
                                                </Button>
                                            )}
                                            {t.canProgress && t.status === 'IN_PROGRESS' && (
                                                <Button
                                                    variant="primary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({ task: t, command: 'done' })
                                                    }
                                                >
                                                    <Icon name="check" size={14} />
                                                    <span>{tr('Đánh dấu đã làm xong')}</span>
                                                </Button>
                                            )}
                                            {t.canManage && t.status === 'DONE' && (
                                                <Button
                                                    variant="primary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({ task: t, command: 'verify' })
                                                    }
                                                >
                                                    <Icon name="checkCircle" size={14} />
                                                    <span>{tr('Xác minh nhiệm vụ')}</span>
                                                </Button>
                                            )}
                                            {t.canManage && t.status === 'IN_PROGRESS' && (
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({ task: t, command: 'TODO' })
                                                    }
                                                >
                                                    {tr('Chuyển lại cần làm')}
                                                </Button>
                                            )}
                                            {t.canManage && t.status === 'DONE' && (
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({
                                                            task: t,
                                                            command: 'IN_PROGRESS',
                                                        })
                                                    }
                                                >
                                                    {tr('Chuyển lại đang thực hiện')}
                                                </Button>
                                            )}
                                        </div>
                                        {t.canManage && (
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs"
                                                    disabled={mutation.isPending}
                                                    onClick={() => setEdit(t)}
                                                >
                                                    <Icon name="edit" size={14} />
                                                    <span>{tr('Chỉnh sửa')}</span>
                                                </Button>
                                                <Button
                                                    variant="secondary"
                                                    className="border-danger/30 text-xs text-danger hover:bg-danger-light"
                                                    disabled={mutation.isPending}
                                                    onClick={() =>
                                                        setAction({ task: t, command: 'delete' })
                                                    }
                                                >
                                                    <Icon name="trash" size={14} />
                                                    <span>{tr('Xóa')}</span>
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </article>
                        );
                    })}
                </div>
            )}

            {!id && q.data && <Pagination {...q.data} onPageChange={setPage} />}

            {edit && (
                <Dialog
                    open
                    title={edit === true ? tr('Tạo nhiệm vụ mới') : tr('Chỉnh sửa nhiệm vụ')}
                    onClose={() => setEdit(null)}
                    className="max-w-xl max-h-[90vh] overflow-y-auto"
                >
                    <TaskForm
                        key={edit === true ? 'new' : edit.id}
                        c={edit === true ? c : edit.campaignId}
                        value={edit === true ? undefined : edit}
                        onClose={() => setEdit(null)}
                        onSaved={() => {
                            setFeedback(tr('Đã lưu nhiệm vụ.'));
                            setEdit(null);
                        }}
                    />
                </Dialog>
            )}

            <ConfirmDialog
                open={!!action}
                title={tr('Xác nhận thay đổi nhiệm vụ?')}
                message={
                    action?.command === 'verify'
                        ? tr('Xác minh là quyết định cuối cùng. Nhiệm vụ sẽ chỉ được xem.')
                        : action?.command === 'delete'
                          ? tr('Nhiệm vụ và các phân công sẽ bị xóa.')
                          : tr('Xác nhận đổi trạng thái nhiệm vụ.')
                }
                confirmLabel={tr('Xác nhận')}
                busy={mutation.isPending}
                onClose={() => setAction(null)}
                onConfirm={() => {
                    if (action)
                        mutation.mutate(action, {
                            onSuccess: () => {
                                setAction(null);
                                setFeedback(tr('Đã cập nhật nhiệm vụ.'));
                            },
                            onError: () => setAction(null),
                        });
                }}
            />
        </div>
    );
}

interface Values {
    title: string;
    description: string;
    track: Track;
    priority: 'LOW' | 'MEDIUM' | 'HIGH';
    dueAt: string;
    assigneeUserIds: string[];
}

function TaskForm({
    c,
    value,
    onClose,
    onSaved,
}: {
    c: string;
    value?: Task;
    onClose: () => void;
    onSaved: () => void;
}) {
    useLanguage();
    const f = useForm<Values>({
        defaultValues: {
            title: value?.title || '',
            description: value?.description || '',
            track: value?.track || 'TECHNICAL',
            priority: value?.priority || 'MEDIUM',
            dueAt: local(value?.dueAt || null),
            assigneeUserIds: value?.assignees.map((a) => a.userId) || [],
        },
    });
    const [selected, setSelected] = useState(value?.assignees.map((a) => a.userId) || []);
    const [selectedTracks, setSelectedTracks] = useState<Record<string, Track>>(
        Object.fromEntries(value?.assignees.map((a) => [a.userId, a.assignedTrack]) || []),
    );
    const warning = selected.some((id) => selectedTracks[id] !== f.watch('track'));
    const [confirmation, setConfirmation] = useState<Values | null>(null);
    const m = useCoordinationMutation((body: TaskInput) => api.save(c, value?.id, body));
    const save = (v: Values) =>
        m.mutate(
            {
                ...v,
                assigneeUserIds: selected,
                dueAt: v.dueAt
                    ? value && v.dueAt === local(value.dueAt)
                        ? value.dueAt
                        : instant(v.dueAt)
                    : null,
                clearFields: value && !v.dueAt ? ['dueAt'] : [],
                version: value?.version,
            },
            {
                onSuccess: onSaved,
                onError: (e) => {
                    setConfirmation(null);
                    for (const field of apiError(e)?.fieldErrors || [])
                        f.setError(field.field as keyof Values, { message: field.message });
                },
            },
        );
    const submit = f.handleSubmit((v) => {
        const parsed = z
            .object({
                title: z.string().trim().min(1).max(200),
                description: z.string().trim().min(1).max(10000),
                track: z.enum(['TECHNICAL', 'LOGISTICS']),
                priority: z.enum(['LOW', 'MEDIUM', 'HIGH']),
            })
            .safeParse(v);
        if (!parsed.success) {
            for (const e of parsed.error.issues)
                f.setError(e.path[0] as keyof Values, { message: e.message });
            return;
        }
        setConfirmation(v);
    });
    return (
        <form noValidate onSubmit={submit} className="space-y-4">
            <Field label={tr('Tiêu đề *')} error={f.formState.errors.title?.message}>
                <Input autoFocus maxLength={200} {...f.register('title')} />
            </Field>
            <Field label={tr('Mô tả *')} error={f.formState.errors.description?.message}>
                <Textarea rows={3} maxLength={10000} {...f.register('description')} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label={tr('Nhóm đóng góp')}>
                    <Select {...f.register('track')}>
                        {renderText(
                            Object.entries(tracks).map(([v, l]) => (
                                <option key={v} value={v}>
                                    {renderText(l)}
                                </option>
                            )),
                        )}
                    </Select>
                </Field>
                <Field label={tr('Mức ưu tiên')}>
                    <Select {...f.register('priority')}>
                        {renderText(
                            Object.entries(priorities).map(([v, l]) => (
                                <option key={v} value={v}>
                                    {renderText(l)}
                                </option>
                            )),
                        )}
                    </Select>
                </Field>
            </div>
            <Field label={tr('Hạn hoàn thành')}>
                <Input type="datetime-local" {...f.register('dueAt')} />
            </Field>
            <fieldset className="space-y-2.5 rounded-xl border border-border bg-surface-muted/40 p-3.5">
                <legend className="px-1 text-xs font-bold text-text-primary">
                    {tr('Tình nguyện viên được phân công (')}
                    {renderText(selected.length)} {tr('đã chọn')})
                </legend>
                <p className="text-xs text-text-secondary">
                    {tr('Có thể phân công khác nhóm đóng góp nếu cần.')}
                </p>
                <Roster
                    campaignId={c}
                    render={(u) => (
                        <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs transition-colors hover:border-primary/40">
                            <input
                                type="checkbox"
                                checked={selected.includes(u.userId)}
                                onChange={(e) => {
                                    setSelected((ids) =>
                                        e.target.checked
                                            ? [...ids, u.userId]
                                            : ids.filter((id) => id !== u.userId),
                                    );
                                    if (u.assignedTrack)
                                        setSelectedTracks((old) => ({
                                            ...old,
                                            [u.userId]: u.assignedTrack!,
                                        }));
                                }}
                                className="h-4 w-4 rounded border-border text-primary"
                            />
                            <span className="font-semibold text-text-primary">
                                {renderText(u.fullName)}
                            </span>
                            <span className="font-mono text-text-secondary">{u.studentId}</span>
                            {u.assignedTrack && (
                                <span className="ml-auto rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-primary">
                                    {renderText(tracks[u.assignedTrack])}
                                </span>
                            )}
                        </label>
                    )}
                />
            </fieldset>
            {m.isError && <ErrorState message={errorMessage(m.error)} />}
            <div className="flex justify-end gap-2.5 border-t border-border pt-3">
                <Button type="button" variant="secondary" disabled={m.isPending} onClick={onClose}>
                    {tr('Hủy')}
                </Button>
                <Button type="submit" variant="primary" disabled={m.isPending}>
                    {tr('Lưu nhiệm vụ')}
                </Button>
            </div>
            <ConfirmDialog
                open={!!confirmation}
                title={tr('Lưu nhiệm vụ và phân công?')}
                message={
                    (warning ? tr('Có người được phân công khác nhóm đóng góp. ') : '') +
                    tr(
                        'Xác nhận nhóm và tình nguyện viên được chọn; có thể phân công khác nhóm đóng góp.',
                    )
                }
                busy={m.isPending}
                confirmLabel={tr('Lưu')}
                onClose={() => setConfirmation(null)}
                onConfirm={() => {
                    if (confirmation) save(confirmation);
                }}
            />
        </form>
    );
}
