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

function cleanOrgDescription(raw?: string | null): string {
    if (!raw) return '';
    let text = raw;
    if (isDemoName(text) && text.startsWith(tr('Dữ liệu minh họa'))) {
        text = text.split('\n\n').slice(1).join('\n\n');
    }
    return text
        .split('\n\n')
        .filter(
            (paragraph) =>
                !paragraph.includes('Nguồn hoạt động:') &&
                !paragraph.includes('Hồ sơ phục vụ') &&
                !paragraph.includes('https://dut.udn.vn'),
        )
        .join('\n\n');
}

export function OrganizationCard({ organization: o }: { organization: OrganizationSummary }) {
    useLanguage();
    const description = cleanOrgDescription(o.description);
    const photo = organizationPhoto(o.name, o.organizationTypeName);
    const logo = organizationLogo(o.name, o.organizationTypeName);

    return (
        <Card className="organization-card organization-photo-card flex h-full flex-col">
            <Link
                to={'/organizations/' + o.id}
                className="organization-cover"
                tabIndex={-1}
                aria-hidden="true"
            >
                <img src={photo.src} alt="" loading="lazy" />
                <span className="absolute right-3 top-3">
                    <Badge tone={organizationStatuses[o.status].tone}>
                        {renderText(organizationStatuses[o.status].label)}
                    </Badge>
                </span>
            </Link>

            <div className="organization-card-body flex flex-1 flex-col gap-2.5">
                <div className="flex items-end justify-between gap-3">
                    <span className="-mt-10 inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-surface bg-surface p-0.5 shadow-md">
                        <img
                            src={logo.src}
                            alt=""
                            className="h-full w-full rounded-lg object-cover"
                        />
                    </span>
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                        <p className="truncate text-xs font-semibold text-primary">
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

                <h2 className="line-clamp-2 min-h-[2.75rem] text-base font-bold leading-snug">
                    <Link
                        to={'/organizations/' + o.id}
                        className="transition-colors hover:text-primary"
                    >
                        {renderText(displayName(o.name))}
                    </Link>
                </h2>

                <p className="card-summary min-h-[2.5rem] text-xs text-text-secondary">
                    {renderText(
                        description ||
                            tr(
                                'Kết nối cùng tổ chức và khám phá các hoạt động đóng góp cho cộng đồng sinh viên DUT.',
                            ),
                    )}
                </p>

                <div className="mt-auto pt-2">
                    <Link to={'/organizations/' + o.id} className="card-link">
                        <span>{tr('Khám phá tổ chức')}</span>
                        <Icon name="arrow" size={16} />
                    </Link>
                </div>
            </div>
        </Card>
    );
}
