import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { displayName } from '../../shared/lib/demoPresentation';
import { CampaignNavigation } from './components/CampaignNavigation';
import { CampaignEndedNotice } from '../coordination/components';
import { CampaignDashboard } from '../dashboard/CampaignDashboard';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useCampaign, useTransitionCampaign } from './hooks';
import { useAuth } from '../auth/store';
import { campaignStatuses, modes } from './presentation';
import type { CampaignAction, CampaignStatus } from './types';
import { PlanForm } from './components/PlanForm';
import { CampaignSkills } from './components/CampaignSkills';
import { CampaignCoverCard } from './components/CampaignCoverCard';
import { CampaignGallery } from './CampaignGallery';
import { errorMessage } from '../../shared/api/errors';
import { Card } from '../../shared/components/Card';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';

const commands: Record<CampaignStatus, { command: CampaignAction['command']; label: string }[]> = {
    DRAFT: [
        { command: 'open', label: 'Mở tuyển chiến dịch' },
        { command: 'cancel', label: 'Hủy chiến dịch' },
    ],
    OPEN: [
        { command: 'start', label: 'Bắt đầu chiến dịch' },
        { command: 'cancel', label: 'Hủy chiến dịch' },
    ],
    ACTIVE: [{ command: 'complete', label: 'Hoàn thành chiến dịch' }],
    COMPLETED: [],
    CANCELLED: [],
};

export function CampaignWorkspacePage() {
    useLanguage();
    const { campaignId = '' } = useParams();
    return <CampaignWorkspace key={campaignId} campaignId={campaignId} />;
}

