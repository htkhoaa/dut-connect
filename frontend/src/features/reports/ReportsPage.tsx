import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { Link, useParams } from 'react-router-dom';
import { useDownloadReport } from './hooks';
import { useCampaignDashboard } from '../dashboard/hooks';
import { useCampaign } from '../campaigns/hooks';
import { Card } from '../../shared/components/Card';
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
    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Báo cáo chiến dịch')}
                actions={
                    <Link
                        className="ui-button ui-button-secondary"
                        to={'/manage/campaigns/' + campaignId}
                    >
                        {tr('Không gian chiến dịch')}
                    </Link>
                }
            />
            <Card>
                <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
                    <Icon name="file" size={20} className="text-primary" />
                    <span>{tr('Xuất Báo cáo tổng kết PDF')}</span>
                </h2>
                <p className="mb-4 text-sm text-text-secondary">
                    {tr(
                        'Xuất báo cáo tổng kết chính thức dạng văn bản A4 bao gồm số liệu nhân lực tình nguyện và cân đối thu chi tài chính để lưu trữ hoặc trình ký.',
                    )}
                </p>
                <Button
                    variant="primary"
                    onClick={() =>
                        exportCampaignPdfReport(campaign.data.content.title, access.data)
                    }
                >
                    <Icon name="download" size={16} />
                    <span>{tr('Xuất / In báo cáo PDF')}</span>
                </Button>
            </Card>
            <Card>
                <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
                    <Icon name="users" size={20} className="text-primary" />
                    <span>{tr('Báo cáo tình nguyện Excel')}</span>
                </h2>
                <p className="mb-4 text-sm text-text-secondary">
                    {tr(
                        'Đăng ký tham gia, nhóm đóng góp, điểm danh và số giờ hoàn thành đã xác minh.',
                    )}
                </p>
                <Button disabled={download.isPending} onClick={() => download.mutate('volunteers')}>
                    <Icon name="download" size={16} />
                    <span>{tr('Tải báo cáo tình nguyện')}</span>
                </Button>
            </Card>
            <Card>
                <h2 className="mb-3 flex items-center gap-2 text-xl font-bold">
                    <Icon name="wallet" size={20} className="text-primary" />
                    <span>{tr('Báo cáo tài chính Excel')}</span>
                </h2>
                <p className="mb-4 text-sm text-text-secondary">
                    {tr(
                        'Tổng hợp nguồn tài trợ, khoản đóng góp và chi phí theo trạng thái. Chỉ khoản đã thanh toán và chi phí đã duyệt được tính vào tổng. Danh tính người ủng hộ chỉ dành cho người quản lý và quản trị viên.',
                    )}
                </p>
                <Button disabled={download.isPending} onClick={() => download.mutate('financial')}>
                    <Icon name="download" size={16} />
                    <span>{tr('Tải báo cáo tài chính')}</span>
                </Button>
            </Card>
            <p className="text-sm text-text-secondary">
                {tr(
                    'Số tiền và mã định danh được giữ chính xác trong Excel. Thời gian dùng UTC. Báo cáo lấy dữ liệu tại thời điểm tải.',
                )}
            </p>
            {renderText(download.isPending && <p role="status">{tr('Đang chuẩn bị tải…')}</p>)}
            {renderText(
                download.isSuccess && (
                    <p role="status" className="font-medium text-success">
                        {tr('Đã bắt đầu tải báo cáo.')}
                    </p>
                ),
            )}
            {renderText(download.isError && <ErrorState message={errorMessage(download.error)} />)}
        </div>
    );
}
