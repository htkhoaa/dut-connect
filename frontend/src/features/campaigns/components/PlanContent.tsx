import { useLanguage, tr, renderText, locale } from '../../../shared/lib/i18n';
import type { Content } from '../types';
import { modes, organizers, vnd, dateTime } from '../presentation';
import { catalogLabel } from '../../../shared/lib/catalogLabels';
import { Icon } from '../../../shared/components/Icon';
import { displayName } from '../../../shared/lib/demoPresentation';

export function PlanContent({
    content: c,
    organizerName,
    categoryName,
}: {
    content: Content;
    organizerName: string;
    categoryName: string;
}) {
    useLanguage();
    return (
        <div className="space-y-6 break-words">
            {/* Key Facts Overview */}
            <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-muted/60 p-4">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="building" size={17} />
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-medium text-text-secondary">
                            {tr('Đơn vị tổ chức')}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-text-primary">
                            {renderText(displayName(organizerName))}
                        </p>
                        <p className="mt-1 text-xs text-text-secondary">
                            {renderText(organizers[c.organizerType])} ·{' '}
                            {renderText(catalogLabel(categoryName))}
                        </p>
                    </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-border bg-surface-muted/60 p-4">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                        <Icon name="calendar" size={17} />
                    </span>
                    <div className="min-w-0">
                        <p className="text-xs font-medium text-text-secondary">
                            {tr('Thời gian diễn ra')}
                        </p>
                        <p className="mt-0.5 text-sm font-bold text-text-primary tabular-nums">
                            {renderText(
                                new Date(c.startDate + 'T00:00:00').toLocaleDateString(locale()),
                            )}{' '}
                            –{' '}
                            {renderText(
                                new Date(c.endDate + 'T00:00:00').toLocaleDateString(locale()),
                            )}
                        </p>
                        <p className="mt-1 text-xs font-medium text-primary">
                            {renderText(modes[c.contributionMode])}
                        </p>
                    </div>
                </div>
            </div>

            {/* Highlighted Summary Callout */}
            {c.summary && (
                <div className="rounded-2xl border-l-4 border-primary bg-primary-light/45 px-5 py-4">
                    <p className="text-[0.95rem] font-semibold leading-relaxed text-text-primary">
                        {renderText(c.summary)}
                    </p>
                </div>
            )}

            {/* Main Story / Description */}
            {c.description && (
                <div className="space-y-2.5">
                    <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-text-secondary">
                        <Icon name="file" size={15} className="text-primary" />
                        <span>{tr('Mô tả')}</span>
                    </h3>
                    <div className="whitespace-pre-wrap text-[0.95rem] leading-7 text-text-primary/90">
                        {renderText(c.description)}
                    </div>
                </div>
            )}

            {/* Expected Impact Highlight */}
            {renderText(
                c.expectedImpact && (
                    <div className="rounded-2xl border border-success-border bg-success-light/60 p-5">
                        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-success">
                            <Icon name="award" size={17} />
                            <span>{tr('Giá trị hướng đến')}</span>
                        </h3>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-text-primary">
                            {renderText(c.expectedImpact)}
                        </p>
                    </div>
                ),
            )}

            {/* Volunteer Plan */}
            {renderText(
                c.contributionMode !== 'DONATION_ONLY' && (
                    <div className="space-y-4 border-t border-border pt-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="flex items-center gap-2 text-base font-bold text-text-primary">
                                <Icon name="users" size={18} className="text-primary" />
                                <span>{tr('Kế hoạch tình nguyện')}</span>
                            </h3>
                            {c.applicationDeadline && (
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-3 py-1 text-xs font-medium text-text-secondary tabular-nums">
                                    <Icon name="clock" size={13} className="text-primary" />
                                    <span>
                                        {tr('Hạn đăng ký: ')}{' '}
                                        <strong className="text-text-primary">
                                            {renderText(dateTime(c.applicationDeadline))}
                                        </strong>
                                    </span>
                                </span>
                            )}
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                            {renderText(
                                [
                                    [tr('Tổng vị trí'), c.targetVolunteerCount],
                                    [tr('Kỹ thuật'), c.targetTechnicalCount],
                                    ['Hậu cần', c.targetLogisticsCount],
                                ].map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="rounded-2xl border border-primary-muted/60 bg-primary-light/50 p-4 text-center"
                                    >
                                        <p className="text-2xl font-extrabold text-primary tabular-nums">
                                            {renderText(value ?? '—')}
                                        </p>
                                        <p className="mt-1 text-xs font-medium text-text-secondary">
                                            {renderText(label)}
                                        </p>
                                    </div>
                                )),
                            )}
                        </div>
                        {renderText(
                            c.volunteerRequirements && (
                                <div className="rounded-2xl border border-border bg-surface-muted/50 p-4">
                                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-text-secondary">
                                        {renderText(c.volunteerRequirements)}
                                    </p>
                                </div>
                            ),
                        )}
                    </div>
                ),
            )}

            {/* Fundraising Plan */}
            {renderText(
                c.contributionMode !== 'VOLUNTEER_ONLY' && (
                    <div className="space-y-3 border-t border-border pt-6">
                        <h3 className="flex items-center gap-2 text-base font-bold text-text-primary">
                            <Icon name="wallet" size={18} className="text-primary" />
                            <span>{tr('Kế hoạch gây quỹ')}</span>
                        </h3>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="rounded-2xl border border-primary-muted/60 bg-primary-light/40 p-4">
                                <p className="text-xs font-medium text-text-secondary">
                                    {tr('Mục tiêu:')}
                                </p>
                                <p className="mt-1 text-xl font-extrabold text-primary tabular-nums">
                                    {renderText(vnd(c.fundraisingGoal))}
                                </p>
                            </div>
                            <div className="rounded-2xl border border-border bg-surface-muted/60 p-4">
                                <p className="text-xs font-medium text-text-secondary">
                                    {tr('Hạn gây quỹ:')}
                                </p>
                                <p className="mt-1 text-sm font-bold text-text-primary tabular-nums">
                                    {renderText(dateTime(c.fundraisingDeadline))}
                                </p>
                            </div>
                        </div>
                    </div>
                ),
            )}
        </div>
    );
}
