import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage, tr, renderText, type Language } from '../../shared/lib/i18n';
import { useAuth } from '../auth/store';
import { useLogout, useLogoutAll } from '../auth/hooks';
import { UserAvatar } from '../profile/avatar';
import { PageHeader } from '../../shared/components/PageHeader';
import { Icon } from '../../shared/components/Icon';
import { Button } from '../../shared/components/Button';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { errorMessage } from '../../shared/api/errors';
import { useUserPreferences } from './preferences';

const SUPPORT_EMAIL =
    (import.meta.env.VITE_SUPPORT_EMAIL as string | undefined)?.trim() || 'dutconnect@dut.udn.vn';

function SettingToggle({
    id,
    label,
    description,
    checked,
    onChange,
}: {
    id: string;
    label: string;
    description: string;
    checked: boolean;
    onChange: (next: boolean) => void;
}) {
    return (
        <div className="flex items-start justify-between gap-4 py-4 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1">
                <label
                    htmlFor={id}
                    className="block cursor-pointer text-sm font-semibold text-text-primary"
                >
                    {label}
                </label>
                <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{description}</p>
            </div>
            <button
                id={id}
                type="button"
                role="switch"
                aria-checked={checked}
                onClick={() => onChange(!checked)}
                className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 ${
                    checked ? 'bg-primary' : 'bg-slate-300'
                }`}
            >
                <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
                        checked ? 'translate-x-5' : 'translate-x-0'
                    }`}
                />
            </button>
        </div>
    );
}

const LANGUAGES: readonly { value: Language; title: string; subtitle: string }[] = [
    { value: 'vi', title: 'Tiếng Việt', subtitle: 'Vietnamese (Mặc định)' },
    { value: 'en', title: 'English', subtitle: 'English (International)' },
];

