import { useLanguage, renderText } from '../../shared/lib/i18n';
import { Icon, type IconName } from '../../shared/components/Icon';

export type MetricItem = readonly [
    string,
    string | number,
    { icon?: IconName; highlight?: 'warning' | 'primary' | 'success' }?,
];

const fallbackIcons: IconName[] = [
    'heart',
    'check',
    'file',
    'building',
    'shield',
    'users',
    'clock',
    'wallet',
    'leaf',
    'file',
];

const tileStyles = {
    warning: 'border-warning-border bg-warning-light/40',
    primary: 'border-primary-muted bg-primary-light/40',
    success: 'border-success-border bg-success-light/40',
};

const iconStyles = {
    warning: 'bg-warning-light text-warning',
    primary: 'bg-primary-light text-primary',
    success: 'bg-success-light text-success',
};

export function MetricGrid({ items }: { items: readonly MetricItem[] }) {
    useLanguage();
    return (
        <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {renderText(
                items.map(([label, value, options], index) => {
                    const iconName = options?.icon ?? fallbackIcons[index % fallbackIcons.length];
                    const highlight = options?.highlight;
                    return (
                        <div
                            className={`metric-tile ${highlight ? tileStyles[highlight] : ''}`.trim()}
                            key={label}
                        >
                            <div className="mb-3 flex items-start justify-between gap-3">
                                <dt className="text-sm font-medium text-text-secondary">
                                    {renderText(label)}
                                </dt>
                                <span
                                    className={`metric-icon ${highlight ? iconStyles[highlight] : ''}`.trim()}
                                >
                                    <Icon name={iconName} size={18} />
                                </span>
                            </div>
                            <dd className="break-words text-3xl font-bold tracking-tight text-text-primary tabular-nums">
                                {renderText(value)}
                            </dd>
                        </div>
                    );
                }),
            )}
        </dl>
    );
}
