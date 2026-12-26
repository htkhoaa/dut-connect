import { useLanguage, renderText } from '../lib/i18n';
import type { ReactNode } from 'react';

export type BadgeTone = 'success' | 'danger' | 'warning' | 'info' | 'neutral';

const tones: Record<BadgeTone, string> = {
    success: 'bg-success-light text-success border-success-border',
    danger: 'bg-danger-light text-danger border-danger-border',
    warning: 'bg-warning-light text-warning border-warning-border',
    info: 'bg-info-light text-info border-info-border',
    neutral: 'bg-surface-muted text-text-secondary border-border',
};

export function Badge({
    children,
    tone = 'neutral',
    className = '',
}: {
    children: ReactNode;
    tone?: BadgeTone;
    className?: string;
}) {
    useLanguage();
    return (
        <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${tones[tone]} ${className}`.trim()}
        >
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
            {renderText(children)}
        </span>
    );
}
