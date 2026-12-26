import { useLanguage } from '../lib/i18n';
import type { ComponentProps } from 'react';

export function Textarea({ className = '', ...props }: ComponentProps<'textarea'>) {
    useLanguage();
    return (
        <textarea
            className={`w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-base sm:text-sm text-text-primary transition-colors hover:border-primary-muted focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 ${className}`.trim()}
            {...props}
        />
    );
}
