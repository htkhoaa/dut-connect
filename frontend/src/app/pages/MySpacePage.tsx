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
            ['/campaigns', 'Khám phá chiến dịch', 'Tìm hoạt động để tham gia hoặc quyên góp.', 'search'],
            [
                '/me/applications',
                'Đăng ký của tôi',
                'Theo dõi kết quả xét duyệt và đội tình nguyện.',
                'heart',
            ],
            ['/me/donations', 'Quyên góp của tôi', 'Kiểm tra trạng thái các khoản đóng góp.', 'wallet'],
            ['/me/tasks', 'Nhiệm vụ của tôi', 'Xem công việc được giao và cập nhật tiến độ.', 'check'],
            ['/me/history', 'Lịch sử tham gia', 'Xem kết quả hoàn thành và số giờ đã xác minh.', 'clock'],
        ],
    },
    {
        title: 'Tổ chức hoạt động',
        items: [
            ['/proposals/new', 'Tạo đề xuất', 'Chuẩn bị kế hoạch và gửi đề xuất để xét duyệt.', 'plus'],
            ['/proposals', 'Đề xuất của tôi', 'Theo dõi đề xuất đang chờ duyệt hoặc cần bổ sung.', 'file'],
            [
                '/manage/campaigns',
                'Chiến dịch tôi quản lý',
                'Điều phối thành viên, nhiệm vụ, tài chính và báo cáo.',
                'grid',
            ],
            ['/me/organizations', 'Tổ chức của tôi', 'Quản lý hồ sơ tổ chức và quyền đại diện.', 'building'],
        ],
    },
    {
        title: 'Tài khoản và trợ giúp',
        items: [
            ['/me/profile', 'Hồ sơ cá nhân', 'Cập nhật thông tin và kỹ năng của bạn.', 'users'],
            ['/me/settings', 'Cài đặt', 'Quản lý tùy chọn tài khoản.', 'shield'],
            ['/guide', 'Hướng dẫn tham gia', 'Xem các bước tham gia, quyên góp và tạo chiến dịch.', 'book'],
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
                    'Chọn việc bạn muốn làm. Các thông tin đăng ký, đóng góp và quản lý được tập trung tại đây.',
                )}
                actions={
                    user?.role === 'ADMIN' ? (
                        <Link to="/admin" className="ui-button ui-button-secondary">
                            <Icon name="shield" size={16} />
                            <span>{tr('Quản trị hệ thống')}</span>
                            <Icon name="arrow" size={15} />
                        </Link>
                    ) : undefined
                }
            />
            {groups.map((group) => (
                <section key={group.title} className="space-y-4">
                    <h2 className="text-xl font-bold text-text-primary">{tr(group.title)}</h2>
                    <div className="grid gap-4 md:grid-cols-3">
                        {group.items.map(([to, title, description, icon]) => (
                            <Link
                                key={to}
                                to={to}
                                className="group flex flex-col rounded-2xl border border-border bg-surface p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary-muted hover:shadow-md"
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
                                <h3 className="font-bold text-text-primary transition-colors group-hover:text-primary">
                                    {tr(title)}
                                </h3>
                                <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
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
