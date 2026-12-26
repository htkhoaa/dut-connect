import { useLanguage } from '../lib/i18n';
import type { ComponentProps } from 'react';
import { Icon } from './Icon';

export function Select({ className = '', children, ...props }: ComponentProps<'select'>) {
    useLanguage();
    return (
        <div className="relative w-full">
            <select
                className={`w-full appearance-none rounded-xl border border-border bg-surface px-3.5 py-2.5 pr-10 text-base sm:text-sm font-medium text-text-primary shadow-2xs transition-colors hover:border-primary-muted focus:border-primary focus:outline-none focus:ring-3 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer ${className}`.trim()}
                {...props}
            >
                {children}
            </select>
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-3 text-text-secondary"
            >
                <Icon name="chevronDown" size={16} />
            </div>
        </div>
    );
}
