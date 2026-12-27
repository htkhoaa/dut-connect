import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import { Icon, type IconName } from '../../shared/components/Icon';
import { useNotifications } from './useNotifications';
import { NotificationModal } from './NotificationModal';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { errorMessage } from '../../shared/api/errors';

export function notificationIcon(type: string): IconName {
    if (type.includes('DONATION') || type.includes('EXPENSE') || type.includes('PAYOUT'))
        return 'wallet';
    if (type.includes('TASK')) return 'checkCircle';
    if (type.includes('MEETING')) return 'calendar';
    if (type.includes('ATTENDANCE')) return 'clock';
    if (type.includes('COMPLETION') || type.includes('THANK_YOU')) return 'award';
    if (type.includes('VOLUNTEER')) return 'users';
    if (type.includes('ORGANIZATION')) return 'building';
    if (type.includes('PROPOSAL')) return 'file';
    if (type.includes('CAMPAIGN')) return 'megaphone';
    return 'bell';
}

export function notificationPath(
    entityType?: string | null,
    entityId?: string | null,
    type?: string | null,
): string | null {
    if (!entityType || !entityId) return null;
    if (entityType === 'CAMPAIGN') {
        if (type === 'VOLUNTEER_APPLIED' || type === 'VOLUNTEER_CANCELLED') {
            return `/manage/campaigns/${entityId}/applications`;
        }
        if (
            type === 'MEETING_CREATED' ||
            type === 'MEETING_UPDATED' ||
            type === 'MEETING_CANCELLED' ||
            type === 'ATTENDANCE_SESSION_CREATED'
        ) {
            return `/me/campaigns/${entityId}/meetings`;
        }
        if (
            type === 'ATTENDANCE_RECORDED' ||
            type === 'COMPLETION_VERIFIED' ||
            type === 'COMPLETION_UPDATED'
        ) {
            return '/me/history';
        }
        if (
            type === 'EXPENSE_SUBMITTED' ||
            type === 'EXPENSE_APPROVED' ||
            type === 'EXPENSE_REJECTED' ||
            type === 'CAMPAIGN_PAYOUT_CONFIRMED'
        ) {
            return `/manage/campaigns/${entityId}/finance`;
        }
        return `/campaigns/${entityId}`;
    }
    if (entityType === 'PROPOSAL') return `/proposals/${entityId}`;
    if (entityType === 'ORGANIZATION') return `/organizations/${entityId}`;
    if (entityType === 'DONATION') return `/donations/${entityId}`;
    if (entityType === 'TASK') return `/tasks/${entityId}`;
    return null;
}