export function SettingsPage() {
    const { language, setLanguage } = useLanguage();
    const user = useAuth((s) => s.user);
    const logout = useLogout();
    const logoutAll = useLogoutAll();
    const {
        realtimePopups,
        reducedMotion,
        defaultAnonymousDonation,
        setRealtimePopups,
        setReducedMotion,
        setDefaultAnonymousDonation,
    } = useUserPreferences();
    const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
    const [copiedEmail, setCopiedEmail] = useState(false);

    const isAdmin = user?.role === 'ADMIN';
    const sessionError = logout.isError
        ? logout.error
        : logoutAll.isError
          ? logoutAll.error
          : null;

    const copySupportEmail = () => {
        void navigator.clipboard.writeText(SUPPORT_EMAIL);
        setCopiedEmail(true);
        setTimeout(() => setCopiedEmail(false), 2000);
    };

    return (
        <div className="mx-auto max-w-3xl space-y-6">
            <PageHeader
                eyebrow={tr('TÀI KHOẢN & TÙY CHỌN')}
                title={tr('Cài đặt')}
                description={tr('Quản lý ngôn ngữ, quyền riêng tư, thông báo và phiên đăng nhập.')}
                actions={
                    <Link to="/me" className="ui-button ui-button-secondary">
                        {tr('← Không gian của tôi')}
                    </Link>
                }
            />

            {/* 1. Account & Profile Overview */}
            {user && (
                <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                        <div className="flex min-w-0 items-center gap-4">
                            <UserAvatar className="h-14 w-14 text-lg ring-2 ring-primary/15" />
                            <div className="min-w-0">
                                <h2 className="truncate text-base font-bold text-text-primary">
                                    {renderText(user.fullName)}
                                </h2>
                                <p className="truncate text-sm text-text-secondary">
                                    {renderText(user.email)}
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    <span className="inline-flex items-center rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-primary">
                                        {isAdmin
                                            ? tr('Quản trị viên hệ thống')
                                            : renderText(user.studentId)}
                                    </span>
                                    {!isAdmin && (
                                        <span className="text-xs text-text-secondary">
                                            {tr('Tài khoản sinh viên DUT')}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>
                        <Link to="/me/profile" className="ui-button ui-button-secondary text-sm">
                            <Icon name="users" size={16} />
                            <span>{tr('Chỉnh sửa hồ sơ')}</span>
                        </Link>
                    </div>
                </section>
            )}

            {/* 2. Language & Experience */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-6">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="globe" size={18} />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Ngôn ngữ hiển thị')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {tr('Thay đổi ngôn ngữ giao diện trên toàn bộ hệ thống.')}
                        </p>
                    </div>
                </div>

                <div
                    role="radiogroup"
                    aria-label={tr('Ngôn ngữ hiển thị')}
                    className="grid gap-3 sm:grid-cols-2"
                >
                    {LANGUAGES.map((item) => {
                        const selected = language === item.value;
                        return (
                            <button
                                key={item.value}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                lang={item.value}
                                onClick={() => setLanguage(item.value)}
                                className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-all ${
                                    selected
                                        ? 'border-primary bg-primary-light/60 text-primary ring-2 ring-primary/15'
                                        : 'border-border bg-surface text-text-primary hover:border-primary/40 hover:bg-surface-muted/50'
                                }`}
                            >
                                <div>
                                    <p className="text-sm font-bold">{item.title}</p>
                                    <p className="text-xs text-text-secondary">{item.subtitle}</p>
                                </div>
                                <span
                                    className={`inline-flex h-5 w-5 items-center justify-center rounded-full border ${
                                        selected
                                            ? 'border-primary bg-primary text-white'
                                            : 'border-border bg-surface'
                                    }`}
                                >
                                    {selected && <Icon name="check" size={12} />}
                                </span>
                            </button>
                        );
                    })}
                </div>

                <div className="border-t border-border pt-5">
                    <div className="mb-4 flex items-center gap-2.5">
                        <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary">
                            <Icon name="sliders" size={18} />
                        </span>
                        <div>
                            <h2 className="text-base font-bold text-text-primary">
                                {tr('Trải nghiệm & Thông báo')}
                            </h2>
                            <p className="text-xs text-text-secondary">
                                {tr('Tùy chỉnh hiển thị trên trình duyệt này.')}
                            </p>
                        </div>
                    </div>

                    <div className="divide-y divide-border">
                        <SettingToggle
                            id="setting-realtime-popups"
                            label={tr('Thông báo nổi trực tiếp')}
                            description={tr(
                                'Hiển thị hộp thông báo ở góc màn hình khi có cập nhật mới. Tắt tùy chọn này vẫn giữ đầy đủ thông báo ở biểu tượng chuông.',
                            )}
                            checked={realtimePopups}
                            onChange={setRealtimePopups}
                        />
                        <SettingToggle
                            id="setting-reduced-motion"
                            label={tr('Giảm hiệu ứng chuyển động')}
                            description={tr(
                                'Hạn chế các hiệu ứng chuyển cảnh trên giao diện để đọc tập trung hơn và tiết kiệm pin.',
                            )}
                            checked={reducedMotion}
                            onChange={setReducedMotion}
                        />
                    </div>
                </div>
            </section>

            {/* 3. Default Privacy */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="eyeOff" size={18} />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Quyền riêng tư mặc định')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {tr('Thiết lập mức độ hiển thị danh tính của bạn khi tham gia ủng hộ.')}
                        </p>
                    </div>
                </div>

                <SettingToggle
                    id="setting-default-anonymous-donation"
                    label={tr('Mặc định ủng hộ ẩn danh')}
                    description={tr(
                        'Tự động đánh dấu ẩn danh khi bạn quyên góp cho chiến dịch để không phải chọn lại mỗi lần. Tên của bạn sẽ hiển thị là "Nhà hảo tâm ẩn danh" trong hoạt động công khai (vẫn có thể thay đổi trực tiếp khi quyên góp).',
                    )}
                    checked={defaultAnonymousDonation}
                    onChange={setDefaultAnonymousDonation}
                />
            </section>

            {/* 4. Session & Security */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-danger-light text-danger">
                        <Icon name="lock" size={18} />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Phiên đăng nhập & Bảo mật')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {tr(
                                'Quản lý phiên đăng nhập trên thiết bị hiện tại và các thiết bị khác.',
                            )}
                        </p>
                    </div>
                </div>

                {sessionError && (
                    <p
                        role="alert"
                        className="rounded-xl border border-danger/25 bg-danger-light px-3.5 py-2.5 text-xs font-semibold text-danger"
                    >
                        {renderText(errorMessage(sessionError))}
                    </p>
                )}

                <div className="divide-y divide-border">
                    <div className="flex flex-wrap items-center justify-between gap-4 pb-4">
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-text-primary">
                                {tr('Đăng xuất khỏi thiết bị này')}
                            </p>
                            <p className="mt-0.5 text-xs text-text-secondary">
                                {tr('Kết thúc phiên đăng nhập hiện tại trên trình duyệt này.')}
                            </p>
                        </div>
                        <Button
                            variant="secondary"
                            disabled={logout.isPending || logoutAll.isPending}
                            onClick={() => logout.mutate()}
                            className="border-danger/30 text-danger hover:bg-danger-light hover:border-danger/50"
                        >
                            <Icon name="logout" size={16} />
                            <span>
                                {renderText(logout.isPending ? tr('Đang thoát…') : tr('Đăng xuất'))}
                            </span>
                        </Button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                        <div className="min-w-0 flex-1">
                            <p className="text-sm font-semibold text-text-primary">
                                {tr('Đăng xuất khỏi tất cả thiết bị')}
                            </p>
                            <p className="mt-0.5 text-xs text-text-secondary">
                                {tr(
                                    'Thu hồi toàn bộ phiên đăng nhập đang hoạt động trên điện thoại, máy tính và các trình duyệt khác.',
                                )}
                            </p>
                        </div>
                        <Button
                            variant="danger"
                            disabled={logout.isPending || logoutAll.isPending}
                            onClick={() => setConfirmLogoutAll(true)}
                        >
                            <Icon name="smartphone" size={16} />
                            <span>{tr('Đăng xuất tất cả')}</span>
                        </Button>
                    </div>
                </div>
            </section>

            {/* 5. Help & System Information */}
            <section className="rounded-2xl border border-border bg-surface p-6 shadow-xs space-y-4">
                <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-surface-muted text-text-secondary">
                        <Icon name="helpCircle" size={18} />
                    </span>
                    <div>
                        <h2 className="text-base font-bold text-text-primary">
                            {tr('Trợ giúp & Thông tin hệ thống')}
                        </h2>
                        <p className="text-xs text-text-secondary">
                            {tr('Tìm hiểu cách sử dụng hoặc liên hệ đội ngũ hỗ trợ DUT Connect.')}
                        </p>
                    </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                    <Link
                        to="/guide"
                        className="group flex items-center justify-between rounded-xl border border-border px-4 py-3.5 transition-colors hover:border-primary/40 hover:bg-primary-light/40"
                    >
                        <div className="flex min-w-0 items-center gap-3">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                                <Icon name="book" size={17} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-text-primary group-hover:text-primary">
                                    {tr('Hướng dẫn tham gia')}
                                </p>
                                <p className="truncate text-xs text-text-secondary">
                                    {tr('Tình nguyện, quyên góp & tạo đề xuất')}
                                </p>
                            </div>
                        </div>
                        <Icon
                            name="arrow"
                            size={15}
                            className="shrink-0 text-text-secondary transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                        />
                    </Link>

                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border px-4 py-3.5">
                        <a
                            href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('[DUT Connect] Hỗ trợ người dùng')}`}
                            className="group flex min-w-0 flex-1 items-center gap-3"
                        >
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-light text-primary">
                                <Icon name="mail" size={17} />
                            </span>
                            <div className="min-w-0">
                                <p className="text-sm font-semibold text-text-primary group-hover:text-primary">
                                    {tr('Email hỗ trợ')}
                                </p>
                                <p className="truncate text-xs text-text-secondary">
                                    {SUPPORT_EMAIL}
                                </p>
                            </div>
                        </a>
                        <button
                            type="button"
                            onClick={copySupportEmail}
                            title={tr('Sao chép email hỗ trợ')}
                            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-text-secondary transition-colors hover:border-primary/40 hover:bg-surface-muted hover:text-text-primary"
                        >
                            <Icon name={copiedEmail ? 'check' : 'copy'} size={13} />
                            <span>{copiedEmail ? tr('Đã chép') : tr('Chép')}</span>
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-text-secondary">
                    <div className="flex items-center gap-2">
                        <span className="font-semibold text-text-primary">DUT Connect</span>
                        <span className="rounded-md bg-surface-muted px-2 py-0.5 font-mono text-[11px] font-semibold text-text-secondary">
                            v1.0
                        </span>
                    </div>
                    <span>{tr('Trường Đại học Bách khoa – Đại học Đà Nẵng')}</span>
                </div>
            </section>

            <ConfirmDialog
                open={confirmLogoutAll}
                title={tr('Đăng xuất khỏi tất cả thiết bị?')}
                message={tr(
                    'Toàn bộ phiên đăng nhập trên mọi thiết bị sẽ bị thu hồi và bạn cần đăng nhập lại.',
                )}
                confirmLabel={tr('Đăng xuất tất cả')}
                busy={logoutAll.isPending}
                onClose={() => setConfirmLogoutAll(false)}
                onConfirm={() => {
                    logoutAll.mutate(undefined, {
                        onSettled: () => setConfirmLogoutAll(false),
                    });
                }}
            />
        </div>
    );
}
