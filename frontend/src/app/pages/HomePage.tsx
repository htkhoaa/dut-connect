import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { Link, Navigate } from 'react-router-dom';
import { dutPhotography } from '../../shared/lib/dutPhotography';
import { useCampaigns } from '../../features/campaigns/hooks';
import type { CampaignFilters } from '../../features/campaigns/types';
import { CampaignCard } from '../../features/campaigns/components/CampaignCard';
import { useOrganizations } from '../../features/organizations/hooks';
import { OrganizationCard } from '../../features/organizations/components/OrganizationCard';
import { useFundraisingProgress } from '../../features/finance/hooks';
import { useAuth } from '../../features/auth/store';
import { Card } from '../../shared/components/Card';
import { Icon, type IconName } from '../../shared/components/Icon';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';
import { ActivityGallery } from '../../features/campaigns/ActivityGallery';

const filters: CampaignFilters = {
    page: 0,
    q: '',
    status: 'OPEN',
    categoryId: '',
    organizationId: '',
    organizerType: '',
    contributionMode: '',
    sort: 'newest',
};

const ways: { icon: IconName; title: string; description: string }[] = [
    {
        icon: 'users',
        title: 'Góp thời gian & kỹ năng',
        description:
            'Mang kiến thức Bách khoa đến những nơi cần bạn, từ công nghệ đến hoạt động cộng đồng.',
    },
    {
        icon: 'heart',
        title: 'Tiếp sức những điều tốt',
        description:
            'Ủng hộ chiến dịch bạn quan tâm, theo dõi tiến độ gây quỹ và đóng góp đã được xác nhận.',
    },
    {
        icon: 'shield',
        title: 'Minh bạch từng hành động',
        description:
            'Tổ chức được xác minh, đóng góp được ghi nhận tự động và quá trình tham gia minh bạch.',
    },
];

