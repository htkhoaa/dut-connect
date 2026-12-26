import { useLanguage, tr, renderText, locale } from '../../../shared/lib/i18n';
import { Link } from 'react-router-dom';
import type { CampaignSummary } from '../types';
import type { FundraisingProgress } from '../../finance/types';
import { campaignStatuses, modes } from '../presentation';
import { campaignVisual } from '../visuals';
import { catalogLabel } from '../../../shared/lib/catalogLabels';
import { Card } from '../../../shared/components/Card';
import { Icon } from '../../../shared/components/Icon';
import { Badge } from '../../../shared/components/Badge';
import { Fundraising } from '../../finance/Fundraising';
import { displayName, isDemoName } from '../../../shared/lib/demoPresentation';

export function CampaignCard({
    campaign: c,
    progress,
    financialPending,
    financialError,
    onRetry,
    managed = false,
}: {
    campaign: CampaignSummary;
    progress?: FundraisingProgress;
    financialPending?: boolean;
    financialError?: boolean;
    onRetry?: () => void;
    managed?: boolean;
}) {
    useLanguage();
    const visual = campaignVisual(c.categoryName, c.title);
    const path = managed ? '/manage/campaigns/' + c.id : '/campaigns/' + c.slug;
    const isSimulated = c.summary.includes('mô phỏng');
    const isDemo = isDemoName(c.title);

    return (
        <Card className="campaign-card flex h-full flex-col">
            <Link to={path} className="campaign-cover block" tabIndex={-1} aria-hidden="true">
                <img src={visual.image} alt="" loading="lazy" />
                <span className="cover-badge">
                    <Badge tone={campaignStatuses[c.status].tone}>
                        {renderText(campaignStatuses[c.status].label)}
                    </Badge>
                </span>
                <span className="absolute right-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-semibold text-text-primary shadow-xs backdrop-blur-xs">
                    {renderText(modes[c.contributionMode])}
                </span>
            </Link>

            <div className="campaign-card-body flex flex-1 flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                    <p className="flex min-w-0 items-center gap-1.5 truncate text-xs font-semibold text-primary">
                        <Icon name={visual.icon} size={14} />
                        <span className="truncate">{renderText(catalogLabel(c.categoryName))}</span>
                    </p>
                    {renderText(
                        (isSimulated || isDemo) && (
                            <span className="shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-text-secondary">
                                {isSimulated ? tr('Lịch mô phỏng') : tr('Dữ liệu mẫu')}
                            </span>
                        ),
                    )}
                </div>

                <h2 className="line-clamp-2 min-h-[2.75rem]">
                    <Link to={path} className="transition-colors hover:text-primary">
                        {renderText(displayName(c.title))}
                    </Link>
                </h2>

                <p className="card-summary min-h-[2.5rem] text-xs text-text-secondary">
                    {renderText(c.summary)}
                </p>

                <div className="space-y-1.5 border-t border-border/70 pt-2.5 text-xs text-text-secondary">
                    <p className="flex items-center gap-1.5 truncate">
                        <Icon name="building" size={14} />
                        <span className="truncate">{renderText(displayName(c.organizerName))}</span>
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 tabular-nums">
                        <span className="inline-flex items-center gap-1.5">
                            <Icon name="calendar" size={14} />
                            <span>
                                {renderText(
                                    new Date(c.startDate + 'T00:00:00').toLocaleDateString(
                                        locale(),
                                    ),
                                )}{' '}
                                –{' '}
                                {renderText(
                                    new Date(c.endDate + 'T00:00:00').toLocaleDateString(locale()),
                                )}
                            </span>
                        </span>
                        {renderText(
                            c.targetVolunteerCount != null &&
                                c.contributionMode !== 'DONATION_ONLY' && (
                                    <span className="inline-flex items-center gap-1 font-medium text-text-primary">
                                        <Icon
                                            name="users"
                                            size={14}
                                            className="text-text-secondary"
                                        />
                                        <strong>{renderText(c.targetVolunteerCount)}</strong>
                                        <span className="text-text-secondary">
                                            {tr('vị trí tình nguyện')}
                                        </span>
                                    </span>
                                ),
                        )}
                    </div>
                </div>

                <div className="mt-auto space-y-3 pt-1">
                    {renderText(
                        c.contributionMode !== 'VOLUNTEER_ONLY' &&
                            (progress ? (
                                <Fundraising
                                    raised={progress.verifiedDonations}
                                    goal={c.fundraisingGoal}
                                />
                            ) : financialError ? (
                                <div className="flex items-center justify-between gap-2 rounded-lg border border-danger-border bg-danger-light px-2.5 py-1.5 text-xs text-danger">
                                    <span>{tr('Chưa tải được tiến độ.')}</span>
                                    <button
                                        type="button"
                                        className="font-semibold underline"
                                        onClick={onRetry}
                                    >
                                        {tr('Thử lại')}
                                    </button>
                                </div>
                            ) : financialPending ? (
                                <p role="status" className="text-xs text-text-secondary">
                                    {tr('Đang tải tiến độ…')}
                                </p>
                            ) : null),
                    )}
                    <Link to={path} className="card-link">
                        <span>
                            {renderText(managed ? tr('Quản lý chiến dịch') : tr('Xem chiến dịch'))}
                        </span>
                        <Icon name="arrow" size={16} />
                    </Link>
                </div>
            </div>
        </Card>
    );
}
