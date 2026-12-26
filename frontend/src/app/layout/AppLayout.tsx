import { AppFooter } from './AppFooter';
import { Brand } from './Brand';
import { adminItems } from './navigation';
import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../features/auth/store';
import { useInitializeAuth, useLogout } from '../../features/auth/hooks';
import { Icon } from '../../shared/components/Icon';
import { LoadingState } from '../../shared/components/LoadingState';
import { errorMessage } from '../../shared/api/errors';
import { UserAvatar } from '../../features/profile/avatar';
import { LanguageSwitch } from '../../shared/components/LanguageSwitch';
import { NotificationBell } from '../../features/notifications/NotificationBell';
import { useGlobalRealtime } from '../../shared/lib/useRealtimeWs';
import { FloatingNotificationContainer } from '../../shared/components/FloatingNotification';
import { Breadcrumbs } from '../../shared/components/Breadcrumbs';

export function AppLayout() {
    useLanguage();
    useInitializeAuth();
    useGlobalRealtime();
    const { user, initialized } = useAuth();
    const logout = useLogout();
    const { pathname } = useLocation();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [mobileNavOpen, setMobileNavOpen] = useState(false);
    const [headerScrolled, setHeaderScrolled] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);
    const dropdownTriggerRef = useRef<HTMLButtonElement>(null);
    const mobileTriggerRef = useRef<HTMLButtonElement>(null);
    const isAdmin = user?.role === 'ADMIN';
    const isAdminRoute = pathname.startsWith('/admin');
    const privatePage =
        !!user &&
        (/^\/(me|manage|admin|proposals|donations|payment|dev)(\/|$)/.test(pathname) ||
            pathname === '/organizations/new');

    useEffect(() => {
        setDropdownOpen(false);
        setMobileNavOpen(false);
    }, [pathname]);

    useEffect(() => {
        const update = () => setHeaderScrolled(window.scrollY > 16);
        update();
        window.addEventListener('scroll', update, { passive: true });
        return () => window.removeEventListener('scroll', update);
    }, []);

    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDropdownOpen(false);
            }
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            if (dropdownOpen) {
                setDropdownOpen(false);
                dropdownTriggerRef.current?.focus();
            } else if (mobileNavOpen) {
                setMobileNavOpen(false);
                mobileTriggerRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [dropdownOpen, mobileNavOpen]);

    const solidHeader = headerScrolled || mobileNavOpen || privatePage;

    const navLinkClass = ({ isActive }: { isActive: boolean }) =>
        `rounded-xl px-3 py-2 lg:px-3.5 whitespace-nowrap transition-colors duration-150 ${
            isActive
                ? 'bg-primary-light text-primary font-semibold'
                : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
        }`;

    return (
        <div
            className={`min-h-screen flex flex-col text-text-primary ${privatePage ? 'workspace-shell' : 'public-shell'}`}
        >
            <a className="skip-link" href="#main-content">
                {tr('Chuyển đến nội dung')}
            </a>

            {/* TOP HEADER */}
            <header
                className={`sticky top-0 z-40 transition-all duration-200 ${
                    solidHeader
                        ? 'border-b border-border bg-surface/95 backdrop-blur-md shadow-xs py-2'
                        : 'border-b border-border/50 bg-surface/75 backdrop-blur-md py-2.5'
                }`}
            >
                <div className="mx-auto grid max-w-7xl grid-cols-[auto_1fr] md:grid-cols-[1fr_auto_1fr] items-center gap-4 px-4 sm:px-6">
                    {/* Left: Brand */}
                    <div className="flex items-center justify-start min-w-0">
                        <Brand />
                    </div>

                    {/* Center: Nav links */}
                    <nav
                        className="hidden md:flex items-center justify-center gap-1 lg:gap-1.5 text-xs lg:text-sm font-medium"
                        aria-label={tr('Điều hướng chính')}
                    >
                        <NavLink to="/" end className={navLinkClass}>
                            {tr('Trang chủ')}
                        </NavLink>
                        <NavLink to="/campaigns" className={navLinkClass}>
                            {tr('Chiến dịch')}
                        </NavLink>
                        <NavLink to="/organizations" className={navLinkClass}>
                            {tr('Tổ chức')}
                        </NavLink>

                        {isAdmin ? (
                            <NavLink
                                to="/admin"
                                className={({ isActive }) =>
                                    `flex items-center gap-1.5 rounded-xl px-3 py-2 lg:px-3.5 whitespace-nowrap transition-colors duration-150 ${
                                        isActive || isAdminRoute
                                            ? 'bg-primary text-white font-semibold shadow-xs'
                                            : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                    }`
                                }
                            >
                                <Icon name="shield" size={15} />
                                <span>{tr('Quản trị hệ thống')}</span>
                            </NavLink>
                        ) : (
                            user && (
                                <NavLink to="/me" className={navLinkClass}>
                                    {tr('Không gian của tôi')}
                                </NavLink>
                            )
                        )}
                    </nav>

                    {/* Right: Actions */}
                    <div className="flex items-center justify-end gap-2.5 sm:gap-3 min-w-0">
                        <LanguageSwitch />
                        {user && <NotificationBell />}

                        {initialized &&
                            (user ? (
                                <div className="relative" ref={dropdownRef}>
                                    <button
                                        ref={dropdownTriggerRef}
                                        type="button"
                                        className="flex items-center gap-2.5 rounded-full border border-border bg-surface p-1 pr-3 text-left shadow-2xs transition-colors duration-150 hover:border-primary-muted hover:bg-surface-muted/50"
                                        onClick={() => setDropdownOpen((open) => !open)}
                                        aria-expanded={dropdownOpen}
                                        aria-haspopup="menu"
                                    >
                                        <UserAvatar className="h-8 w-8" />
                                        <div className="hidden sm:block max-w-40 truncate">
                                            <p className="truncate text-xs font-bold leading-tight text-text-primary">
                                                {renderText(user.fullName)}
                                            </p>
                                            <p className="truncate text-[11px] leading-tight text-text-secondary">
                                                {renderText(
                                                    isAdmin
                                                        ? tr('Quản trị viên')
                                                        : tr('Thành viên DUT'),
                                                )}
                                            </p>
                                        </div>
                                        <Icon
                                            name="chevronDown"
                                            size={15}
                                            className={`text-text-secondary transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
                                        />
                                    </button>

                                    {/* DROPDOWN MENU */}
                                    {dropdownOpen && (
                                        <div
                                            role="menu"
                                            className="ui-popover-enter absolute right-0 z-50 mt-2 w-64 origin-top-right rounded-2xl border border-border bg-surface p-2 shadow-xl ring-1 ring-slate-900/5"
                                        >
                                            <div className="border-b border-border px-3 py-2.5">
                                                <p className="truncate text-sm font-semibold text-text-primary">
                                                    {renderText(user.fullName)}
                                                </p>
                                                <p className="truncate text-xs text-text-secondary">
                                                    {renderText(user.email)}
                                                </p>
                                                <p className="mt-1.5 inline-block rounded-md bg-primary-light px-2 py-0.5 text-[11px] font-semibold text-primary">
                                                    {isAdmin
                                                        ? tr('Quản trị viên hệ thống')
                                                        : renderText(user.studentId)}
                                                </p>
                                            </div>

                                            <div className="space-y-0.5 py-1.5">
                                                <Link
                                                    to="/me"
                                                    role="menuitem"
                                                    className="flex items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-light"
                                                >
                                                    <span>{tr('Không gian của tôi')}</span>
                                                    <Icon name="arrow" size={14} />
                                                </Link>
                                                <Link
                                                    to="/guide"
                                                    role="menuitem"
                                                    className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                >
                                                    <Icon
                                                        name="book"
                                                        size={16}
                                                        className="text-text-secondary"
                                                    />
                                                    <span>{tr('Hướng dẫn tham gia')}</span>
                                                </Link>
                                                {isAdmin ? (
                                                    <>
                                                        <Link
                                                            to="/admin"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-light"
                                                        >
                                                            <Icon name="grid" size={16} />
                                                            <span>{tr('Tổng quan hệ thống')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/proposals"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="file"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Duyệt đề xuất')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/organizations"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="shield"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Xác minh tổ chức')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/expenses"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="file"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Duyệt chi phí')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/payouts"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="wallet"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Giải ngân quyên góp')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/users"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="users"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Quản lý người dùng')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/admin/categories"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="grid"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Danh mục')}</span>
                                                        </Link>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Link
                                                            to="/me/settings?tab=profile"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="users"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Hồ sơ & kỹ năng')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/tasks"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="check"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Nhiệm vụ của tôi')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/applications"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="heart"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Đăng ký tình nguyện')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/settings?tab=history"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="calendar"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Lịch sử đóng góp')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/settings?tab=donations"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="wallet"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Khoản ủng hộ')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/settings?tab=organizations"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="building"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Tổ chức của tôi')}</span>
                                                        </Link>
                                                        <Link
                                                            to="/me/settings?tab=proposals"
                                                            role="menuitem"
                                                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                                        >
                                                            <Icon
                                                                name="file"
                                                                size={16}
                                                                className="text-primary"
                                                            />
                                                            <span>{tr('Đề xuất chiến dịch')}</span>
                                                        </Link>
                                                    </>
                                                )}
                                            </div>

                                            <div className="border-t border-border pt-1.5">
                                                <button
                                                    type="button"
                                                    role="menuitem"
                                                    disabled={logout.isPending}
                                                    onClick={() => logout.mutate()}
                                                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger-light"
                                                >
                                                    <Icon name="logout" size={16} />
                                                    <span>
                                                        {renderText(
                                                            logout.isPending
                                                                ? tr('Đang thoát…')
                                                                : tr('Đăng xuất'),
                                                        )}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : (
                                <Link to="/login" className="ui-button ui-button-primary text-sm">
                                    {tr('Đăng nhập')}
                                </Link>
                            ))}

                        {/* Mobile hamburger button */}
                        <button
                            ref={mobileTriggerRef}
                            type="button"
                            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary md:hidden"
                            aria-label={tr('Menu')}
                            aria-expanded={mobileNavOpen}
                            onClick={() => setMobileNavOpen((open) => !open)}
                        >
                            <Icon name={mobileNavOpen ? 'close' : 'menu'} size={20} />
                        </button>
                    </div>
                </div>

                {/* MOBILE NAV ACCORDION */}
                {mobileNavOpen && (
                    <nav
                        aria-label={tr('Điều hướng di động')}
                        className="ui-popover-enter border-t border-border bg-surface px-4 py-3 md:hidden space-y-1"
                    >
                        <NavLink
                            to="/"
                            end
                            className={({ isActive }) =>
                                `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? 'bg-primary-light text-primary font-semibold'
                                        : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                }`
                            }
                            onClick={() => setMobileNavOpen(false)}
                        >
                            {tr('Trang chủ')}
                        </NavLink>
                        <NavLink
                            to="/campaigns"
                            className={({ isActive }) =>
                                `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? 'bg-primary-light text-primary font-semibold'
                                        : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                }`
                            }
                            onClick={() => setMobileNavOpen(false)}
                        >
                            {tr('Chiến dịch')}
                        </NavLink>
                        <NavLink
                            to="/organizations"
                            className={({ isActive }) =>
                                `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                    isActive
                                        ? 'bg-primary-light text-primary font-semibold'
                                        : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                }`
                            }
                            onClick={() => setMobileNavOpen(false)}
                        >
                            {tr('Tổ chức')}
                        </NavLink>
                        {isAdmin ? (
                            <div className="mt-2 border-t border-border pt-2 space-y-0.5">
                                <p className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-primary">
                                    {tr('Quản trị hệ thống')}
                                </p>
                                {adminItems.map((item) => (
                                    <NavLink
                                        key={item.to}
                                        to={item.to}
                                        end={item.to === '/admin'}
                                        className={({ isActive }) =>
                                            `flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                                isActive
                                                    ? 'bg-primary-light text-primary font-semibold'
                                                    : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                            }`
                                        }
                                        onClick={() => setMobileNavOpen(false)}
                                    >
                                        <Icon name={item.icon} size={16} className="text-primary" />
                                        <span>{renderText(tr(item.label))}</span>
                                    </NavLink>
                                ))}
                            </div>
                        ) : user ? (
                            <div className="mt-2 border-t border-border pt-2 space-y-0.5">
                                <NavLink
                                    to="/manage/campaigns"
                                    className={({ isActive }) =>
                                        `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                            isActive
                                                ? 'bg-primary-light text-primary font-semibold'
                                                : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                        }`
                                    }
                                    onClick={() => setMobileNavOpen(false)}
                                >
                                    {tr('Chiến dịch của tôi')}
                                </NavLink>
                                <NavLink
                                    to="/proposals"
                                    className={({ isActive }) =>
                                        `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                            isActive
                                                ? 'bg-primary-light text-primary font-semibold'
                                                : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                        }`
                                    }
                                    onClick={() => setMobileNavOpen(false)}
                                >
                                    {tr('Đề xuất')}
                                </NavLink>
                                <NavLink
                                    to="/me/settings"
                                    className={({ isActive }) =>
                                        `block rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                                            isActive
                                                ? 'bg-primary-light text-primary font-semibold'
                                                : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary'
                                        }`
                                    }
                                    onClick={() => setMobileNavOpen(false)}
                                >
                                    {tr('Cài đặt cá nhân')}
                                </NavLink>
                            </div>
                        ) : null}
                    </nav>
                )}

                {/* ADMIN HORIZONTAL SUB-NAVIGATION */}
                {isAdmin && isAdminRoute && (
                    <div className="border-t border-border bg-surface-muted/90 backdrop-blur-xs">
                        <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6">
                            {adminItems.map((item) => (
                                <NavLink
                                    key={item.to}
                                    to={item.to}
                                    end={item.to === '/admin'}
                                    className={({ isActive }) =>
                                        `flex items-center gap-2 whitespace-nowrap rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors duration-150 ${
                                            isActive
                                                ? 'bg-primary text-white shadow-xs'
                                                : 'text-text-secondary hover:bg-surface hover:text-text-primary'
                                        }`
                                    }
                                >
                                    <Icon name={item.icon} size={15} />
                                    {renderText(tr(item.label))}
                                </NavLink>
                            ))}
                        </div>
                    </div>
                )}
            </header>

            {/* MAIN CONTENT AREA */}
            <FloatingNotificationContainer />
            <main id="main-content" className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
                <Breadcrumbs />
                {renderText(
                    logout.isError && (
                        <p role="alert" className="mb-4 text-sm font-medium text-danger">
                            {renderText(errorMessage(logout.error))}
                        </p>
                    ),
                )}
                <Suspense fallback={<LoadingState message={tr('Đang tải trang…')} />}>
                    <Outlet />
                </Suspense>
            </main>

            <AppFooter hasUser={!!user} />
        </div>
    );
}
