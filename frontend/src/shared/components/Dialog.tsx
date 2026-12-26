import { useLanguage, renderText, tr } from '../lib/i18n';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Icon } from './Icon';

export function Dialog({
    open,
    title,
    children,
    onClose,
    busy = false,
    className,
}: {
    open: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
    busy?: boolean;
    className?: string;
}) {
    useLanguage();
    const ref = useRef<HTMLDialogElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;
        if (open && dialog && !dialog.open) {
            previousFocusRef.current =
                document.activeElement instanceof HTMLElement ? document.activeElement : null;
            dialog.showModal();
        }
        if (!open && dialog?.open) {
            dialog.close();
            previousFocusRef.current?.focus();
            previousFocusRef.current = null;
        }
    }, [open]);

    useEffect(() => {
        return () => {
            previousFocusRef.current?.focus();
        };
    }, []);

    return (
        <dialog
            ref={ref}
            aria-labelledby={titleId}
            aria-busy={busy}
            className={`fixed inset-0 m-auto w-[calc(100%-2rem)] rounded-2xl border border-border bg-surface p-6 sm:p-7 text-text-primary shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-xs ${
                className || 'max-w-md'
            }`}
            onCancel={(event) => {
                event.preventDefault();
                if (!busy) onClose();
            }}
            onClick={(event) => {
                if (event.target === event.currentTarget && !busy) {
                    const bounds = event.currentTarget.getBoundingClientRect();
                    if (
                        event.clientX < bounds.left ||
                        event.clientX > bounds.right ||
                        event.clientY < bounds.top ||
                        event.clientY > bounds.bottom
                    )
                        onClose();
                }
            }}
        >
            <div className="mb-5 flex items-start justify-between gap-4">
                <h2 id={titleId} className="text-xl font-bold leading-snug text-text-primary">
                    {renderText(title)}
                </h2>
                <button
                    type="button"
                    disabled={busy}
                    onClick={onClose}
                    aria-label={tr('Đóng hộp thoại')}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary disabled:opacity-50"
                >
                    <Icon name="close" size={18} />
                </button>
            </div>
            {renderText(children)}
        </dialog>
    );
}
