import { useState } from 'react';
import { Dialog } from './Dialog';
import { ApiImage } from './ApiImage';
import { ApiVideo, isVideoContentType } from './ApiVideo';
import { Button } from './Button';
import { Icon } from './Icon';
import { tr, useLanguage } from '../lib/i18n';

export interface ImageViewerThumbnail {
    id: string;
    src: string;
    contentType?: string;
}

export function ImageViewer({
    src,
    contentType,
    caption,
    onClose,
    onPrevious,
    onNext,
    position,
    thumbnails,
    activeIndex,
    onSelectIndex,
}: {
    src: string;
    contentType?: string;
    caption: string;
    onClose: () => void;
    onPrevious?: () => void;
    onNext?: () => void;
    position?: string;
    thumbnails?: ImageViewerThumbnail[];
    activeIndex?: number;
    onSelectIndex?: (index: number) => void;
}) {
    useLanguage();
    const [zoom, setZoom] = useState(100);
    const hasNav = Boolean(onPrevious || onNext);
    const isVideo = isVideoContentType(contentType);

    return (
        <Dialog
            open
            title={caption}
            onClose={onClose}
            className="max-w-5xl max-h-[92vh] overflow-y-auto"
        >
            {(!isVideo || position) && (
                <div className="mb-3 flex flex-wrap items-center gap-2">
                    {!isVideo && (
                        <>
                            <Button
                                variant="secondary"
                                className="min-h-9 px-3 py-1 text-xs"
                                onClick={() => setZoom((v) => Math.max(100, v - 25))}
                                disabled={zoom === 100}
                                aria-label={tr('Thu nhỏ')}
                            >
                                −
                            </Button>
                            <output
                                aria-live="polite"
                                className="min-w-12 text-center text-xs font-semibold text-text-secondary tabular-nums"
                            >
                                {zoom}%
                            </output>
                            <Button
                                variant="secondary"
                                className="min-h-9 px-3 py-1 text-xs"
                                onClick={() => setZoom((v) => Math.min(300, v + 25))}
                                disabled={zoom === 300}
                                aria-label={tr('Phóng to')}
                            >
                                +
                            </Button>
                            <Button
                                variant="secondary"
                                className="min-h-9 px-3 py-1 text-xs"
                                onClick={() => setZoom(100)}
                            >
                                {tr('Vừa khung')}
                            </Button>
                        </>
                    )}
                    {isVideo && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-light px-3 py-1 text-xs font-semibold text-primary">
                            <Icon name="video" size={14} />
                            <span>{tr('Video chiến dịch')}</span>
                        </span>
                    )}
                    {position && (
                        <span className="ml-auto rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-text-primary tabular-nums">
                            {position}
                        </span>
                    )}
                </div>
            )}

            <div className="relative">
                <div
                    className="flex max-h-[62vh] min-h-[260px] items-center justify-center overflow-auto rounded-2xl border border-border bg-slate-950/95"
                    tabIndex={isVideo ? undefined : 0}
                    aria-label={
                        isVideo
                            ? tr('Trình phát video chiến dịch')
                            : tr('Vùng xem ảnh, cuộn để di chuyển khi phóng to')
                    }
                >
                    {isVideo ? (
                        <ApiVideo
                            key={src}
                            src={src}
                            controls
                            autoPlay
                            playsInline
                            className="block max-h-[62vh] w-full bg-black object-contain"
                        />
                    ) : (
                        <div
                            style={{ width: `${zoom}%` }}
                            className={zoom === 100 ? 'flex max-h-[62vh] justify-center' : ''}
                        >
                            <ApiImage
                                src={src}
                                alt={caption}
                                className={
                                    zoom === 100
                                        ? 'block max-h-[62vh] w-auto max-w-full object-contain'
                                        : 'block h-auto w-full'
                                }
                            />
                        </div>
                    )}
                </div>

                {hasNav && onPrevious && (
                    <button
                        type="button"
                        onClick={onPrevious}
                        aria-label={tr('Mục trước')}
                        title={tr('Mục trước')}
                        className="absolute left-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-900/75 text-white shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:bg-slate-900"
                    >
                        <Icon name="chevronLeft" size={22} />
                    </button>
                )}

                {hasNav && onNext && (
                    <button
                        type="button"
                        onClick={onNext}
                        aria-label={tr('Mục tiếp theo')}
                        title={tr('Mục tiếp theo')}
                        className="absolute right-3 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-slate-900/75 text-white shadow-lg backdrop-blur-sm transition-all hover:scale-105 hover:bg-slate-900"
                    >
                        <Icon name="chevronRight" size={22} />
                    </button>
                )}
            </div>

            {thumbnails && thumbnails.length > 1 && onSelectIndex && (
                <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {thumbnails.map((thumb, idx) => {
                        const isActive = idx === activeIndex;
                        const thumbIsVideo = isVideoContentType(thumb.contentType);
                        return (
                            <button
                                key={thumb.id}
                                type="button"
                                onClick={() => onSelectIndex(idx)}
                                aria-label={`${tr('Xem mục')} ${idx + 1}`}
                                aria-current={isActive ? 'true' : undefined}
                                className={`relative h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                                    isActive
                                        ? 'border-primary ring-2 ring-primary/25'
                                        : 'border-transparent opacity-65 hover:opacity-100'
                                }`}
                            >
                                {thumbIsVideo ? (
                                    <>
                                        <ApiVideo
                                            src={thumb.src}
                                            muted
                                            playsInline
                                            preload="metadata"
                                            className="h-full w-full bg-slate-900 object-cover"
                                        />
                                        <span className="absolute inset-0 flex items-center justify-center bg-slate-950/35 text-white">
                                            <Icon name="play" size={14} />
                                        </span>
                                    </>
                                ) : (
                                    <ApiImage
                                        src={thumb.src}
                                        alt=""
                                        className="h-full w-full object-cover"
                                    />
                                )}
                            </button>
                        );
                    })}
                </div>
            )}

            <p className="mt-3 text-xs text-text-secondary">
                {isVideo
                    ? tr('Nhấn Esc để đóng.')
                    : tr('Cuộn ngang hoặc dọc để di chuyển ảnh khi phóng to. Nhấn Esc để đóng.')}
            </p>
        </Dialog>
    );
}
