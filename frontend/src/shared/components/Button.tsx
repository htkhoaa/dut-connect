import { useLanguage } from '../lib/i18n';
import type { ButtonHTMLAttributes } from 'react';

export type ButtonVariant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

export function Button({
    className = '',
    type = 'button',
    variant = 'primary',
    ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: ButtonVariant;
}) {
    useLanguage();
    return (
        <button
            type={type}
            className={`ui-button ui-button-${variant} ${className}`.trim()}
            {...props}
        />
    );
}