export function HomePage() {
    useLanguage();
    const user = useAuth((s) => s.user);
    const campaigns = useCampaigns('public', filters);
    const organizations = useOrganizations('public', 0, '', '');
    const featured = campaigns.data?.items.slice(0, 6) || [];
    const progress = useFundraisingProgress(
        featured.filter((c) => c.contributionMode !== 'VOLUNTEER_ONLY').map((c) => c.id),
    );
    if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;

    const openCampaignCount = campaigns.data?.totalElements;
    const verifiedOrgCount = organizations.data?.totalElements;

    return (
        <div className="landing-page">
            <section className="landing-hero">
                <div className="landing-hero-copy">
                    <span className="hero-kicker">
                        <Icon name="shield" size={14} />
                        {tr('Cộng đồng sinh viên Bách khoa Đà Nẵng')}
                    </span>
                    <h1>
                        {tr('Từ Bách khoa,')}
                        <br />
                        <span className="text-primary">{tr('lan tỏa điều tốt.')}</span>
                    </h1>
                    <p className="hero-description">
                        {tr(
                            'Kết nối với những chiến dịch ý nghĩa. Góp thời gian, kỹ năng và sự sẻ chia để cùng tạo nên thay đổi.',
                        )}
                    </p>
                    <div className="mt-7 flex flex-wrap gap-3">
                        <Link to="/campaigns" className="ui-button ui-button-accent">
                            {tr('Khám phá chiến dịch')}
                            <Icon name="arrow" size={18} />
                        </Link>
                        <Link to="/organizations" className="ui-button ui-button-secondary">
                            {tr('Gặp gỡ tổ chức')}
                        </Link>
                    </div>
                    <p className="mt-4 text-sm">
                        <Link
                            to="/guide"
                            className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
                        >
                            <span>{tr('Hướng dẫn tham gia')}</span>
                            <Icon name="arrow" size={15} />
                        </Link>
                    </p>

                    {/* Live Impact & Trust Proof Strip */}
                    <div className="mt-7 grid grid-cols-2 gap-3 border-t border-border pt-6 sm:grid-cols-3">
                        <div className="rounded-xl bg-surface-muted/80 px-3.5 py-2.5">
                            <p className="text-lg font-extrabold text-primary tabular-nums">
                                {openCampaignCount != null ? openCampaignCount : '—'}
                            </p>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Chiến dịch')}
                            </p>
                        </div>
                        <div className="rounded-xl bg-surface-muted/80 px-3.5 py-2.5">
                            <p className="text-lg font-extrabold text-text-primary tabular-nums">
                                {verifiedOrgCount != null ? verifiedOrgCount : '—'}
                            </p>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Tổ chức')}
                            </p>
                        </div>
                        <div className="col-span-2 rounded-xl bg-success-light/80 px-3.5 py-2.5 sm:col-span-1">
                            <p className="flex items-center gap-1.5 text-sm font-bold text-success">
                                <Icon name="checkCircle" size={16} />
                                <span>100%</span>
                            </p>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Đóng góp đã xác nhận')}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="landing-hero-art">
                    <img
                        src={dutPhotography.main.src}
                        alt={dutPhotography.main.alt}
                        fetchPriority="high"
                    />
                    <div className="floating-note">
                        <span className="icon-tile">
                            <Icon name="shield" size={22} />
                        </span>
                        <div>
                            <strong>{tr('Minh bạch từng hành động')}</strong>
                            <p>{tr('Một nền tảng · Nhiều cách để cống hiến')}</p>
                        </div>
                    </div>
                    <div className="photo-pill">
                        <Icon name="leaf" size={15} />
                        {tr('Tuổi trẻ Bách khoa · Sống có ích')}
                    </div>
                </div>
            </section>

            <section aria-label={tr('Cách đóng góp')} className="contribution-grid">
                {renderText(
                    ways.map((item) => (
                        <Card key={item.title} className="contribution-card">
                            <span className="icon-tile">
                                <Icon name={item.icon} size={22} />
                            </span>
                            <div>
                                <h2 className="text-base font-bold text-text-primary">
                                    {renderText(item.title)}
                                </h2>
                                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
                                    {renderText(item.description)}
                                </p>
                            </div>
                        </Card>
                    )),
                )}
            </section>

            <section>
                <div className="section-heading">
                    <div>
                        <p className="eyebrow text-primary">{tr('CÙNG HÀNH ĐỘNG')}</p>
                        <h2 className="mt-2">{tr('Một chiến dịch. Nhiều giá trị.')}</h2>
                        <p className="mt-2 text-text-secondary">
                            {tr('Những hoạt động đang mở và chờ bạn góp sức.')}
                        </p>
                    </div>
                    <Link to="/campaigns" className="ui-button ui-button-secondary">
                        {tr('Xem tất cả')}
                        <Icon name="arrow" size={16} />
                    </Link>
                </div>
                {renderText(
                    campaigns.isPending ? (
                        <LoadingState />
                    ) : campaigns.isError ? (
                        <ErrorState
                            message={errorMessage(campaigns.error)}
                            onRetry={() => void campaigns.refetch()}
                        />
                    ) : featured.length === 0 ? (
                        <EmptyState
                            message={tr(
                                'Chưa có chiến dịch đang mở. Hãy quay lại để khám phá hoạt động mới.',
                            )}
                        />
                    ) : (
                        <div className="campaign-grid">
                            {renderText(
                                featured.map((c) => (
                                    <CampaignCard
                                        key={c.id}
                                        campaign={c}
                                        progress={progress.data?.find((p) => p.campaignId === c.id)}
                                        financialPending={progress.isPending}
                                        financialError={progress.isError}
                                        onRetry={() => void progress.refetch()}
                                    />
                                )),
                            )}
                        </div>
                    ),
                )}
            </section>

            <ActivityGallery />

            <section className="community-banner">
                <div className="community-banner-art">
                    <img
                        src={dutPhotography.garden.src}
                        alt={dutPhotography.garden.alt}
                        loading="lazy"
                    />
                </div>
                <div className="community-banner-copy">
                    <p className="eyebrow text-primary">{tr('TRI THỨC ĐỂ SẺ CHIA')}</p>
                    <h2>
                        {tr('Điều bạn biết,')}
                        <br />
                        {tr('có thể là điều ai đó cần.')}
                    </h2>
                    <p>
                        {tr(
                            'Dạy một buổi học, hỗ trợ một kỹ năng, cùng làm một dự án. Hãy tìm cách đóng góp phù hợp với bạn và để hành trình sinh viên trở nên ý nghĩa hơn.',
                        )}
                    </p>
                    <Link to={user ? '/me/profile' : '/login'} className="ui-button ui-button-primary">
                        {renderText(
                            user ? tr('Hoàn thiện hồ sơ của bạn') : tr('Đăng nhập để bắt đầu'),
                        )}
                        <Icon name="arrow" size={16} />
                    </Link>
                </div>
            </section>

            <section>
                <div className="section-heading">
                    <div>
                        <p className="eyebrow text-primary">{tr('KẾT NỐI CÙNG NHAU')}</p>
                        <h2 className="mt-2">{tr('Những tổ chức cùng chung mục tiêu')}</h2>
                        <p className="mt-2 text-text-secondary">
                            {tr('Đoàn, hội, câu lạc bộ và các đội sinh viên đã được xác minh.')}
                        </p>
                    </div>
                    <Link to="/organizations" className="ui-button ui-button-secondary">
                        {tr('Khám phá')}
                        <Icon name="arrow" size={16} />
                    </Link>
                </div>
                {renderText(
                    organizations.isPending ? (
                        <LoadingState />
                    ) : organizations.isError ? (
                        <ErrorState
                            message={errorMessage(organizations.error)}
                            onRetry={() => void organizations.refetch()}
                        />
                    ) : organizations.data.items.length === 0 ? (
                        <EmptyState
                            message={tr('Các tổ chức được xác minh sẽ xuất hiện tại đây.')}
                        />
                    ) : (
                        <div className="campaign-grid">
                            {renderText(
                                organizations.data.items
                                    .slice(0, 3)
                                    .map((o) => <OrganizationCard key={o.id} organization={o} />),
                            )}
                        </div>
                    ),
                )}
            </section>

            <section className="join-banner">
                <div>
                    <span className="eyebrow text-white/90">{tr('BẮT ĐẦU TỪ HÔM NAY')}</span>
                    <h2>{tr('Sẵn sàng viết tiếp câu chuyện của bạn?')}</h2>
                    <p>
                        {tr(
                            'Đăng nhập bằng tài khoản Microsoft DUT để bắt đầu hành trình đóng góp.',
                        )}
                    </p>
                </div>
                <Link to={user ? '/campaigns' : '/login'} className="ui-button join-button">
                    {renderText(user ? tr('Tìm chiến dịch phù hợp') : tr('Đăng nhập'))}
                    <Icon name="arrow" size={17} />
                </Link>
            </section>
        </div>
    );
}
