import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage, tr, renderText } from '../lib/i18n';
import { Icon, type IconName } from './Icon';
import { useUserPreferences } from '../../features/settings/preferences';
import { notificationIcon, notificationPath } from '../../features/notifications/NotificationBell';

export interface BannerItem {
    id: string;
    type: 'donation' | 'notification' | 'info';
    icon?: IconName;
    title: string;
    message: string;
    actionUrl?: string;
}

export function FloatingNotificationContainer() {
    useLanguage();
    const navigate = useNavigate();
    const [banners, setBanners] = useState<BannerItem[]>([]);

    const remove = (id: string) => {
        setBanners((prev) => prev.filter((b) => b.id !== id));
    };

    useEffect(() => {
        // 1. Listen for user-specific notification WebSocket events
        // - Donor gets: "Ủng hộ thành công!" (DONATION_SUCCESS)
        // - Campaign Admin gets: "Ủng hộ mới: <amount>" (DONATION_RECEIVED)
        // - Other system notifications (Proposal approved/rejected, etc.)
        const handleNotification = (e: Event) => {
            if (!useUserPreferences.getState().realtimePopups) return;
            const event = e as CustomEvent;
            const data = event.detail;
            if (!data) return;

            const notif = data.notification || data;
            const notifType = notif.type || '';
            const isDonationRelated =
                notifType === 'DONATION_RECEIVED' || notifType === 'DONATION_SUCCESS';
            const id = notif.id
                ? `notif-${notif.id}`
                : `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

            const newBanner: BannerItem = {
                id,
                type: isDonationRelated ? 'donation' : 'notification',
                icon: notificationIcon(notifType),
                title: notif.title || tr('Thông báo mới'),
                message: notif.body || notif.content || notif.message || '',
                actionUrl:
                    notificationPath(notif.entityType, notif.entityId, notifType) || undefined,
            };

            setBanners((prev) => {
                if (prev.some((b) => b.id === id)) return prev;
                return [newBanner, ...prev.slice(0, 3)];
            });

            setTimeout(() => {
                setBanners((prev) => prev.filter((b) => b.id !== id));
            }, 8000);
        };

        // 2. Custom trigger for any UI component
        const handleCustom = (e: Event) => {
            const event = e as CustomEvent<BannerItem>;
            if (!event.detail) return;
            const id = event.detail.id || 'custom-' + Date.now();
            setBanners((prev) => [{ ...event.detail, id }, ...prev.slice(0, 3)]);
            setTimeout(() => {
                setBanners((prev) => prev.filter((b) => b.id !== id));
            }, 8000);
        };

        window.addEventListener('app:new_notification', handleNotification);
        window.addEventListener('app:show_banner', handleCustom);

        return () => {
            window.removeEventListener('app:new_notification', handleNotification);
            window.removeEventListener('app:show_banner', handleCustom);
        };
    }, []);

    if (banners.length === 0) return null;

    return (
        <aside
            aria-label={tr('Thông báo hệ thống')}
            aria-live="polite"
            className="pointer-events-none fixed right-5 top-5 z-50 flex w-full max-w-sm flex-col gap-3 px-4 sm:px-0"
        >
            {banners.map((item) => (
                <div
                    key={item.id}
                    role="status"
                    className="ui-banner-enter pointer-events-auto relative overflow-hidden rounded-2xl border border-primary-muted bg-surface/95 p-4 shadow-xl backdrop-blur-md transition-shadow duration-200 hover:shadow-2xl"
                >
                    <div
                        className={`absolute inset-x-0 top-0 h-1 ${
                            item.type === 'donation' ? 'bg-success' : 'bg-primary'
                        }`}
                    />

                    <div className="flex items-start gap-3">
                        <div
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                                item.type === 'donation'
                                    ? 'bg-success-light text-success'
                                    : 'bg-primary-light text-primary'
                            }`}
                        >
                            <Icon
                                name={item.icon ?? (item.type === 'donation' ? 'wallet' : 'bell')}
                                size={18}
                            />
                        </div>

                        <div className="min-w-0 flex-1 pr-6">
                            <h4 className="text-xs font-bold tracking-tight text-text-primary">
                                {renderText(item.title)}
                            </h4>
                            <p className="mt-1 line-clamp-3 text-xs leading-relaxed text-text-secondary">
                                {renderText(item.message)}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between gap-2">
                                <span className="text-[11px] font-medium text-text-secondary">
                                    {tr('Vừa xong · Realtime')}
                                </span>
                                {item.actionUrl && (
                                    <button
                                        type="button"
                                        onClick={() => {
                                            remove(item.id);
                                            navigate(item.actionUrl!);
                                        }}
                                        className="text-[11px] font-semibold text-primary hover:underline"
                                    >
                                        {tr('Xem chi tiết')}
                                    </button>
                                )}
                            </div>
                        </div>

                        <button
                            type="button"
                            onClick={() => remove(item.id)}
                            aria-label={tr('Đóng thông báo')}
                            title={tr('Đóng thông báo')}
                            className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                        >
                            <Icon name="close" size={15} />
                        </button>
                    </div>
                </div>
            ))}
        </aside>
    );
}
