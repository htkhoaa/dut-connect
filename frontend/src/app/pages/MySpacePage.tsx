import { Link } from 'react-router-dom';
import { PageHeader } from '../../shared/components/PageHeader';
import { Icon, type IconName } from '../../shared/components/Icon';
import { tr, useLanguage } from '../../shared/lib/i18n';
import { useAuth } from '../../features/auth/store';

const groups: {
    title: string;
    items: readonly (readonly [string, string, string, IconName])[];
}[] = [
    {
        title: 'Tham gia và đóng góp',
        items: [
            [
                '/me/applications',
                'Đăng ký của tôi',
                'Theo dõi kết quả xét duyệt và đội tình nguyện.',
                'heart',
            ],
            [
                '/me/tasks',
                'Nhiệm vụ của tôi',
                'Xem công việc được giao và cập nhật tiến độ.',
                'check',
            ],
            [
                '/me/donations',
                'Quyên góp của tôi',
                'Kiểm tra trạng thái các khoản đóng góp.',
                'wallet',
            ],
            [
                '/me/history',
                'Lịch sử tham gia',
                'Xem kết quả hoàn thành và số giờ đã xác minh.',
                'clock',
            ],
        ],
    },
    {
        title: 'Tổ chức hoạt động',
        items: [
            [
                '/manage/campaigns',
                'Chiến dịch tôi quản lý',
                'Điều phối thành viên, nhiệm vụ và báo cáo.',
                'grid',
            ],
            [
                '/proposals',
                'Đề xuất của tôi',
                'Theo dõi đề xuất đang chờ duyệt hoặc cần bổ sung.',
                'file',
            ],
            [
                '/me/organizations',
                'Tổ chức của tôi',
                'Quản lý hồ sơ tổ chức và quyền đại diện.',
                'building',
            ],
            [
                '/me/profile',
                'Hồ sơ cá nhân',
                'Cập nhật thông tin, ảnh đại diện và kỹ năng.',
                'users',
            ],
        ],
    },
];

export function MySpacePage() {
    useLanguage();
    const user = useAuth((s) => s.user);
    return (
        <div className="space-y-8">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CỦA BẠN')}
                title={tr('Không gian của tôi')}
                description={tr(
                    'Mọi đăng ký, nhiệm vụ, quyên góp và hoạt động quản lý của bạn được tập trung tại đây.',
                )}
                actions={
                    <div className="flex flex-wrap gap-2.5">
                        <Link to="/proposals/new" className="ui-button ui-button-primary">
                            <Icon name="plus" size={16} />
                            <span>{tr('Tạo đề xuất')}</span>
                        </Link>
                        {user?.role === 'ADMIN' && (
                            <Link to="/admin" className="ui-button ui-button-secondary">
                                <Icon name="shield" size={16} />
                                <span>{tr('Quản trị hệ thống')}</span>
                            </Link>
                        )}
                    </div>
                }
            />
            {groups.map((group) => (
                <section key={group.title} className="space-y-3.5">
                    <h2 className="text-lg font-bold text-text-primary">{tr(group.title)}</h2>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {group.items.map(([to, title, description, icon]) => (
                            <Link
                                key={to}
                                to={to}
                                className="group flex h-full flex-col rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-muted hover:shadow-md"
                            >
                                <div className="mb-3 flex items-center justify-between">
                                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-light text-primary transition-colors group-hover:bg-primary group-hover:text-white">
                                        <Icon name={icon} size={18} />
                                    </span>
                                    <Icon
                                        name="arrow"
                                        size={16}
                                        className="text-text-secondary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                                    />
                                </div>
                                <h3 className="text-sm font-bold text-text-primary transition-colors group-hover:text-primary">
                                    {tr(title)}
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                                    {tr(description)}
                                </p>
                            </Link>
                        ))}
                    </div>
                </section>
            ))}
        </div>
    );
}
