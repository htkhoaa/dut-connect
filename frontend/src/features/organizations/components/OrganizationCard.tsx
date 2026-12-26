import { useLanguage, tr, renderText } from '../../../shared/lib/i18n';
import { Link } from 'react-router-dom';
import type { OrganizationSummary } from '../types';
import { organizationStatuses } from '../presentation';
import { Card } from '../../../shared/components/Card';
import { Badge } from '../../../shared/components/Badge';
import { Icon } from '../../../shared/components/Icon';
import { catalogLabel } from '../../../shared/lib/catalogLabels';
import { displayName, isDemoName } from '../../../shared/lib/demoPresentation';
import { organizationPhoto, organizationLogo } from '../visuals';

export function OrganizationCard({ organization: o }: { organization: OrganizationSummary }) {
    useLanguage();
    const photo = organizationPhoto(o.name, o.organizationTypeName);
    const logo = organizationLogo(o.name, o.organizationTypeName);

    return (
        <Card className="organization-card organization-photo-card group flex h-full flex-col">
            <Link
                to={'/organizations/' + o.id}
                className="organization-cover"
                tabIndex={-1}
                aria-hidden="true"
            >
                <img src={photo.src} alt="" loading="lazy" />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-linear-to-t from-slate-950/60 via-slate-900/10 to-transparent"
                />
                <span className="absolute right-3 top-3">
                    <Badge tone={organizationStatuses[o.status].tone}>
                        {renderText(organizationStatuses[o.status].label)}
                    </Badge>
                </span>
            </Link>

            <div className="organization-card-body flex flex-1 flex-col gap-3">
                <div className="flex items-end justify-between gap-3">
                    <span className="-mt-11 relative z-10 inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-surface bg-surface p-0.5 shadow-md">
                        <img
                            src={logo.src}
                            alt=""
                            className="h-full w-full rounded-xl object-cover"
                        />
                    </span>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 pb-0.5">
                        <p className="truncate text-xs font-bold text-primary">
                            {renderText(catalogLabel(o.organizationTypeName))}
                        </p>
                        {renderText(
                            isDemoName(o.name) && (
                                <span className="shrink-0 rounded-md bg-surface-muted px-2 py-0.5 text-[10px] font-medium text-text-secondary">
                                    {tr('Dữ liệu mẫu')}
                                </span>
                            ),
                        )}
                    </div>
                </div>

                <h2 className="line-clamp-2 min-h-[2.85rem] text-[1.05rem] font-bold leading-snug tracking-tight text-text-primary">
                    <Link
                        to={'/organizations/' + o.id}
                        className="transition-colors hover:text-primary"
                    >
                        {renderText(displayName(o.name))}
                    </Link>
                </h2>

                <div className="mt-auto pt-1">
                    <Link to={'/organizations/' + o.id} className="card-link">
                        <span>{tr('Khám phá tổ chức')}</span>
                        <Icon
                            name="arrow"
                            size={16}
                            className="transition-transform duration-200 group-hover:translate-x-0.5"
                        />
                    </Link>
                </div>
            </div>
        </Card>
    );
}
