import { ImageViewer } from '../../shared/components/ImageViewer';
import { ApiImage } from '../../shared/components/ApiImage';
import { isVideoContentType } from '../../shared/components/ApiVideo';
import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import { useCampaign, useTransitionCampaign } from './hooks';
import { useApplications } from '../volunteers/hooks';
import { useAuth } from '../auth/store';
import { campaignStatuses, modes } from './presentation';
import { campaignVisual, isDemoContent } from './visuals';
import { PlanContent } from './components/PlanContent';
import { catalogLabel } from '../../shared/lib/catalogLabels';
import { errorMessage } from '../../shared/api/errors';
import { Card } from '../../shared/components/Card';
import { Badge } from '../../shared/components/Badge';
import { Button } from '../../shared/components/Button';
import { Icon, type IconName } from '../../shared/components/Icon';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { Dialog } from '../../shared/components/Dialog';
import { ApplyPanel } from '../volunteers/ApplyPanel';
import { DonationPanel } from '../donations/DonationPanel';
import { FinancialSummaryCard } from '../finance/FinancialSummaryCard';
import { displayName } from '../../shared/lib/demoPresentation';
import { CampaignShare } from './components/CampaignShare';
import { CampaignGallery } from './CampaignGallery';
import { CampaignActivityFeed } from './CampaignActivityFeed';
import {
    CompletedCampaignShowcase,
    type PublicCampaignResults,
} from './components/CompletedCampaignShowcase';
import { CampaignFinalResult } from '../dashboard/CampaignFinalResult';
import { CampaignThankYouModal } from './components/CampaignThankYouModal';
import { useCampaignDashboard } from '../dashboard/hooks';
import {
    VolunteerTeamTab,
    MeetingsTab,
    TasksTab,
} from './components/CampaignCoordinationTabs';

type TabKey = 'description' | 'team' | 'meetings' | 'tasks';

