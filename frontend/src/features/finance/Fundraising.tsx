import { useLanguage, tr } from '../../shared/lib/i18n';
import { vnd } from '../campaigns/presentation';
import { fundraisingPercent, formatPercent } from '../../shared/lib/fundraising';

export function Fundraising({ raised, goal }: { raised: string; goal: string | null }) {
    useLanguage();
    const percent = fundraisingPercent(raised, goal);
    const width = Math.max(0, Math.min(100, percent ?? 0));
    return (
        <div className="space-y-2 rounded-xl border border-primary-muted/60 bg-primary-light/40 px-3.5 py-2.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs tabular-nums">
                <strong className="text-sm font-extrabold text-primary">{vnd(raised)}</strong>
                {goal && <span className="font-medium text-text-secondary">/ {vnd(goal)}</span>}
            </div>
            {percent !== null && (
                <div
                    role="progressbar"
                    aria-label={tr('Tiến độ gây quỹ')}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={width}
                    aria-valuetext={formatPercent(percent)}
                    className="h-2 overflow-hidden rounded-full bg-surface shadow-inner"
                >
                    <div
                        className="h-full rounded-full bg-linear-to-r from-primary to-secondary transition-[width] duration-300"
                        style={{ width: `${width}%` }}
                    />
                </div>
            )}
            <div className="flex items-center justify-between gap-2 text-[11px] text-text-secondary tabular-nums">
                <span>{tr('Đóng góp đã xác nhận')}</span>
                {percent !== null && (
                    <span className="font-bold text-primary">
                        {formatPercent(percent)} {tr('mục tiêu')}
                    </span>
                )}
            </div>
        </div>
    );
}