function timeAgo(dateStr: string) {
    const diff = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
    if (diff < 60) return tr('Vừa xong');
    if (diff < 3600) return `${Math.floor(diff / 60)} ${tr('phút trước')}`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} ${tr('giờ trước')}`;
    return new Date(dateStr).toLocaleDateString(locale());
}

export function NotificationBell() {
    useLanguage();
    const navigate = useNavigate();
    const {
        unreadCount,
        recentNotifications,
        markAsRead,
        markAllAsRead,
        isMarkingAll,
        isLoading,
        error,
        retry,
    } = useNotifications();
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [modalOpen, setModalOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) {
                setDropdownOpen(false);
            }
        }
        function handleKeyDown(e: KeyboardEvent) {
            if (e.key === 'Escape' && dropdownOpen) {
                setDropdownOpen(false);
                triggerRef.current?.focus();
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [dropdownOpen]);

    return (
        <div className="relative" ref={ref}>
            <button
                ref={triggerRef}
                type="button"
                onClick={() => setDropdownOpen((o) => !o)}
                aria-expanded={dropdownOpen}
                aria-haspopup="true"
                aria-label={
                    unreadCount > 0 ? `${tr('Thông báo')} (${unreadCount})` : tr('Thông báo')
                }
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface text-text-secondary shadow-2xs transition-colors duration-150 hover:border-primary-muted hover:bg-surface-muted/60 hover:text-text-primary"
            >
                <Icon name="bell" size={18} />
                {unreadCount > 0 && (
                    <span
                        aria-hidden="true"
                        className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white shadow-xs tabular-nums"
                    >
                        {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                )}
            </button>

            {dropdownOpen && (
                <div className="ui-popover-enter fixed inset-x-3 top-16 z-50 rounded-2xl border border-border bg-surface p-2 shadow-xl ring-1 ring-slate-900/5 sm:absolute sm:inset-x-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 sm:origin-top-right">
                    <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
                        <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-text-primary">
                                {tr('Thông báo')}
                            </span>
                            {unreadCount > 0 && (
                                <span className="rounded-full bg-danger-light px-2 py-0.5 text-[11px] font-semibold text-danger tabular-nums">
                                    {unreadCount} {tr('mới')}
                                </span>
                            )}
                        </div>
                        {unreadCount > 0 && (
                            <button
                                type="button"
                                disabled={isMarkingAll}
                                onClick={() => markAllAsRead()}
                                className="rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary-light disabled:opacity-50"
                            >
                                {tr('Đã đọc tất cả')}
                            </button>
                        )}
                    </div>

                    <div className="max-h-72 space-y-1 overflow-y-auto py-1.5">
                        {isLoading ? (
                            <LoadingState />
                        ) : error ? (
                            <ErrorState message={errorMessage(error)} onRetry={retry} />
                        ) : recentNotifications.length === 0 ? (
                            <div className="py-6 text-center text-xs text-text-secondary">
                                {tr('Bạn chưa có thông báo nào.')}
                            </div>
                        ) : (
                            recentNotifications.map((n) => (
                                <button
                                    key={n.id}
                                    type="button"
                                    onClick={() => {
                                        if (!n.isRead) markAsRead(n.id);
                                        const target = notificationPath(
                                            n.entityType,
                                            n.entityId,
                                            n.type,
                                        );
                                        if (target) {
                                            setDropdownOpen(false);
                                            navigate(target);
                                        }
                                    }}
                                    className={`flex w-full items-start gap-2.5 rounded-xl p-2.5 text-left transition-colors ${
                                        n.isRead
                                            ? 'bg-surface hover:bg-surface-muted'
                                            : 'bg-primary-light/60 hover:bg-primary-light'
                                    }`}
                                >
                                    <span
                                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                                            n.isRead
                                                ? 'bg-surface-muted text-text-secondary'
                                                : 'bg-primary text-white'
                                        }`}
                                    >
                                        <Icon name={notificationIcon(n.type)} size={15} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-center justify-between gap-2">
                                            <span
                                                className={`truncate text-xs text-text-primary ${n.isRead ? 'font-medium' : 'font-bold'}`}
                                            >
                                                {renderText(n.title)}
                                            </span>
                                            <span className="shrink-0 text-[11px] text-text-secondary">
                                                {timeAgo(n.createdAt)}
                                            </span>
                                        </span>
                                        <span className="mt-0.5 line-clamp-2 block text-xs leading-normal text-text-secondary">
                                            {renderText(n.body)}
                                        </span>
                                    </span>
                                    {!n.isRead && (
                                        <span
                                            aria-hidden="true"
                                            className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary"
                                        />
                                    )}
                                </button>
                            ))
                        )}
                    </div>

                    <div className="border-t border-border pt-1.5">
                        <button
                            type="button"
                            onClick={() => {
                                setDropdownOpen(false);
                                setModalOpen(true);
                            }}
                            className="flex w-full items-center justify-center rounded-xl py-2 text-xs font-semibold text-primary transition-colors hover:bg-primary-light"
                        >
                            {tr('Xem thêm tất cả')}
                        </button>
                    </div>
                </div>
            )}

            <NotificationModal open={modalOpen} onClose={() => setModalOpen(false)} />
        </div>
    );
}