function CampaignWorkspace({ campaignId }: { campaignId: string }) {
    useLanguage();
    const query = useCampaign(campaignId);
    const mutation = useTransitionCampaign(campaignId);
    const user = useAuth((s) => s.user);
    const [action, setAction] = useState<CampaignAction | null>(null);

    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );

    const c = query.data;
    if (!c.ownRole && user?.role !== 'ADMIN')
        return <ErrorState message={tr('Bạn cần quyền quản lý chiến dịch.')} />;

    const canEdit =
        c.canManage &&
        c.status !== 'ACTIVE' &&
        c.status !== 'COMPLETED' &&
        c.status !== 'CANCELLED';

    return (
        <div className="campaign-workspace space-y-6">
            {/* Workspace Header */}
            <div className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                        <p className="eyebrow mb-2 text-primary">{tr('KHÔNG GIAN CHIẾN DỊCH')}</p>
                        <h1 className="break-words text-2xl font-extrabold tracking-tight text-text-primary sm:text-3xl">
                            {renderText(displayName(c.content.title))}
                        </h1>
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                            <Badge tone={campaignStatuses[c.status].tone}>
                                {renderText(campaignStatuses[c.status].label)}
                            </Badge>
                            <span className="inline-flex items-center rounded-full border border-border bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-text-secondary">
                                {renderText(modes[c.content.contributionMode])}
                            </span>
                        </div>
                    </div>
                    <Button
                        variant="secondary"
                        disabled={query.isFetching}
                        onClick={() => void query.refetch()}
                        className="text-xs"
                    >
                        <Icon name="refresh" size={15} />
                        <span>{tr('Tải lại chiến dịch')}</span>
                    </Button>
                </div>

                {/* Action Row: Navigation Links on Left + Campaign Transition CTA on Right */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
                    <div className="flex flex-wrap items-center gap-2.5 text-sm">
                        <Link className="ui-button ui-button-secondary" to="/manage/campaigns">
                            {tr('← Chiến dịch tôi quản lý')}
                        </Link>
                        <Link
                            className="ui-button ui-button-secondary"
                            to={'/campaigns/' + c.slug}
                        >
                            {tr('Xem trang công khai →')}
                        </Link>
                    </div>
                    {c.canManage && commands[c.status]?.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            {commands[c.status].map((item) => (
                                <Button
                                    key={item.command}
                                    variant={
                                        item.command === 'cancel'
                                            ? 'danger'
                                            : item.command === 'complete'
                                              ? 'accent'
                                              : 'primary'
                                    }
                                    disabled={mutation.isPending}
                                    onClick={() =>
                                        setAction({ command: item.command, version: c.version })
                                    }
                                >
                                    {item.command === 'complete' && (
                                        <Icon name="checkCircle" size={16} />
                                    )}
                                    <span>{tr(item.label)}</span>
                                </Button>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <CampaignNavigation id={c.id} mode={c.content.contributionMode} />

            <CampaignEndedNotice
                status={c.status}
                message={tr(
                    'Không thể sửa nội dung hoặc thao tác điều phối ở trạng thái chiến dịch hiện tại.',
                )}
            />

            <CampaignDashboard
                campaignId={c.id}
                title={c.content.title}
                completed={c.status === 'COMPLETED'}
                mode={c.content.contributionMode}
                canManage={c.canManage}
                campaignVersion={c.version}
                campaignStatus={c.status}
                onCampaignCompleted={() => void query.refetch()}
            />

            <CampaignCoverCard campaign={c} />

            <CampaignGallery campaignId={c.id} canManage={c.canManage} />

            {canEdit ? (
                <Card>
                    <h2 className="mb-5 text-xl font-semibold">{tr('Chỉnh sửa chiến dịch')}</h2>
                    <PlanForm
                        key={c.id}
                        kind="campaign"
                        id={c.id}
                        content={c.content}
                        version={c.version}
                        categoryName={c.categoryName}
                        organizationName={c.organizerName}
                        modeLocked={c.status !== 'DRAFT'}
                        hasExistingDonationQr={c.hasDonationQr}
                        hasExistingCoverImage={c.hasCoverImage}
                    />
                </Card>
            ) : c.status === 'ACTIVE' || c.status === 'COMPLETED' ? (
                <Card>
                    <div className="flex items-start gap-3 rounded-xl border border-info-border bg-info-light p-4 text-sm text-text-primary">
                        <Icon name="lock" size={18} className="mt-0.5 text-info" />
                        <div>
                            <p className="font-semibold text-text-primary">
                                {c.status === 'COMPLETED'
                                    ? tr('Chiến dịch đã hoàn thành')
                                    : tr('Chiến dịch đang hoạt động')}
                            </p>
                            <p className="mt-1 text-xs text-text-secondary">
                                {c.status === 'COMPLETED'
                                    ? tr('Chiến dịch đã kết thúc, không thể chỉnh sửa nội dung.')
                                    : tr(
                                          'Chiến dịch đã được duyệt và đang diễn ra nên thông tin không thể chỉnh sửa.',
                                      )}
                            </p>
                        </div>
                    </div>
                </Card>
            ) : null}

            <Card>
                <div className="flex items-start gap-4">
                    <div className="icon-tile">
                        <Icon name="shield" size={22} />
                    </div>
                    <div>
                        <h2 className="text-xl font-semibold">{tr('Quản trị viên chiến dịch')}</h2>
                        <p className="mt-2 text-sm text-text-secondary">
                            {tr(
                                'Mỗi chiến dịch có một quản trị viên duy nhất: người đề xuất chiến dịch. Chỉ người này có quyền chỉnh sửa và điều phối; quản trị hệ thống chỉ duyệt hoặc từ chối đề xuất.',
                            )}
                        </p>
                    </div>
                </div>
            </Card>

            {canEdit && (
                <Card>
                    <CampaignSkills key={c.id} campaign={c} />
                </Card>
            )}

            {!c.canManage && (
                <p className="text-text-secondary">{tr('Chiến dịch hiện chỉ cho phép xem.')}</p>
            )}

            <ConfirmDialog
                open={action !== null}
                title={
                    action
                        ? commands[c.status]?.find((a) => a.command === action.command)?.label + '?'
                        : ''
                }
                message={
                    action?.command === 'complete' || action?.command === 'cancel'
                        ? tr(
                              'Đây là trạng thái cuối cùng. Chiến dịch không thể mở lại hoặc chỉnh sửa.',
                          )
                        : tr('Xác nhận chuyển trạng thái chiến dịch.')
                }
                busy={mutation.isPending}
                confirmLabel={tr('Xác nhận')}
                onClose={() => setAction(null)}
                onConfirm={() => {
                    if (action) mutation.mutate(action, { onSettled: () => setAction(null) });
                }}
            />
        </div>
    );
}
