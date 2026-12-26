import { useLanguage, tr, renderText, locale } from '../../shared/lib/i18n';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useOrganizations } from './hooks';
import { organizationStatuses } from './presentation';
import type { OrganizationScope, OrganizationStatus } from './types';
import { useAuth } from '../auth/store';
import { errorMessage } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { FilterDropdown } from '../../shared/components/FilterDropdown';
import { Badge } from '../../shared/components/Badge';
import { Table } from '../../shared/components/Table';
import { Pagination } from '../../shared/components/Pagination';
import { LoadingState } from '../../shared/components/LoadingState';
import { EmptyState } from '../../shared/components/EmptyState';
import { ErrorState } from '../../shared/components/ErrorState';
import { OrganizationCard } from './components/OrganizationCard';
import { PageHeader } from '../../shared/components/PageHeader';
import { Icon } from '../../shared/components/Icon';
import { catalogLabel } from '../../shared/lib/catalogLabels';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';

export function OrganizationListPage({ scope = 'public' }: { scope?: OrganizationScope }) {
    useLanguage();
    const navigate = useNavigate();
    const [page, setPage] = useState(0);
    const [search, setSearch] = useState('');
    const [status, setStatus] = useState<OrganizationStatus | ''>('');
    const form = useForm<{ q: string }>({ defaultValues: { q: '' } });
    const query = useDebouncedValue((useWatch({ control: form.control, name: 'q' }) || '').trim());
    useEffect(() => {
        if (z.string().max(200).safeParse(query).success) {
            setSearch(query);
            setPage(0);
        }
    }, [query]);
    const list = useOrganizations(scope, page, search, status);
    const user = useAuth((state) => state.user);
    return (
        <>
            <PageHeader
                eyebrow={scope === 'public' ? tr('CỘNG ĐỒNG DUT') : 'KẾT NỐI & QUẢN LÝ'}
                title={
                    scope === 'mine'
                        ? tr('Tổ chức của bạn')
                        : scope === 'admin'
                          ? tr('Xác minh tổ chức')
                          : tr('Cùng một mục tiêu. Cùng tạo thay đổi.')
                }
                description={
                    scope === 'public'
                        ? tr(
                              'Gặp gỡ các đoàn, hội, câu lạc bộ và đội sinh viên. Tìm một cộng đồng phù hợp để cùng bạn cống hiến.',
                          )
                        : tr('Theo dõi tổ chức, vai trò thành viên và trạng thái xác minh.')
                }
                actions={
                    user && user.role !== 'ADMIN' && scope !== 'admin' ? (
                        <Link className="button-link" to="/organizations/new">
                            <Icon name="building" size={17} />
                            {tr('Tạo tổ chức')}
                        </Link>
                    ) : undefined
                }
            />
            {scope !== 'mine' && (
                <form
                    onSubmit={form.handleSubmit((input) => {
                        const parsed = z.string().trim().max(200).safeParse(input.q);
                        if (!parsed.success) {
                            form.setError('q', { message: tr('Tìm kiếm tối đa 200 ký tự') });
                            return;
                        }
                        setSearch(parsed.data);
                        setPage(0);
                    })}
                    className="filter-panel mb-6 flex flex-wrap gap-3"
                >
                    <div className="relative min-w-0 flex-1">
                        <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-text-secondary"
                        >
                            <Icon name="search" size={18} />
                        </span>
                        <Input
                            className="pl-11"
                            aria-label={tr('Tìm kiếm tổ chức')}
                            placeholder={tr('Tìm theo tên')}
                            maxLength={200}
                            {...form.register('q')}
                        />
                    </div>
                    <Button type="submit">{tr('Tìm kiếm')}</Button>

                    {renderText(
                        scope === 'admin' && (
                            <div className="w-full sm:w-56">
                                <FilterDropdown
                                    ariaLabel={tr('Trạng thái tổ chức')}
                                    value={status}
                                    onChange={(val) => {
                                        setStatus(val as OrganizationStatus | '');
                                        setPage(0);
                                    }}
                                    options={[
                                        { value: '', label: tr('Tất cả trạng thái') },
                                        ...Object.entries(organizationStatuses).map(
                                            ([value, presentation]) => ({
                                                value: value as OrganizationStatus,
                                                label: presentation.label,
                                            }),
                                        ),
                                    ]}
                                />
                            </div>
                        ),
                    )}
                    {renderText(
                        form.formState.errors.q && (
                            <p role="alert" className="w-full text-danger">
                                {renderText(form.formState.errors.q.message)}
                            </p>
                        ),
                    )}
                </form>
            )}
            {list.isPending ? (
                <LoadingState />
            ) : list.isError ? (
                <ErrorState
                    message={errorMessage(list.error)}
                    onRetry={() => void list.refetch()}
                />
            ) : (
                <>
                    <p className="mb-3 text-sm font-medium text-text-secondary tabular-nums">
                        {renderText(list.data.totalElements)} {tr('tổ chức')}
                    </p>
                    {list.data.items.length === 0 ? (
                        <EmptyState
                            message={
                                scope === 'mine'
                                    ? tr('Bạn chưa tham gia tổ chức nào.')
                                    : tr('Chưa tìm thấy tổ chức.')
                            }
                        />
                    ) : scope !== 'admin' ? (
                        <div className="campaign-grid">
                            {renderText(
                                list.data.items.map((o) => (
                                    <OrganizationCard key={o.id} organization={o} />
                                )),
                            )}
                        </div>
                    ) : (
                        <Table caption={tr('Tổ chức')}>
                            <thead className="bg-table-header">
                                <tr>
                                    {renderText(
                                        [
                                            tr('Tên'),
                                            tr('Loại'),
                                            tr('Trạng thái'),
                                            tr('Ngày tạo'),
                                        ].map((label) => (
                                            <th key={label} scope="col" className="p-4">
                                                {renderText(label)}
                                            </th>
                                        )),
                                    )}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/40">
                                {renderText(
                                    list.data.items.map((organization) => (
                                        <tr
                                            key={organization.id}
                                            tabIndex={0}
                                            className="cursor-pointer odd:bg-surface even:bg-table-stripe transition-colors hover:bg-table-hover focus:bg-table-hover"
                                            onClick={() =>
                                                navigate('/organizations/' + organization.id)
                                            }
                                            onKeyDown={(event) => {
                                                if (event.key === 'Enter' || event.key === ' ') {
                                                    event.preventDefault();
                                                    navigate('/organizations/' + organization.id);
                                                }
                                            }}
                                        >
                                            <td className="p-4 font-medium">
                                                {renderText(organization.name)}
                                            </td>
                                            <td className="p-4">
                                                {renderText(
                                                    catalogLabel(organization.organizationTypeName),
                                                )}
                                            </td>
                                            <td className="p-4">
                                                <Badge
                                                    tone={
                                                        organizationStatuses[organization.status]
                                                            .tone
                                                    }
                                                >
                                                    {renderText(
                                                        organizationStatuses[organization.status]
                                                            .label,
                                                    )}
                                                </Badge>
                                            </td>
                                            <td className="p-4">
                                                {renderText(
                                                    new Date(
                                                        organization.createdAt,
                                                    ).toLocaleDateString(locale()),
                                                )}
                                            </td>
                                        </tr>
                                    )),
                                )}
                            </tbody>
                        </Table>
                    )}
                    <Pagination
                        page={list.data.page}
                        totalPages={list.data.totalPages}
                        hasNext={list.data.hasNext}
                        hasPrevious={list.data.hasPrevious}
                        onPageChange={setPage}
                    />
                </>
            )}
        </>
    );
}
