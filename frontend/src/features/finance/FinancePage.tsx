import { useLanguage, tr } from '../../shared/lib/i18n';
import { useParams, Link } from 'react-router-dom';
import { useCampaign } from '../campaigns/hooks';
import { useAuth } from '../auth/store';
import { FinancialSummaryCard } from './FinancialSummaryCard';
import { WorkspaceLinks, CampaignEndedNotice } from '../coordination/components';
import { PageHeader } from '../../shared/components/PageHeader';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';

export function FinancePage() {
    useLanguage();
    const { campaignId = '' } = useParams();
    return <CampaignFinance key={campaignId} campaignId={campaignId} />;
}

function CampaignFinance({ campaignId }: { campaignId: string }) {
    useLanguage();
    const campaign = useCampaign(campaignId);
    const user = useAuth((s) => s.user);

    if (campaign.isPending) return <LoadingState />;
    if (campaign.isError)
        return (
            <ErrorState
                message={errorMessage(campaign.error)}
                onRetry={() => void campaign.refetch()}
            />
        );

    const c = campaign.data;
    if (!c.ownRole && user?.role !== 'ADMIN')
        return <ErrorState message={tr('Bạn cần quyền quản lý chiến dịch.')} />;

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CHIẾN DỊCH')}
                title={tr('Tài chính chiến dịch')}
                description={c.content.title}
                actions={
                    <Link
                        className="ui-button ui-button-secondary"
                        to={'/campaigns/' + c.slug}
                    >
                        {tr('Xem trang công khai →')}
                    </Link>
                }
            />
            <WorkspaceLinks id={campaignId} mode={c.content.contributionMode} />
            <CampaignEndedNotice
                status={c.status}
                message={tr(
                    'Chiến dịch đã kết thúc — không tiếp nhận thêm quyên góp mới ở trạng thái hiện tại.',
                )}
            />
            <FinancialSummaryCard campaignId={campaignId} />
        </div>
    );
}
