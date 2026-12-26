import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';
import { useLanguage, tr } from '../lib/i18n';

type Toast = { id: number; message: string; tone: 'success' | 'error' | 'info' };
type ToastContextValue = { show: (message: string, tone?: Toast['tone']) => void };
const ToastContext = createContext<ToastContextValue | null>(null);

const toastMeta: Record<Toast['tone'], { icon: IconName; container: string; iconColor: string }> = {
    success: {
        icon: 'checkCircle',
        container: 'border-success-border bg-surface text-text-primary',
        iconColor: 'text-success',
    },
    error: {
        icon: 'alert',
        container: 'border-danger-border bg-surface text-text-primary',
        iconColor: 'text-danger',
    },
    info: {
        icon: 'info',
        container: 'border-info-border bg-surface text-text-primary',
        iconColor: 'text-primary',
    },
};

export function ToastProvider({ children }: { children: ReactNode }) {
    useLanguage();
    const [items, setItems] = useState<Toast[]>([]);
    const show = useCallback((message: string, tone: Toast['tone'] = 'info') => {
        const id = Date.now() + Math.random();
        setItems((current) => [...current, { id, message, tone }].slice(-4));
        window.setTimeout(
            () => setItems((current) => current.filter((item) => item.id !== id)),
            5000,
        );
    }, []);
    const value = useMemo(() => ({ show }), [show]);
    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                className="pointer-events-none fixed right-4 top-4 z-[100] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2.5"
                aria-live="polite"
            >
                {items.map((item) => {
                    const meta = toastMeta[item.tone];
                    return (
                        <div
                            key={item.id}
                            role={item.tone === 'error' ? 'alert' : 'status'}
                            className={`ui-banner-enter pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-sm shadow-lg ring-1 ring-slate-900/5 ${meta.container}`}
                        >
                            <Icon name={meta.icon} size={18} className={`mt-0.5 ${meta.iconColor}`} />
                            <span className="min-w-0 flex-1 font-medium leading-snug">
                                {tr(item.message)}
                            </span>
                            <button
                                type="button"
                                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
                                aria-label={tr('Đóng thông báo')}
                                onClick={() =>
                                    setItems((current) =>
                                        current.filter((entry) => entry.id !== item.id),
                                    )
                                }
                            >
                                <Icon name="close" size={15} />
                            </button>
                        </div>
                    );
                })}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) throw new Error('useToast must be used inside ToastProvider');
    return context;
}
