import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import { NavLink } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useState } from 'react';
import { useApplications } from '../volunteers/hooks';
import type { ContributionMode } from '../campaigns/types';
import { Icon, type IconName } from '../../shared/components/Icon';
import { Pagination } from '../../shared/components/Pagination';
import { ErrorState } from '../../shared/components/ErrorState';
import { LoadingState } from '../../shared/components/LoadingState';
import { errorMessage } from '../../shared/api/errors';

const workspaceTabs: {
    suffix: string;
    label: string;
    icon: IconName;
    end?: boolean;
    modes?: ContributionMode[];
}[] = [
    { suffix: '', label: 'Tổng quan', icon: 'grid', end: true },
    {
        suffix: '/applications',
        label: 'Đăng ký',
        icon: 'heart',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        suffix: '/team',
        label: 'Đội tình nguyện',
        icon: 'users',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        suffix: '/meetings',
        label: 'Lịch họp',
        icon: 'calendar',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        suffix: '/tasks',
        label: 'Nhiệm vụ',
        icon: 'check',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        suffix: '/completions',
        label: 'Hoàn thành',
        icon: 'award',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        suffix: '/finance',
        label: 'Tài chính',
        icon: 'wallet',
        modes: ['DONATION_ONLY', 'HYBRID'],
    },
    { suffix: '/reports', label: 'Báo cáo', icon: 'file' },
];

export function WorkspaceLinks({ id, mode }: { id: string; mode?: ContributionMode }) {
    useLanguage();
    const visible = mode
        ? workspaceTabs.filter((tab) => !tab.modes || tab.modes.includes(mode))
        : workspaceTabs;

    return (
        <nav
            aria-label={tr('Điều hướng quản lý chiến dịch')}
            className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-xs"
        >
            {visible.map((tab) => (
                <NavLink
                    key={tab.suffix}
                    end={tab.end}
                    to={'/manage/campaigns/' + id + tab.suffix}
                    className={({ isActive }) =>
                        `inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-150 ${
                            isActive
                                ? 'border-primary/40 bg-primary-light/85 text-primary shadow-2xs'
                                : 'border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                        }`
                    }
                >
                    <Icon name={tab.icon} size={14} />
                    <span>{renderText(tr(tab.label))}</span>
                </NavLink>
            ))}
        </nav>
    );
}

export function CampaignEndedNotice({
    status,
    message,
}: {
    status?: string | null;
    message?: string;
}) {
    useLanguage();
    if (status !== 'COMPLETED' && status !== 'CANCELLED') return null;
    return (
        <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-warning-border bg-warning-light px-4 py-3 text-xs font-semibold text-warning"
        >
            <Icon name="lock" size={15} className="shrink-0" />
            <span>
                {renderText(
                    message ||
                        tr('Không thể sửa nội dung hoặc thao tác ở trạng thái chiến dịch hiện tại.'),
                )}
            </span>
        </div>
    );
}

export function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    useLanguage();
    return (
        <label className="block space-y-1.5">
            <span className="block text-xs font-semibold text-text-primary">
                {renderText(label)}
            </span>
            {renderText(children)}
            {renderText(
                error && (
                    <span role="alert" className="block text-xs font-medium text-danger">
                        {renderText(error)}
                    </span>
                ),
            )}
        </label>
    );
}

export function Roster({
    campaignId,
    render,
}: {
    campaignId: string;
    render: (user: {
        userId: string;
        fullName: string;
        studentId: string;
        assignedTrack: 'TECHNICAL' | 'LOGISTICS' | null;
    }) => ReactNode;
}) {
    useLanguage();
    const [page, setPage] = useState(0);
    const q = useApplications(campaignId, { page, status: 'ACCEPTED', track: '' });
    if (q.isPending) return <LoadingState />;
    if (q.isError) return <ErrorState message={errorMessage(q.error)} />;
    return (
        <div className="space-y-2.5">
            {renderText(
                !q.data.items.length && (
                    <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-text-secondary">
                        {tr('Chưa có tình nguyện viên được chấp nhận.')}
                    </p>
                ),
            )}
            <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
                {renderText(
                    q.data.items.map((u) => (
                        <div className="break-words" key={u.userId}>
                            {renderText(render(u))}
                        </div>
                    )),
                )}
            </div>
            <Pagination {...q.data} onPageChange={setPage} />
        </div>
    );
}

export function date(value: string | null) {
    return value ? new Date(value).toLocaleString(locale()) : tr('Chưa thiết lập');
}

export function local(value: string | null) {
    if (!value) return '';
    const d = new Date(value);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function instant(value: string) {
    return new Date(value).toISOString();
}
