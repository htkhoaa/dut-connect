import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage, tr, renderText, locale } from '../../../shared/lib/i18n';
import type { CampaignDetail } from '../types';
import { vnd } from '../presentation';
import { campaignVisual } from '../visuals';
import { catalogLabel } from '../../../shared/lib/catalogLabels';
import { displayName } from '../../../shared/lib/demoPresentation';
import { fundraisingPercent, formatPercent } from '../../../shared/lib/fundraising';
import { ApiImage } from '../../../shared/components/ApiImage';
import { isVideoContentType } from '../../../shared/components/ApiVideo';
import { ImageViewer } from '../../../shared/components/ImageViewer';
import { Icon } from '../../../shared/components/Icon';
import { CampaignShare } from './CampaignShare';
import { CampaignGallery } from '../CampaignGallery';

export interface PublicCampaignResults {
    verifiedDonations: string;
    successfulDonationCount: number;
    fundraisingGoal: string | null;
    acceptedVolunteerCount: number;
    verifiedCompletionCount: number;
    completedTaskCount: number;
    viewerIsParticipant: boolean;
}

export function CompletedCampaignShowcase({
    campaign: c,
    results,
    gallery,
}: {
    campaign: CampaignDetail;
    results: PublicCampaignResults;
    gallery: Array<{ id: string; imageUrl: string; contentType?: string }>;
}) {
    useLanguage();
    const [coverIndex, setCoverIndex] = useState<number | null>(null);
    const mode = c.content.contributionMode;
    const hasDonation = mode !== 'VOLUNTEER_ONLY';
    const hasVolunteer = mode !== 'DONATION_ONLY';
    const pct = hasDonation
        ? fundraisingPercent(results.verifiedDonations, results.fundraisingGoal)
        : null;
    const pctClamped = pct === null ? 100 : Math.min(100, Math.max(0, Math.round(pct)));

    const coverImage = gallery.find((item) => !isVideoContentType(item.contentType));
    const viewerImages: Array<{ id: string; src: string; contentType?: string }> =
        gallery.length > 0
            ? gallery.map((img) => ({
                  id: img.id,
                  src: img.imageUrl,
                  contentType: img.contentType,
              }))
            : [{ id: 'cover', src: campaignVisual(c.categoryName, c.content.title).image }];

    return (
        <div className="mx-auto max-w-5xl space-y-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <Link className="ui-button ui-button-secondary" to="/campaigns">
                    <span aria-hidden="true">←</span>
                    <span>{tr('Khám phá chiến dịch')}</span>
                </Link>
                <CampaignShare title={displayName(c.content.title)} />
            </div>

            {/* Completed Campaign Hero Banner */}
            <section className="detail-hero">
                <ApiImage
                    src={
                        coverImage?.imageUrl ??
                        campaignVisual(c.categoryName, c.content.title).image
                    }
                    alt={campaignVisual(c.categoryName, c.content.title).alt}
                />
                <div className="detail-hero-shade" />
                <div className="detail-hero-copy">
                    <div className="mb-4 flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300/60 bg-emerald-500/90 px-3 py-1 text-xs font-bold text-white shadow-xs backdrop-blur-xs">
                            <Icon name="checkCircle" size={14} />
                            <span>{tr('Chiến dịch đã hoàn thành')}</span>
                        </span>
                        <span className="detail-tag">
                            {renderText(catalogLabel(c.categoryName))}
                        </span>
                    </div>
                    <h1>{renderText(displayName(c.content.title))}</h1>
                    <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/90">
                        {renderText(c.content.summary)}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-white/90">
                        <span className="inline-flex items-center gap-1.5">
                            <Icon name="building" size={15} />
                            <span>{renderText(displayName(c.organizerName))}</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 tabular-nums">
                            <Icon name="calendar" size={15} />
                            <span>
                                {new Date(c.content.startDate + 'T00:00:00').toLocaleDateString(
                                    locale(),
                                )}{' '}
                                –{' '}
                                {new Date(c.content.endDate + 'T00:00:00').toLocaleDateString(
                                    locale(),
                                )}
                            </span>
                        </span>
                    </div>
                </div>
                <button
                    type="button"
                    onClick={() => setCoverIndex(0)}
                    className="absolute bottom-4 right-4 z-10 inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-slate-900/60 px-3 py-2 text-xs font-semibold text-white backdrop-blur-md transition-colors hover:bg-slate-900/80"
                >
                    <Icon name="image" size={15} />
                    <span>{tr('Xem ảnh bìa')}</span>
                </button>
            </section>

            {/* Impact Results Spotlight */}
            <section className="rounded-3xl border border-primary/20 bg-surface/95 p-6 shadow-sm backdrop-blur-md sm:p-7 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <p className="eyebrow text-primary">{tr('TỔNG KẾT THÀNH QUẢ')}</p>
                        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-text-primary">
                            {tr('Kết quả nổi bật của chiến dịch')}
                        </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">
                        <Icon name="award" size={14} />
                        <span>{tr('Đã xác nhận trên DUT Connect')}</span>
                    </span>
                </div>

                <div
                    className={`grid gap-4 ${
                        mode === 'HYBRID'
                            ? 'sm:grid-cols-2 lg:grid-cols-4'
                            : mode === 'VOLUNTEER_ONLY'
                              ? 'sm:grid-cols-3'
                              : 'sm:grid-cols-2'
                    }`}
                >
                    {hasDonation && (
                        <>
                            <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 p-5">
                                <div className="flex items-center justify-between">
                                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                                        <Icon name="wallet" size={19} />
                                    </span>
                                    {pct !== null && (
                                        <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-emerald-700 shadow-2xs tabular-nums">
                                            {formatPercent(pct)}
                                        </span>
                                    )}
                                </div>
                                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-emerald-800/80">
                                    {tr('Tổng kinh phí đã gây quỹ')}
                                </p>
                                <p className="mt-1 text-2xl font-extrabold text-emerald-900 tabular-nums sm:text-3xl">
                                    {vnd(results.verifiedDonations)}
                                </p>
                                {results.fundraisingGoal && (
                                    <>
                                        <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-emerald-200/70">
                                            <div
                                                className="h-full rounded-full bg-emerald-600"
                                                style={{ width: `${pctClamped}%` }}
                                            />
                                        </div>
                                        <p className="mt-1.5 text-xs text-text-secondary tabular-nums">
                                            {tr('Mục tiêu:')} {vnd(results.fundraisingGoal)}
                                        </p>
                                    </>
                                )}
                            </div>

                            <div className="rounded-2xl border border-primary/20 bg-primary-light/50 p-5">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-white text-primary shadow-2xs">
                                    <Icon name="heart" size={19} />
                                </span>
                                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-primary/80">
                                    {tr('Lượt nhà hảo tâm ủng hộ')}
                                </p>
                                <p className="mt-1 text-2xl font-extrabold text-text-primary tabular-nums sm:text-3xl">
                                    {results.successfulDonationCount}
                                    <span className="ml-1.5 text-sm font-semibold text-text-secondary">
                                        {tr('lượt')}
                                    </span>
                                </p>
                                <p className="mt-2 text-xs text-text-secondary">
                                    {tr('Xác nhận minh bạch qua hệ thống DUT Connect')}
                                </p>
                            </div>
                        </>
                    )}

                    {hasVolunteer && (
                        <>
                            <div className="rounded-2xl border border-sky-200/80 bg-sky-50/50 p-5">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-700">
                                    <Icon name="users" size={19} />
                                </span>
                                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-sky-800/80">
                                    {tr('Tình nguyện viên tham gia')}
                                </p>
                                <p className="mt-1 text-2xl font-extrabold text-text-primary tabular-nums sm:text-3xl">
                                    {results.acceptedVolunteerCount}
                                    <span className="ml-1.5 text-sm font-semibold text-text-secondary">
                                        {tr('bạn')}
                                    </span>
                                </p>
                                <p className="mt-2 text-xs text-text-secondary">
                                    {tr('Thành viên chính thức đồng hành cùng chiến dịch')}
                                </p>
                            </div>

                            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-5">
                                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                                    <Icon name="award" size={19} />
                                </span>
                                <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-amber-800/80">
                                    {tr('Hoàn thành được công nhận')}
                                </p>
                                <p className="mt-1 text-2xl font-extrabold text-text-primary tabular-nums sm:text-3xl">
                                    {results.verifiedCompletionCount}
                                    <span className="ml-1.5 text-sm font-semibold text-text-secondary">
                                        {tr('sinh viên')}
                                    </span>
                                </p>
                                <p className="mt-2 text-xs text-text-secondary">
                                    {tr('Ghi nhận đóng góp tích cực cho cộng đồng')}
                                </p>
                            </div>

                            {mode === 'VOLUNTEER_ONLY' && (
                                <div className="rounded-2xl border border-violet-200/80 bg-violet-50/50 p-5">
                                    <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                                        <Icon name="checkCircle" size={19} />
                                    </span>
                                    <p className="mt-4 text-xs font-semibold uppercase tracking-wider text-violet-800/80">
                                        {tr('Nhiệm vụ đã hoàn tất')}
                                    </p>
                                    <p className="mt-1 text-2xl font-extrabold text-text-primary tabular-nums sm:text-3xl">
                                        {results.completedTaskCount}
                                    </p>
                                    <p className="mt-2 text-xs text-text-secondary">
                                        {tr('Đầu việc được triển khai và hoàn thành')}
                                    </p>
                                </div>
                            )}
                        </>
                    )}
                </div>

                {/* Expected Impact / Outcome Highlight */}
                {c.content.expectedImpact && (
                    <div className="rounded-2xl border border-success-border bg-success-light/55 p-5">
                        <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-success">
                            <Icon name="spark" size={16} />
                            <span>{tr('Giá trị cộng đồng đã tạo nên')}</span>
                        </h3>
                        <p className="whitespace-pre-wrap text-sm leading-7 text-text-primary">
                            {renderText(c.content.expectedImpact)}
                        </p>
                    </div>
                )}
            </section>

            {/* Campaign Moments Photo Gallery (only when photos exist) */}
            {gallery.length > 0 && <CampaignGallery campaignId={c.id} canManage={false} />}

            {/* Closing Appreciation & CTA */}
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-primary/25 bg-surface/90 p-6 shadow-xs backdrop-blur-md">
                <div className="min-w-0 flex-1 space-y-1">
                    <h3 className="text-base font-bold text-text-primary">
                        {tr('Cảm ơn sự đồng hành của cộng đồng Bách khoa')}
                    </h3>
                    <p className="text-xs leading-relaxed text-text-secondary">
                        {tr(
                            'Chiến dịch này đã khép lại thành công. Khám phá các hoạt động đang mở để tiếp tục lan tỏa giá trị tích cực.',
                        )}
                    </p>
                </div>
                <Link to="/campaigns" className="ui-button ui-button-primary">
                    <span>{tr('Xem chiến dịch đang mở')}</span>
                    <Icon name="arrow" size={16} />
                </Link>
            </section>

            {coverIndex !== null && (
                <ImageViewer
                    key={viewerImages[Math.min(coverIndex, viewerImages.length - 1)].id}
                    src={viewerImages[Math.min(coverIndex, viewerImages.length - 1)].src}
                    contentType={
                        viewerImages[Math.min(coverIndex, viewerImages.length - 1)].contentType
                    }
                    caption={displayName(c.content.title)}
                    onClose={() => setCoverIndex(null)}
                    onPrevious={
                        viewerImages.length > 1
                            ? () =>
                                  setCoverIndex(
                                      coverIndex <= 0 ? viewerImages.length - 1 : coverIndex - 1,
                                  )
                            : undefined
                    }
                    onNext={
                        viewerImages.length > 1
                            ? () =>
                                  setCoverIndex(
                                      coverIndex >= viewerImages.length - 1 ? 0 : coverIndex + 1,
                                  )
                            : undefined
                    }
                    position={
                        viewerImages.length > 1
                            ? `${Math.min(coverIndex, viewerImages.length - 1) + 1} / ${viewerImages.length}`
                            : undefined
                    }
                    thumbnails={viewerImages.length > 1 ? viewerImages : undefined}
                    activeIndex={Math.min(coverIndex, viewerImages.length - 1)}
                    onSelectIndex={setCoverIndex}
                />
            )}
        </div>
    );
}
