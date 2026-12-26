import { useLanguage, tr } from '../../shared/lib/i18n';
import { Link, useParams } from 'react-router-dom';
import { useDownloadReport } from './hooks';
import { useCampaignDashboard } from '../dashboard/hooks';
import { useCampaign } from '../campaigns/hooks';
import { WorkspaceLinks, CampaignEndedNotice } from '../coordination/components';
import { vnd } from '../campaigns/presentation';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { PageHeader } from '../../shared/components/PageHeader';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';
import { exportCampaignPdfReport } from '../../shared/lib/pdfExport';

export function ReportsPage() {
    useLanguage();
    const { campaignId = '' } = useParams();
    return <Reports key={campaignId} campaignId={campaignId} />;
}

function Reports({ campaignId }: { campaignId: string }) {
    useLanguage();
    const access = useCampaignDashboard(campaignId);
    const download = useDownloadReport(campaignId);
    const campaign = useCampaign(campaignId);
    if (access.isPending || campaign.isPending) return <LoadingState />;
    if (campaign.isError)
        return (
            <ErrorState
                message={errorMessage(campaign.error)}
                onRetry={() => void campaign.refetch()}
            />
        );
    if (access.isError)
        return (
            <ErrorState
                message={errorMessage(access.error)}
                onRetry={() => void access.refetch()}
            />
        );

    const mode = campaign.data.content.contributionMode;
    const ops = access.data.operations;
    const fin = access.data.financialSummary;

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Báo cáo chiến dịch')}
                description={campaign.data.content.title}
                actions={
                    <Link
                        className="ui-button ui-button-secondary"
                        to={'/campaigns/' + campaign.data.slug}
                    >
                        {tr('Xem trang công khai →')}
                    </Link>
                }
            />

            <WorkspaceLinks id={campaignId} mode={mode} />

            <CampaignEndedNotice
                status={campaign.data.status}
                message={tr(
                    'Chiến dịch đã kết thúc — dữ liệu tổng kết và báo cáo đã được chốt ở trạng thái hiện tại.',
                )}
            />

            {/* Quick Summary Strip */}
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                {mode !== 'DONATION_ONLY' && (
                    <>
                        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Tình nguyện viên đã duyệt')}
                            </p>
                            <p className="mt-1.5 text-2xl font-extrabold text-primary tabular-nums">
                                {ops.applications.ACCEPTED}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Đã công nhận hoàn thành')}
                            </p>
                            <p className="mt-1.5 text-2xl font-extrabold text-emerald-600 tabular-nums">
                                {ops.verifiedCompletionCount}
                            </p>
                        </div>
                    </>
                )}
                {mode !== 'VOLUNTEER_ONLY' && (
                    <>
                        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Tổng quỹ đã xác nhận')}
                            </p>
                            <p className="mt-1.5 text-2xl font-extrabold text-primary tabular-nums">
                                {vnd(fin.verifiedDonations)}
                            </p>
                        </div>
                        <div className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Lượt ủng hộ thành công')}
                            </p>
                            <p className="mt-1.5 text-2xl font-extrabold text-amber-600 tabular-nums">
                                {fin.successfulDonationCount}
                            </p>
                        </div>
                    </>
                )}
            </div>

            {download.isPending && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-info-border bg-info-light px-4 py-3 text-sm font-medium text-info"
                >
                    <Icon name="refresh" size={16} className="animate-spin" />
                    <span>{tr('Đang chuẩn bị tải…')}</span>
                </div>
            )}
            {download.isSuccess && (
                <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-success-border bg-success-light px-4 py-3 text-sm font-semibold text-success"
                >
                    <Icon name="checkCircle" size={16} />
                    <span>{tr('Đã bắt đầu tải báo cáo.')}</span>
                </div>
            )}
            {download.isError && <ErrorState message={errorMessage(download.error)} />}

            {/* Report Export Cards */}
            <div className="grid gap-4 md:grid-cols-3">
                <section className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-xs transition-shadow hover:shadow-md">
                    <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="file" size={20} />
                    </span>
                    <h2 className="text-base font-bold text-text-primary">
                        {tr('Báo cáo tổng kết PDF')}
                    </h2>
                    <p className="mt-2 flex-1 text-xs leading-relaxed text-text-secondary">
                        {tr(
                            'Xuất văn bản A4 tổng hợp nhân lực tình nguyện và kết quả gây quỹ để lưu trữ hoặc trình ký.',
                        )}
                    </p>
                    <Button
                        variant="primary"
                        className="mt-5 w-full"
                        onClick={() =>
                            exportCampaignPdfReport(campaign.data.content.title, access.data)
                        }
                    >
                        <Icon name="download" size={15} />
                        <span>{tr('Xuất / In báo cáo PDF')}</span>
                    </Button>
                </section>

                {mode !== 'DONATION_ONLY' && (
                    <section className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-xs transition-shadow hover:shadow-md">
                        <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <Icon name="users" size={20} />
                        </span>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Báo cáo tình nguyện Excel')}
                        </h2>
                        <p className="mt-2 flex-1 text-xs leading-relaxed text-text-secondary">
                            {tr(
                                'Danh sách đăng ký tham gia, nhóm đóng góp và trạng thái công nhận hoàn thành.',
                            )}
                        </p>
                        <Button
                            variant="secondary"
                            className="mt-5 w-full"
                            disabled={download.isPending}
                            onClick={() => download.mutate('volunteers')}
                        >
                            <Icon name="download" size={15} />
                            <span>{tr('Tải file Excel')}</span>
                        </Button>
                    </section>
                )}

                {mode !== 'VOLUNTEER_ONLY' && (
                    <section className="flex flex-col rounded-2xl border border-border bg-surface p-6 shadow-xs transition-shadow hover:shadow-md">
                        <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                            <Icon name="wallet" size={20} />
                        </span>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Báo cáo tài chính Excel')}
                        </h2>
                        <p className="mt-2 flex-1 text-xs leading-relaxed text-text-secondary">
                            {tr(
                                'Tổng hợp nguồn tài trợ và các khoản đóng góp đã thanh toán thành công (chỉ dành cho người quản lý và quản trị viên).',
                            )}
                        </p>
                        <Button
                            variant="secondary"
                            className="mt-5 w-full"
                            disabled={download.isPending}
                            onClick={() => download.mutate('financial')}
                        >
                            <Icon name="download" size={15} />
                            <span>{tr('Tải file Excel')}</span>
                        </Button>
                    </section>
                )}
            </div>

            <p className="text-xs text-text-secondary">
                {tr(
                    'Số tiền và mã định danh được giữ chính xác trong Excel. Thời gian dùng UTC. Báo cáo lấy dữ liệu tại thời điểm tải.',
                )}
            </p>
        </div>
    );
}
