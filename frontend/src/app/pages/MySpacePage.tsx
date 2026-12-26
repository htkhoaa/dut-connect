import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../../shared/components/Icon';
import { UserAvatar } from '../../features/profile/avatar';
import { tr, renderText, useLanguage } from '../../shared/lib/i18n';
import { useAuth } from '../../features/auth/store';

interface SpaceTile {
    to: string;
    title: string;
    description: string;
    icon: IconName;
    tint: string;
}

const groups: {
    title: string;
    subtitle: string;
    items: SpaceTile[];
}[] = [
    {
        title: 'Tham gia và đóng góp',
        subtitle: 'Theo dõi các hoạt động tình nguyện và khoản ủng hộ của bạn.',
        items: [
            {
                to: '/me/applications',
                title: 'Đăng ký của tôi',
                description: 'Xem kết quả xét duyệt đơn và nhóm đóng góp.',
                icon: 'heart',
                tint: 'bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white',
            },
            {
                to: '/me/tasks',
                title: 'Nhiệm vụ của tôi',
                description: 'Cập nhật tiến độ các công việc được phân công.',
                icon: 'check',
                tint: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
            },
            {
                to: '/me/donations',
                title: 'Quyên góp của tôi',
                description: 'Kiểm tra trạng thái và biên nhận các khoản ủng hộ.',
                icon: 'wallet',
                tint: 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white',
            },
            {
                to: '/me/history',
                title: 'Lịch sử tham gia',
                description: 'Xem kết quả hoàn thành và số giờ đã xác minh.',
                icon: 'clock',
                tint: 'bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white',
            },
        ],
    },
    {
        title: 'Tổ chức & tài khoản',
        subtitle: 'Điều phối chiến dịch, đề xuất ý tưởng và cập nhật hồ sơ cá nhân.',
        items: [
            {
                to: '/manage/campaigns',
                title: 'Chiến dịch tôi quản lý',
                description: 'Điều phối tình nguyện viên, nhiệm vụ và báo cáo.',
                icon: 'grid',
                tint: 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white',
            },
            {
                to: '/proposals',
                title: 'Đề xuất của tôi',
                description: 'Theo dõi bản nháp và đề xuất đang chờ phê duyệt.',
                icon: 'file',
                tint: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
            },
            {
                to: '/me/organizations',
                title: 'Tổ chức của tôi',
                description: 'Quản lý câu lạc bộ, đội nhóm và quyền đại diện.',
                icon: 'building',
                tint: 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white',
            },
            {
                to: '/me/profile',
                title: 'Hồ sơ cá nhân',
                description: 'Cập nhật thông tin sinh viên, ảnh đại diện và kỹ năng.',
                icon: 'users',
                tint: 'bg-teal-50 text-teal-600 group-hover:bg-teal-600 group-hover:text-white',
            },
        ],
    },
];

export function MySpacePage() {
    useLanguage();
    const user = useAuth((s) => s.user);
    const isAdmin = user?.role === 'ADMIN';

    return (
        <div className="space-y-8">
            {/* Personalized Hero Header */}
            <section className="relative overflow-hidden rounded-3xl border border-primary-muted/70 bg-gradient-to-br from-blue-600 via-primary to-sky-600 p-6 text-white shadow-md sm:p-8">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-white/10 blur-2xl"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-sky-300/15 blur-2xl"
                />
                <div className="relative flex flex-wrap items-center justify-between gap-6">
                    <div className="flex min-w-0 items-center gap-4">
                        <UserAvatar className="h-16 w-16 text-xl ring-4 ring-white/30 shadow-md" />
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-blue-100">
                                {tr('KHÔNG GIAN CỦA BẠN')}
                            </p>
                            <h1 className="mt-1 truncate text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                                {user ? renderText(user.fullName) : tr('Không gian của tôi')}
                            </h1>
                            {user && (
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-blue-100">
                                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 font-semibold text-white backdrop-blur-xs">
                                        {isAdmin
                                            ? tr('Quản trị viên hệ thống')
                                            : renderText(user.studentId)}
                                    </span>
                                    <span className="truncate opacity-90">
                                        {renderText(user.email)}
                                    </span>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            to="/proposals/new"
                            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-primary shadow-sm transition-all hover:-translate-y-0.5 hover:bg-blue-50"
                        >
                            <Icon name="plus" size={16} />
                            <span>{tr('Tạo đề xuất')}</span>
                        </Link>
                        <Link
                            to="/campaigns"
                            className="inline-flex items-center gap-2 rounded-xl border border-white/35 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
                        >
                            <Icon name="spark" size={16} />
                            <span>{tr('Khám phá chiến dịch')}</span>
                        </Link>
                        {isAdmin && (
                            <Link
                                to="/admin"
                                className="inline-flex items-center gap-2 rounded-xl border border-white/35 bg-slate-900/30 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-xs transition-colors hover:bg-slate-900/45"
                            >
                                <Icon name="shield" size={16} />
                                <span>{tr('Quản trị hệ thống')}</span>
                            </Link>
                        )}
                    </div>
                </div>
            </section>

            {/* Grouped Action Grids */}
            {groups.map((group) => (
                <section key={group.title} className="space-y-4">
                    <div>
                        <h2 className="text-lg font-extrabold tracking-tight text-text-primary">
                            {tr(group.title)}
                        </h2>
                        <p className="mt-0.5 text-xs text-text-secondary">{tr(group.subtitle)}</p>
                    </div>
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {group.items.map((item) => (
                            <Link
                                key={item.to}
                                to={item.to}
                                className="group flex h-full flex-col rounded-2xl border border-border/90 bg-surface/95 p-5 shadow-xs backdrop-blur-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                            >
                                <div className="mb-3.5 flex items-center justify-between">
                                    <span
                                        className={`inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors duration-200 ${item.tint}`}
                                    >
                                        <Icon name={item.icon} size={19} />
                                    </span>
                                    <Icon
                                        name="arrow"
                                        size={16}
                                        className="text-text-secondary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                                    />
                                </div>
                                <h3 className="text-sm font-bold text-text-primary transition-colors group-hover:text-primary">
                                    {tr(item.title)}
                                </h3>
                                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                                    {tr(item.description)}
                                </p>
                            </Link>
                        ))}
                    </div>
                </section>
            ))}

            {/* Quick Utilities Strip */}
            <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border/90 bg-surface/90 px-5 py-4 shadow-xs backdrop-blur-xs">
                <div className="flex items-center gap-3 text-xs text-text-secondary">
                    <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-surface-muted text-text-secondary">
                        <Icon name="settings" size={15} />
                    </span>
                    <span>
                        {tr('Cần tùy chỉnh ngôn ngữ, ủng hộ ẩn danh hoặc xem hướng dẫn sử dụng?')}
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link to="/me/settings" className="ui-button ui-button-secondary text-xs">
                        <Icon name="settings" size={14} />
                        <span>{tr('Cài đặt')}</span>
                    </Link>
                    <Link to="/guide" className="ui-button ui-button-secondary text-xs">
                        <Icon name="book" size={14} />
                        <span>{tr('Hướng dẫn tham gia')}</span>
                    </Link>
                </div>
            </section>
        </div>
    );
}
