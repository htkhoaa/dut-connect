import { Link } from 'react-router-dom';
import { PageHeader } from '../../shared/components/PageHeader';
import { Icon, type IconName } from '../../shared/components/Icon';
import { tr, useLanguage } from '../../shared/lib/i18n';

const paths: {
    title: string;
    to: string;
    action: string;
    icon: IconName;
    steps: string[];
}[] = [
    {
        title: 'Tôi muốn tham gia tình nguyện',
        to: '/campaigns',
        action: 'Khám phá chiến dịch',
        icon: 'users',
        steps: [
            'Chọn chiến dịch đang mở tuyển và đọc yêu cầu.',
            'Đăng nhập, hoàn thiện hồ sơ rồi gửi đăng ký.',
            'Theo dõi xét duyệt trong Đăng ký của tôi.',
            'Khi được nhận, theo dõi nhiệm vụ và lịch họp cùng đội tình nguyện.',
        ],
    },
    {
        title: 'Tôi muốn quyên góp',
        to: '/campaigns',
        action: 'Chọn chiến dịch gây quỹ',
        icon: 'wallet',
        steps: [
            'Chọn chiến dịch đang nhận đóng góp và xem mục tiêu gây quỹ.',
            'Đăng nhập, nhập số tiền và thực hiện thanh toán.',
            'Chỉ khoản thanh toán thành công mới được tính vào tiến độ.',
            'Theo dõi kết quả trong Quyên góp của tôi và tiến độ gây quỹ trực tiếp.',
        ],
    },
    {
        title: 'Tôi muốn tổ chức chiến dịch',
        to: '/proposals/new',
        action: 'Tạo đề xuất',
        icon: 'flag',
        steps: [
            'Chọn cá nhân hoặc tổ chức đã xác minh mà bạn có quyền đại diện.',
            'Điền nội dung, thời gian, nguồn lực và hình ảnh.',
            'Kiểm tra kế hoạch rồi gửi xét duyệt; theo dõi trong Đề xuất của tôi.',
            'Khi được duyệt, mở Chiến dịch tôi quản lý để điều phối và báo cáo.',
        ],
    },
];

export function GuidePage() {
    useLanguage();
    return (
        <div className="mx-auto max-w-5xl space-y-7">
            <PageHeader
                eyebrow={tr('CỘNG ĐỒNG DUT')}
                title={tr('Hướng dẫn tham gia')}
                description={tr(
                    'Bắt đầu từ mục tiêu của bạn và theo dõi từng bước trên DUT Connect.',
                )}
            />
            {paths.map((path) => (
                <section
                    key={path.title}
                    className="rounded-2xl border border-border bg-surface p-6 shadow-xs sm:p-7"
                >
                    <div className="flex items-center gap-3">
                        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                            <Icon name={path.icon} size={19} />
                        </span>
                        <h2 className="text-xl font-bold text-text-primary">{tr(path.title)}</h2>
                    </div>
                    <ol className="my-5 space-y-3">
                        {path.steps.map((step, i) => (
                            <li key={step} className="flex items-start gap-3 text-sm">
                                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-light text-xs font-bold text-primary tabular-nums">
                                    {i + 1}
                                </span>
                                <span className="pt-1 leading-relaxed text-text-secondary">
                                    {tr(step)}
                                </span>
                            </li>
                        ))}
                    </ol>
                    <Link className="ui-button ui-button-primary" to={path.to}>
                        <span>{tr(path.action)}</span>
                        <Icon name="arrow" size={16} />
                    </Link>
                </section>
            ))}
        </div>
    );
}
