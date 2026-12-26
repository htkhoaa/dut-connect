import { useLanguage, tr } from '../../shared/lib/i18n';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useDonationQuery } from './hooks';
import * as api from './api';
import { DonationCard } from './DonationCard';
import { vnd } from '../campaigns/presentation';
import { PageHeader } from '../../shared/components/PageHeader';
import { Icon } from '../../shared/components/Icon';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { EmptyState } from '../../shared/components/EmptyState';
import { Pagination } from '../../shared/components/Pagination';
import { errorMessage } from '../../shared/api/errors';

export function DonationsPage() {
    useLanguage();
    const [page, setPage] = useState(0);
    const q = useDonationQuery(['mine', page], () => api.mine(page));

    const items = q.data?.items ?? [];
    const paidItems = items.filter((d) => d.status === 'PAID');
    const paidSumOnPage = paidItems.reduce((acc, d) => acc + BigInt(d.amount || '0'), 0n);

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('KHÔNG GIAN CỦA BẠN')}
                title={tr('Khoản đóng góp của tôi')}
                description={tr(
                    'Theo dõi trạng thái thanh toán, biên nhận và lịch sử các chiến dịch bạn đã tiếp sức.',
                )}
                actions={
                    <Link to="/campaigns" className="ui-button ui-button-primary">
                        <Icon name="heart" size={16} />
                        <span>{tr('Khám phá chiến dịch')}</span>
                    </Link>
                }
            />

            {q.isSuccess && q.data.totalElements > 0 && (
                <div className="grid gap-3.5 sm:grid-cols-3">
                    <div className="flex items-center gap-3.5 rounded-2xl border border-border/90 bg-surface/95 p-4 shadow-xs backdrop-blur-xs">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-light text-primary">
                            <Icon name="wallet" size={20} />
                        </span>
                        <div>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Tổng lượt đóng góp')}
                            </p>
                            <p className="mt-0.5 text-xl font-extrabold text-text-primary tabular-nums">
                                {q.data.totalElements}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3.5 rounded-2xl border border-border/90 bg-surface/95 p-4 shadow-xs backdrop-blur-xs">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                            <Icon name="checkCircle" size={20} />
                        </span>
                        <div>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Đã xác nhận (trang này)')}
                            </p>
                            <p className="mt-0.5 text-xl font-extrabold text-emerald-600 tabular-nums">
                                {paidItems.length} / {items.length}
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3.5 rounded-2xl border border-border/90 bg-surface/95 p-4 shadow-xs backdrop-blur-xs">
                        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                            <Icon name="spark" size={20} />
                        </span>
                        <div>
                            <p className="text-xs font-medium text-text-secondary">
                                {tr('Giá trị xác nhận (trang này)')}
                            </p>
                            <p className="mt-0.5 text-xl font-extrabold text-primary tabular-nums">
                                {vnd(paidSumOnPage.toString())}
                            </p>
                        </div>
                    </div>
                </div>
            )}

            {q.isPending ? (
                <LoadingState />
            ) : q.isError ? (
                <ErrorState message={errorMessage(q.error)} onRetry={() => void q.refetch()} />
            ) : items.length ? (
                <>
                    <div className="grid gap-4 md:grid-cols-2">
                        {items.map((d) => (
                            <DonationCard key={d.id} donation={d} />
                        ))}
                    </div>
                    <Pagination {...q.data} onPageChange={setPage} />
                </>
            ) : (
                <EmptyState message={tr('Bạn chưa có khoản đóng góp nào.')} />
            )}
        </div>
    );
}