export function CampaignDetailPage() {
    useLanguage();
    const { id = '' } = useParams();
    const query = useCampaign(id);
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState<TabKey>('description');

    // Query logged in user's own applications for this campaign
    const campaignId = query.data?.id;
    const myApps = useApplications(
        campaignId,
        { page: 0, status: '', track: '' },
        true,
        !!campaignId,
    );
    const [showEndModal, setShowEndModal] = useState(false);
    const [showResultModal, setShowResultModal] = useState(false);
    const [coverIndex, setCoverIndex] = useState<number | null>(null);
    const [showThankYouModal, setShowThankYouModal] = useState(false);
    const transitionMutation = useTransitionCampaign(campaignId || '');
    const dashboardQuery = useCampaignDashboard(
        campaignId || '',
        !!query.data?.canManage || user?.role === 'ADMIN',
    );
    const galleryQuery = useQuery({
        queryKey: ['campaign-gallery', campaignId],
        queryFn: async () =>
            (
                await apiClient.get<
                    Array<{ id: string; imageUrl: string; contentType?: string }>
                >(`/campaigns/${campaignId}/gallery`)
            ).data,
        enabled: !!campaignId,
    });
    const publicResultsQuery = useQuery({
        queryKey: ['campaign-public-results', campaignId, user?.id || 'guest'],
        queryFn: async () =>
            (await apiClient.get<PublicCampaignResults>(`/campaigns/${campaignId}/public-results`))
                .data,
        enabled: !!campaignId && query.data?.status === 'COMPLETED',
    });

    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );

    const c = query.data;

    // Check if user is in volunteer team (accepted) or is campaign manager / admin
    const isAcceptedVolunteer = myApps.data?.items?.some((a) => a.status === 'ACCEPTED') || false;
    const isManager = c.canManage || user?.role === 'ADMIN';

    // For guests (non-volunteer, non-donor, non-manager) viewing a completed campaign,
    // display the dedicated Results Showcase cleanly without unrelated sections.
    if (c.status === 'COMPLETED' && !isManager && !isAcceptedVolunteer) {
        if (publicResultsQuery.isPending) return <LoadingState />;
        if (publicResultsQuery.data && !publicResultsQuery.data.viewerIsParticipant) {
            return (
                <CompletedCampaignShowcase
                    campaign={c}
                    results={publicResultsQuery.data}
                    gallery={galleryQuery.data ?? []}
                />
            );
        }
    }
    const canAccessCoordination =
        c.content.contributionMode !== 'DONATION_ONLY' && (isAcceptedVolunteer || isManager);

    const tabs: { key: TabKey; label: string; icon: IconName }[] = [
        { key: 'description', label: tr('Mô tả'), icon: 'file' },
        { key: 'team', label: tr('Đội tình nguyện'), icon: 'users' },
        { key: 'meetings', label: tr('Lịch họp'), icon: 'calendar' },
        { key: 'tasks', label: tr('Nhiệm vụ'), icon: 'check' },
    ];

    return (
        <div className="space-y-7">
            <Link className="ui-button ui-button-secondary" to="/campaigns">
                <span aria-hidden="true">←</span>
                {tr('Khám phá chiến dịch')}
            </Link>

            <section className="detail-hero">
                <ApiImage
                    src={
                        galleryQuery.data?.find((item) => !isVideoContentType(item.contentType))
                            ?.imageUrl ?? campaignVisual(c.categoryName, c.content.title).image
                    }
                    alt={campaignVisual(c.categoryName, c.content.title).alt}
                />
                <div className="detail-hero-shade" />
                <div className="detail-hero-copy">
                    <div className="mb-4 flex flex-wrap gap-2">
                        <Badge tone={campaignStatuses[c.status].tone}>
                            {renderText(campaignStatuses[c.status].label)}
                        </Badge>
                        <span className="detail-tag">
                            {renderText(catalogLabel(c.categoryName))}
                        </span>
                        {renderText(
                            isDemoContent(c.content.description) && (
                                <span className="detail-tag">{tr('Dữ liệu mẫu')}</span>
                            ),
                        )}
                    </div>
                    <h1>{renderText(displayName(c.content.title))}</h1>
                    <p className="mt-3 max-w-2xl text-sm text-white/85">
                        {renderText(c.content.summary)}
                    </p>
                    <p className="mt-5 flex items-center gap-2 text-sm">
                        <Icon name="building" size={17} />
                        {renderText(displayName(c.organizerName))}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setCoverIndex(0)}
                    className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-slate-900/60 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-slate-900/80"
                >
                    <Icon name="image" size={15} />
                    <span>{tr('Xem ảnh bìa')}</span>
                </button>
            </section>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex items-center gap-2 text-sm text-text-secondary">
                    <Icon name="users" size={17} />
                    {renderText(modes[c.content.contributionMode])}
                    <span className="mx-1">·</span>
                    {tr('Liên hệ:')} {renderText(c.primaryContactName)}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                    <CampaignShare title={displayName(c.content.title)} />
                    {isManager && (
                        <>
                            {['OPEN', 'ACTIVE'].includes(c.status) ? (
                                <Button
                                    variant="secondary"
                                    className="border-danger-border text-danger hover:bg-danger-light text-xs font-semibold py-1.5 px-3"
                                    onClick={() => setShowEndModal(true)}
                                    disabled={transitionMutation.isPending}
                                >
                                    <Icon name="flag" size={15} />
                                    <span>{tr('Kết thúc chiến dịch')}</span>
                                </Button>
                            ) : c.status === 'COMPLETED' ? (
                                <>
                                    <Button
                                        variant="primary"
                                        className="text-xs font-semibold py-1.5 px-3"
                                        onClick={() => setShowResultModal(true)}
                                    >
                                        <Icon name="megaphone" size={15} />
                                        <span>{tr('Tạo post kết quả')}</span>
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        className="border-primary-muted text-primary hover:bg-primary-light text-xs font-semibold py-1.5 px-3"
                                        onClick={() => setShowThankYouModal(true)}
                                    >
                                        <Icon name="mail" size={15} />
                                        <span>{tr('Gửi lời cảm ơn')}</span>
                                    </Button>
                                </>
                            ) : null}
                            <Link
                                className="ui-button ui-button-secondary text-xs py-1.5 px-3"
                                to={'/manage/campaigns/' + c.id}
                            >
                                <Icon name="grid" size={15} />
                                {tr('Quản lý chiến dịch')}
                            </Link>
                        </>
                    )}
                </div>
            </div>

            {coverIndex !== null && (() => {
                const viewerImages: Array<{ id: string; src: string; contentType?: string }> =
                    galleryQuery.data && galleryQuery.data.length > 0
                        ? galleryQuery.data.map((img) => ({
                              id: img.id,
                              src: img.imageUrl,
                              contentType: img.contentType,
                          }))
                        : [
                              {
                                  id: 'cover',
                                  src: campaignVisual(c.categoryName, c.content.title).image,
                              },
                          ];
                const safeIndex = Math.min(coverIndex, viewerImages.length - 1);
                return (
                    <ImageViewer
                        key={viewerImages[safeIndex].id}
                        src={viewerImages[safeIndex].src}
                        contentType={viewerImages[safeIndex].contentType}
                        caption={displayName(c.content.title)}
                        onClose={() => setCoverIndex(null)}
                        onPrevious={
                            viewerImages.length > 1
                                ? () =>
                                      setCoverIndex(
                                          safeIndex <= 0 ? viewerImages.length - 1 : safeIndex - 1,
                                      )
                                : undefined
                        }
                        onNext={
                            viewerImages.length > 1
                                ? () =>
                                      setCoverIndex(
                                          safeIndex >= viewerImages.length - 1 ? 0 : safeIndex + 1,
                                      )
                                : undefined
                        }
                        position={
                            viewerImages.length > 1
                                ? `${safeIndex + 1} / ${viewerImages.length}`
                                : undefined
                        }
                        thumbnails={viewerImages.length > 1 ? viewerImages : undefined}
                        activeIndex={safeIndex}
                        onSelectIndex={setCoverIndex}
                    />
                );
            })()}
            <div className="detail-grid">
                <div className="min-w-0 space-y-6">
                    {/* Financial summary at the very top for campaigns with donations */}
                    {c.content.contributionMode !== 'VOLUNTEER_ONLY' && (
                        <section id="campaign-funding" className="scroll-mt-44">
                            <FinancialSummaryCard campaignId={c.id} />
                        </section>
                    )}

                    {/* Tab Navigation for Accepted Volunteers and Managers */}
                    {canAccessCoordination && (
                        <div className="rounded-2xl border border-border bg-surface p-2 shadow-xs">
                            <div className="flex items-center justify-between px-2 py-1.5 border-b border-border mb-2">
                                <span className="text-xs font-semibold text-text-secondary">
                                    {isManager
                                        ? tr('Không gian điều phối chiến dịch')
                                        : tr('Khu vực Đội tình nguyện')}
                                </span>
                                <span
                                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${isManager ? 'bg-primary/10 text-primary' : 'bg-success/10 text-success'}`}
                                >
                                    {isManager
                                        ? tr('Quản trị viên')
                                        : tr('Thành viên chính thức (Chỉ xem)')}
                                </span>
                            </div>
                            <div
                                role="tablist"
                                aria-label={tr('Không gian điều phối chiến dịch')}
                                className="flex flex-wrap gap-1.5"
                            >
                                {tabs.map((tab) => (
                                    <button
                                        key={tab.key}
                                        type="button"
                                        role="tab"
                                        aria-selected={activeTab === tab.key}
                                        onClick={() => setActiveTab(tab.key)}
                                        className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
                                            activeTab === tab.key
                                                ? 'border-primary/40 bg-primary-light/85 text-primary shadow-2xs'
                                                : 'border-transparent text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                        }`}
                                    >
                                        <Icon name={tab.icon} size={15} />
                                        <span>{tab.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Tab Content Display */}
                    {activeTab === 'description' && (
                        <>
                            <section id="campaign-gallery" className="scroll-mt-44">
                                <CampaignGallery campaignId={c.id} canManage={c.canManage} />
                            </section>
                            <section id="campaign-about" className="scroll-mt-44">
                                <Card>
                                    <h2 className="mb-5 text-xl font-semibold">
                                        {tr('Về chiến dịch')}
                                    </h2>
                                    <PlanContent
                                        content={c.content}
                                        organizerName={c.organizerName}
                                        categoryName={c.categoryName}
                                    />
                                </Card>
                            </section>

                            <section id="campaign-skills" className="scroll-mt-44">
                                <Card>
                                    <h2 className="mb-4 text-xl font-semibold">
                                        {tr('Kỹ năng cần có')}
                                    </h2>
                                    {renderText(
                                        c.skills.length ? (
                                            <div className="flex flex-wrap gap-3">
                                                {renderText(
                                                    c.skills.map((s) => (
                                                        <div
                                                            key={s.skillId + s.track}
                                                            className="rounded-xl border border-border bg-surface-muted px-4 py-3"
                                                        >
                                                            <p className="text-sm font-semibold">
                                                                {renderText(catalogLabel(s.name))}
                                                            </p>
                                                            <p className="mt-1 text-xs text-text-secondary">
                                                                {renderText(
                                                                    s.track === 'TECHNICAL'
                                                                        ? tr('Kỹ thuật')
                                                                        : 'Hậu cần',
                                                                )}{' '}
                                                                · {tr('Mức quan trọng: ')}
                                                                {renderText(s.importance)}/5
                                                            </p>
                                                        </div>
                                                    )),
                                                )}
                                            </div>
                                        ) : (
                                            <p className="text-sm text-text-secondary">
                                                {tr('Chưa có yêu cầu kỹ năng cụ thể.')}
                                            </p>
                                        ),
                                    )}
                                </Card>
                            </section>
                        </>
                    )}

                    {activeTab === 'team' && canAccessCoordination && (
                        <VolunteerTeamTab
                            campaignId={c.id}
                            canManage={c.canManage}
                            campaignStatus={c.status}
                        />
                    )}

                    {activeTab === 'meetings' && canAccessCoordination && (
                        <MeetingsTab
                            campaignId={c.id}
                            canManage={c.canManage && ['OPEN', 'ACTIVE'].includes(c.status)}
                            campaignStatus={c.status}
                        />
                    )}

                    {activeTab === 'tasks' && canAccessCoordination && (
                        <TasksTab
                            campaignId={c.id}
                            canManage={c.canManage && ['OPEN', 'ACTIVE'].includes(c.status)}
                            campaignStatus={c.status}
                        />
                    )}
                </div>

                <aside className="min-w-0 space-y-5">
                    {c.status === 'COMPLETED' ? (
                        <div className="rounded-2xl border border-success-border bg-success-light p-5 text-center shadow-xs">
                            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-surface text-success shadow-2xs">
                                <Icon name="checkCircle" size={22} />
                            </span>
                            <h3 className="mt-2.5 text-base font-bold text-text-primary">
                                {tr('Chiến dịch đã kết thúc')}
                            </h3>
                            <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                                {tr(
                                    'Chiến dịch hiện đã hoàn thành và ngừng tiếp nhận đóng góp. Chân thành cảm ơn sự chung tay tiếp sức của bạn!',
                                )}
                            </p>
                            {isManager && (
                                <div className="mt-4 flex flex-col gap-2">
                                    <Button
                                        variant="primary"
                                        className="w-full text-xs font-semibold"
                                        onClick={() => setShowResultModal(true)}
                                    >
                                        <Icon name="megaphone" size={15} />
                                        <span>{tr('Tạo post kết quả')}</span>
                                    </Button>
                                    <Button
                                        variant="secondary"
                                        className="w-full border-primary-muted text-xs font-semibold text-primary hover:bg-primary-light"
                                        onClick={() => setShowThankYouModal(true)}
                                    >
                                        <Icon name="mail" size={15} />
                                        <span>{tr('Gửi lời cảm ơn')}</span>
                                    </Button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            {user?.role !== 'ADMIN' &&
                                c.content.contributionMode !== 'DONATION_ONLY' && (
                                    <ApplyPanel key={c.id} campaign={c} />
                                )}
                            <DonationPanel key={'donation-' + c.id} campaign={c} />
                        </>
                    )}
                    <div className="rounded-2xl border border-primary-muted bg-primary-light p-5">
                        <Icon name="shield" className="mb-3 text-primary" />
                        <h2 className="text-sm font-semibold">{tr('Đóng góp có trách nhiệm')}</h2>
                        <p className="mt-2 text-sm text-text-secondary">
                            {tr(
                                'Đăng ký sẽ được ban tổ chức xét duyệt. Các khoản đóng góp được xác nhận tự động qua hệ thống và cập nhật tiến độ công khai.',
                            )}
                        </p>
                    </div>
                    <CampaignActivityFeed campaignId={c.id} />
                </aside>
            </div>

            {/* Confirm End Campaign Early Dialog */}
            {transitionMutation.isError && (
                <ErrorState message={errorMessage(transitionMutation.error)} />
            )}
            <ConfirmDialog
                open={showEndModal}
                title={tr('Kết thúc chiến dịch sớm?')}
                message={tr(
                    "Sau khi kết thúc, chiến dịch sẽ chuyển sang chế độ Chỉ đọc (Read-only), ngừng nhận ủng hộ và sẽ hiện ra 2 nút: 'Tạo post kết quả' và 'Gửi lời cảm ơn'. Bạn có chắc chắn muốn kết thúc chiến dịch?",
                )}
                confirmLabel={tr('Xác nhận kết thúc')}
                busy={transitionMutation.isPending}
                onClose={() => setShowEndModal(false)}
                onConfirm={() => {
                    transitionMutation.mutate(
                        { command: 'complete', version: c.version },
                        {
                            onSettled: () => setShowEndModal(false),
                        },
                    );
                }}
            />

            {/* Final Result Poster Modal */}
            {showResultModal && (
                <Dialog
                    open={true}
                    title={tr('Báo cáo kết quả chiến dịch')}
                    onClose={() => setShowResultModal(false)}
                    className="max-w-5xl max-h-[92vh] overflow-y-auto"
                >
                    {dashboardQuery.data ? (
                        <div className="space-y-4">
                            <CampaignFinalResult
                                title={c.content.title}
                                data={dashboardQuery.data}
                                campaignId={c.id}
                                categoryName={c.categoryName}
                                organizerName={c.organizerName}
                                mode={c.content.contributionMode}
                            />
                            <div className="flex justify-end pt-2">
                                <Button
                                    variant="secondary"
                                    onClick={() => setShowResultModal(false)}
                                >
                                    {tr('Đóng')}
                                </Button>
                            </div>
                        </div>
                    ) : dashboardQuery.isError ? (
                        <ErrorState
                            message={errorMessage(dashboardQuery.error)}
                            onRetry={() => void dashboardQuery.refetch()}
                        />
                    ) : (
                        <LoadingState message={tr('Đang tải dữ liệu tổng kết…')} />
                    )}
                </Dialog>
            )}

            {/* Thank You Modal */}
            {showThankYouModal && (
                <CampaignThankYouModal
                    open={showThankYouModal}
                    campaignId={c.id}
                    campaignTitle={c.content.title}
                    mode={c.content.contributionMode}
                    onClose={() => setShowThankYouModal(false)}
                />
            )}
        </div>
    );
}
