import { useLanguage, tr, renderText } from '../../../shared/lib/i18n';
import { NavLink } from 'react-router-dom';
import { Icon, type IconName } from '../../../shared/components/Icon';
import type { ContributionMode } from '../types';

interface NavItem {
    path: string;
    label: string;
    description: string;
    icon: IconName;
    tint: string;
    modes?: ContributionMode[];
}

const allItems: NavItem[] = [
    {
        path: 'applications',
        label: 'Đăng ký tình nguyện',
        description: 'Xét duyệt đơn đăng ký và phân nhóm đóng góp.',
        icon: 'heart',
        tint: 'bg-rose-50 text-rose-600 group-hover:bg-rose-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        path: 'team',
        label: 'Đội tình nguyện',
        description: 'Xem danh sách thành viên chính thức đã duyệt.',
        icon: 'users',
        tint: 'bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        path: 'meetings',
        label: 'Lịch họp',
        description: 'Lên lịch họp trực tuyến hoặc trực tiếp cho đội.',
        icon: 'calendar',
        tint: 'bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        path: 'tasks',
        label: 'Nhiệm vụ',
        description: 'Giao việc, theo dõi tiến độ và xác minh kết quả.',
        icon: 'check',
        tint: 'bg-emerald-50 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        path: 'completions',
        label: 'Công nhận hoàn thành',
        description: 'Công nhận tình nguyện viên hoàn thành và xuất chứng nhận.',
        icon: 'award',
        tint: 'bg-amber-50 text-amber-600 group-hover:bg-amber-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'HYBRID'],
    },
    {
        path: 'finance',
        label: 'Tài chính',
        description: 'Theo dõi tổng quỹ quyên góp và trạng thái giải ngân.',
        icon: 'wallet',
        tint: 'bg-sky-50 text-sky-600 group-hover:bg-sky-600 group-hover:text-white',
        modes: ['DONATION_ONLY', 'HYBRID'],
    },
    {
        path: 'reports',
        label: 'Báo cáo chiến dịch',
        description: 'Xuất báo cáo tổng kết PDF và bảng dữ liệu Excel.',
        icon: 'file',
        tint: 'bg-violet-50 text-violet-600 group-hover:bg-violet-600 group-hover:text-white',
        modes: ['VOLUNTEER_ONLY', 'DONATION_ONLY', 'HYBRID'],
    },
];

export function CampaignNavigation({ id, mode }: { id: string; mode?: ContributionMode }) {
    useLanguage();
    const items = mode
        ? allItems.filter((item) => !item.modes || item.modes.includes(mode))
        : allItems;

    return (
        <nav
            aria-label={tr('Quản lý chiến dịch')}
            className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
        >
            {renderText(
                items.map((item) => (
                    <NavLink
                        key={item.path}
                        to={'/manage/campaigns/' + id + '/' + item.path}
                        className={({ isActive }) =>
                            `group flex h-full flex-col rounded-2xl border bg-surface p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md ${
                                isActive ? 'border-primary ring-2 ring-primary/15' : 'border-border'
                            }`
                        }
                    >
                        <div className="mb-3 flex items-center justify-between">
                            <span
                                className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-200 ${item.tint}`}
                            >
                                <Icon name={item.icon} size={18} />
                            </span>
                            <Icon
                                name="arrow"
                                size={15}
                                className="text-text-secondary transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-primary"
                            />
                        </div>
                        <span className="text-sm font-bold text-text-primary transition-colors group-hover:text-primary">
                            {renderText(tr(item.label))}
                        </span>
                        <span className="mt-1 text-xs leading-relaxed text-text-secondary">
                            {renderText(tr(item.description))}
                        </span>
                    </NavLink>
                )),
            )}
        </nav>
    );
}
