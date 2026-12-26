import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { Link } from 'react-router-dom';
import { useAdminDashboard } from './hooks';
import { MetricGrid } from './MetricGrid';
import { vnd } from '../campaigns/presentation';
import { Card } from '../../shared/components/Card';
import { Button } from '../../shared/components/Button';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';
import { Icon, type IconName } from '../../shared/components/Icon';
import { PageHeader } from '../../shared/components/PageHeader';

const shortcuts: readonly [string, string, IconName][] = [
    ['/admin/proposals', 'Duyệt đề xuất', 'file'],
    ['/admin/organizations', 'Xác minh tổ chức', 'shield'],
    ['/admin/expenses', 'Duyệt chi phí', 'file'],
    ['/admin/payouts', 'Giải ngân quyên góp', 'wallet'],
    ['/admin/users', 'Quản lý người dùng', 'users'],
    ['/admin/categories', 'Danh mục', 'grid'],
];

export function AdminDashboardPage() {
    useLanguage();
    const query = useAdminDashboard();
    if (query.isPending) return <LoadingState />;
    if (query.isError)
        return (
            <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        );
    const d = query.data;
    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('TỔNG QUAN HỆ THỐNG')}
                title={tr('Cùng nhìn lại những đóng góp')}
                description={tr(
                    'Theo dõi hoạt động, việc cần xử lý và những giá trị cộng đồng đã được xác nhận.',
                )}
                actions={
                    <Button
                        variant="secondary"
                        disabled={query.isFetching}
                        onClick={() => void query.refetch()}
                    >
                        <Icon name="refresh" size={16} />
                        <span>{tr('Làm mới tổng quan')}</span>
                    </Button>
                }
            />
            <MetricGrid
                items={[
                    [tr('Chiến dịch đang hoạt động'), d.activeCampaigns, { icon: 'flag' }],
                    [
                        tr('Chiến dịch đã hoàn thành'),
                        d.completedCampaigns,
                        { icon: 'checkCircle', highlight: 'success' },
                    ],
                    [
                        tr('Đề xuất chờ duyệt'),
                        d.pendingProposals,
                        {
                            icon: 'file',
                            highlight: d.pendingProposals > 0 ? 'warning' : undefined,
                        },
                    ],
                    [
                        tr('Tổ chức chờ xác minh'),
                        d.pendingOrganizationVerifications,
                        {
                            icon: 'shield',
                            highlight:
                                d.pendingOrganizationVerifications > 0 ? 'warning' : undefined,
                        },
                    ],
                    [tr('Tổ chức đã xác minh'), d.verifiedOrganizations, { icon: 'building' }],
                    [tr('Sinh viên được chấp nhận'), d.uniqueAcceptedVolunteers, { icon: 'users' }],
                    [
                        tr('Giờ tình nguyện đã xác minh'),
                        d.verifiedVolunteerHours,
                        { icon: 'clock' },
                    ],
                    [
                        tr('Đóng góp đã xác nhận'),
                        vnd(d.successfulDonationVolume),
                        { icon: 'wallet', highlight: 'primary' },
                    ],
                    [
                        tr('Chiến dịch đang gây quỹ'),
                        d.activeFundraisingCampaigns,
                        { icon: 'heart' },
                    ],
                    [
                        tr('Chi phí chờ duyệt'),
                        d.pendingExpenses,
                        {
                            icon: 'alert',
                            highlight: d.pendingExpenses > 0 ? 'warning' : undefined,
                        },
                    ],
                ]}
            />
            <p className="text-xs leading-relaxed text-text-secondary">
                {tr(
                    'Số liệu tích lũy toàn hệ thống. Chiến dịch hoạt động là chiến dịch đang triển khai. Gây quỹ gồm chiến dịch mở hoặc hoạt động chưa hết hạn. Giờ tình nguyện chỉ tính kết quả đã xác minh và khoản đóng góp chỉ tính thanh toán thành công.',
                )}
            </p>
            <Card>
                <h2 className="mb-4 text-lg font-bold text-text-primary">
                    {tr('Lối tắt quản trị')}
                </h2>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {renderText(
                        shortcuts.map(([path, label, icon]) => (
                            <Link
                                key={path}
                                className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4 text-sm font-semibold text-text-primary transition-colors hover:border-primary-muted hover:bg-primary-light hover:text-primary"
                                to={path}
                            >
                                <span className="flex items-center gap-3">
                                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                                        <Icon name={icon} size={17} />
                                    </span>
                                    <span>{renderText(tr(label))}</span>
                                </span>
                                <Icon
                                    name="arrow"
                                    size={16}
                                    className="text-text-secondary transition-colors group-hover:text-primary"
                                />
                            </Link>
                        )),
                    )}
                </div>
            </Card>
        </div>
    );
}
