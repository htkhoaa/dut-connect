import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import type { MeetingInput } from '../coordination/types';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { useCampaign } from '../campaigns/hooks';
import { useAuth } from '../auth/store';
import { useCoordinationQuery, useCoordinationMutation } from '../coordination/hooks';
import { Field, WorkspaceLinks, CampaignEndedNotice, date, local, instant } from '../coordination/components';
import { meetingTypes, type Meeting } from '../coordination/types';
import * as api from './api';
import { errorMessage, apiError } from '../../shared/api/errors';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Input } from '../../shared/components/Input';
import { Textarea } from '../../shared/components/Textarea';
import { Select } from '../../shared/components/Select';
import { PageHeader } from '../../shared/components/PageHeader';
import { Dialog } from '../../shared/components/Dialog';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';

export function MeetingsPage({ student = false }: { student?: boolean }) {
    useLanguage();
    const { campaignId = '' } = useParams();
    return <Meetings key={campaignId + student} c={campaignId} student={student} />;
}

function Meetings({ c, student }: { c: string; student: boolean }) {
    useLanguage();
    const [feedback, setFeedback] = useState('');
    const [page, setPage] = useState(0);
    const [edit, setEdit] = useState<Meeting | true | null>(null);
    const [remove, setRemove] = useState<Meeting | null>(null);
    const q = useCoordinationQuery(['meetings', c, page], () => api.list(c, page));
    const campaign = useCampaign(c);
    const user = useAuth((s) => s.user);
    const mutation = useCoordinationMutation((v: Meeting) => api.remove(v.id, v.version));
    const manager = !!campaign.data && (!!campaign.data.ownRole || user?.role === 'ADMIN');
    const mutable = manager && ['OPEN', 'ACTIVE'].includes(campaign.data?.status || '');

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={student ? tr('ĐỘI TÌNH NGUYỆN') : tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Lịch họp')}
                description={campaign.data?.content.title}
                actions={
                    mutable ? (
                        <Button variant="primary" onClick={() => setEdit(true)}>
                            <Icon name="plus" size={16} />
                            <span>{tr('Tạo lịch họp')}</span>
                        </Button>
                    ) : undefined
                }
            />

            {!student && manager && (
                <WorkspaceLinks id={c} mode={campaign.data?.content.contributionMode} />
            )}

            {!student && manager && (
                <CampaignEndedNotice
                    status={campaign.data?.status}
                    message={tr('Không thể chỉnh sửa lịch họp ở trạng thái chiến dịch hiện tại.')}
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

            {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}

            {q.isPending ? (
                <LoadingState />
            ) : q.isError ? (
                <ErrorState message={errorMessage(q.error)} />
            ) : !q.data.items.length ? (
                <EmptyState message={tr('Chưa có lịch họp nào cho chiến dịch này.')} />
            ) : (
                <div className="space-y-4">
                    {q.data.items.map((v) => {
                        const start = new Date(v.startsAt);
                        const isOnline = v.meetingType === 'ONLINE';
                        return (
                            <article
                                key={v.id}
                                className="flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs transition-shadow hover:shadow-md sm:flex-row"
                            >
                                {/* Date Badge */}
                                <div className="flex shrink-0 items-center gap-3 sm:w-28 sm:flex-col sm:justify-center sm:rounded-2xl sm:border sm:border-primary-muted/60 sm:bg-primary-light/50 sm:p-3 sm:text-center">
                                    <span className="text-xs font-bold uppercase tracking-wider text-primary">
                                        {start.toLocaleDateString(locale(), { month: 'short' })}
                                    </span>
                                    <span className="text-2xl font-extrabold leading-none text-text-primary tabular-nums sm:text-3xl">
                                        {start.getDate()}
                                    </span>
                                    <span className="text-xs font-semibold text-text-secondary tabular-nums">
                                        {start.toLocaleTimeString(locale(), {
                                            hour: '2-digit',
                                            minute: '2-digit',
                                        })}
                                    </span>
                                </div>

                                <div className="min-w-0 flex-1 space-y-3">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <h2 className="break-words text-lg font-bold text-text-primary">
                                            {renderText(v.title)}
                                        </h2>
                                        <Badge tone={isOnline ? 'info' : 'success'}>
                                            {renderText(meetingTypes[v.meetingType])}
                                        </Badge>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-text-secondary">
                                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                                            <Icon name="clock" size={14} className="text-primary" />
                                            <span>
                                                {renderText(date(v.startsAt))} –{' '}
                                                {renderText(date(v.endsAt))}
                                            </span>
                                        </span>
                                        {v.location && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Icon name="pin" size={14} className="text-primary" />
                                                <span className="break-words">
                                                    {renderText(v.location)}
                                                </span>
                                            </span>
                                        )}
                                    </div>

                                    {v.description && (
                                        <p className="whitespace-pre-wrap break-words rounded-xl bg-surface-muted/50 px-3.5 py-2.5 text-sm leading-relaxed text-text-secondary">
                                            {renderText(v.description)}
                                        </p>
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                                        <div>
                                            {v.meetingUrl && (
                                                <a
                                                    className="ui-button ui-button-primary text-xs"
                                                    href={v.meetingUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                >
                                                    <Icon name="externalLink" size={14} />
                                                    <span>{tr('Tham gia cuộc họp')}</span>
                                                </a>
                                            )}
                                        </div>
                                        {mutable && (
                                            <div className="flex items-center gap-2">
                                                <Button
                                                    variant="secondary"
                                                    className="text-xs"
                                                    onClick={() => setEdit(v)}
                                                >
                                                    <Icon name="edit" size={14} />
                                                    <span>{tr('Chỉnh sửa')}</span>
                                                </Button>
                                                <Button
                                                    variant="secondary"
                                                    className="border-danger/30 text-xs text-danger hover:bg-danger-light"
                                                    onClick={() => setRemove(v)}
                                                >
                                                    <Icon name="trash" size={14} />
                                                    <span>{tr('Xóa')}</span>
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </article>
                        );
                    })}
                    <Pagination {...q.data} onPageChange={setPage} />
                </div>
            )}

            {edit && (
                <Dialog
                    open
                    title={edit === true ? tr('Tạo lịch họp mới') : tr('Chỉnh sửa lịch họp')}
                    onClose={() => setEdit(null)}
                    className="max-w-xl max-h-[90vh] overflow-y-auto"
                >
                    <MeetingForm
                        key={edit === true ? 'new' : edit.id}
                        c={c}
                        value={edit === true ? undefined : edit}
                        onClose={() => setEdit(null)}
                        onSaved={() => {
                            setFeedback(tr('Đã lưu lịch họp.'));
                            setEdit(null);
                        }}
                    />
                </Dialog>
            )}

            <ConfirmDialog
                open={!!remove}
                title={tr('Xóa lịch họp?')}
                message={tr('Lịch họp này sẽ bị xóa vĩnh viễn.')}
                confirmLabel={tr('Xóa')}
                busy={mutation.isPending}
                onClose={() => setRemove(null)}
                onConfirm={() => {
                    if (remove)
                        mutation.mutate(remove, {
                            onSuccess: () => {
                                setRemove(null);
                                setFeedback(tr('Đã xóa lịch họp.'));
                            },
                            onError: () => setRemove(null),
                        });
                }}
            />
        </div>
    );
}

interface Values {
    title: string;
    description: string;
    meetingType: 'ONLINE' | 'OFFLINE';
    startsAt: string;
    endsAt: string;
    location: string;
    meetingUrl: string;
}

function MeetingForm({
    c,
    value,
    onClose,
    onSaved,
}: {
    c: string;
    value?: Meeting;
    onClose: () => void;
    onSaved: () => void;
}) {
    useLanguage();
    const f = useForm<Values>({
        defaultValues: {
            title: value?.title || '',
            description: value?.description || '',
            meetingType: value?.meetingType || 'OFFLINE',
            startsAt: local(value?.startsAt || null),
            endsAt: local(value?.endsAt || null),
            location: value?.location || '',
            meetingUrl: value?.meetingUrl || '',
        },
    });
    const m = useCoordinationMutation((body: MeetingInput) => api.save(c, value?.id, body));
    const type = f.watch('meetingType');
    const submit = f.handleSubmit((v) => {
        const parsed = z
            .object({
                title: z.string().trim().min(1).max(200),
                description: z.string().max(10000),
                startsAt: z.string().min(1),
                endsAt: z.string().min(1),
                location: z.string().max(300),
                meetingUrl: z.string().max(1000),
            })
            .safeParse(v);
        if (!parsed.success) {
            for (const e of parsed.error.issues)
                f.setError(e.path[0] as keyof Values, { message: e.message });
            return;
        }
        if (new Date(v.endsAt) <= new Date(v.startsAt)) {
            f.setError('endsAt', { message: tr('Thời điểm kết thúc phải sau bắt đầu') });
            return;
        }
        if (
            (type === 'ONLINE' || v.meetingUrl.trim()) &&
            !z.url({ protocol: /^https?$/ }).safeParse(v.meetingUrl.trim()).success
        ) {
            f.setError('meetingUrl', { message: tr('Nhập địa chỉ HTTP(S) đầy đủ') });
            return;
        }
        if (type === 'OFFLINE' && !v.location.trim()) {
            f.setError('location', { message: tr('Nhập địa điểm') });
            return;
        }
        m.mutate(
            {
                ...v,
                startsAt:
                    value && v.startsAt === local(value.startsAt)
                        ? value.startsAt
                        : instant(v.startsAt),
                endsAt:
                    value && v.endsAt === local(value.endsAt) ? value.endsAt : instant(v.endsAt),
                description: v.description || null,
                location: v.location || null,
                meetingUrl: v.meetingUrl || null,
                clearFields: value
                    ? ['description', 'location', 'meetingUrl'].filter((k) => !v[k as keyof Values])
                    : [],
                version: value?.version,
            },
            {
                onSuccess: onSaved,
                onError: (e) => {
                    for (const field of apiError(e)?.fieldErrors || [])
                        f.setError(field.field as keyof Values, { message: field.message });
                },
            },
        );
    });
    return (
        <form noValidate onSubmit={submit} className="space-y-4">
            <Field label={tr('Tiêu đề *')} error={f.formState.errors.title?.message}>
                <Input autoFocus maxLength={200} {...f.register('title')} />
            </Field>
            <Field label={tr('Hình thức họp')}>
                <Select {...f.register('meetingType')}>
                    {renderText(
                        Object.entries(meetingTypes).map(([typeKey, label]) => (
                            <option key={typeKey} value={typeKey}>
                                {renderText(label)}
                            </option>
                        )),
                    )}
                </Select>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
                <Field label={tr('Bắt đầu *')} error={f.formState.errors.startsAt?.message}>
                    <Input type="datetime-local" {...f.register('startsAt')} />
                </Field>
                <Field label={tr('Kết thúc *')} error={f.formState.errors.endsAt?.message}>
                    <Input type="datetime-local" {...f.register('endsAt')} />
                </Field>
            </div>
            <Field label={tr('Địa điểm')} error={f.formState.errors.location?.message}>
                <Input maxLength={300} placeholder="VD: Phòng F102, ĐH Bách khoa" {...f.register('location')} />
            </Field>
            <Field label={tr('Liên kết cuộc họp')} error={f.formState.errors.meetingUrl?.message}>
                <Input maxLength={1000} placeholder="https://meet.google.com/..." {...f.register('meetingUrl')} />
            </Field>
            <Field label={tr('Mô tả nội dung')} error={f.formState.errors.description?.message}>
                <Textarea rows={3} maxLength={10000} {...f.register('description')} />
            </Field>
            {m.isError && <ErrorState message={errorMessage(m.error)} />}
            <div className="flex justify-end gap-2.5 border-t border-border pt-3">
                <Button type="button" variant="secondary" disabled={m.isPending} onClick={onClose}>
                    {tr('Hủy')}
                </Button>
                <Button type="submit" variant="primary" disabled={m.isPending}>
                    {tr('Lưu lịch họp')}
                </Button>
            </div>
        </form>
    );
}
