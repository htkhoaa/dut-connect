import { useLanguage, tr, renderText, locale } from '../../../shared/lib/i18n';
import { useState } from 'react';
import { useUsers, useChangeStatus } from './hooks';
import { useAuth } from '../../auth/store';
import type { UserSummary } from '../../auth/types';
import { errorMessage } from '../../../shared/api/errors';
import { Button } from '../../../shared/components/Button';
import { Badge } from '../../../shared/components/Badge';
import { Icon } from '../../../shared/components/Icon';
import { Input } from '../../../shared/components/Input';
import { PageHeader } from '../../../shared/components/PageHeader';
import { accountStatuses } from '../../auth/status';
import { Table } from '../../../shared/components/Table';
import { Pagination } from '../../../shared/components/Pagination';
import { EmptyState } from '../../../shared/components/EmptyState';
import { LoadingState } from '../../../shared/components/LoadingState';
import { ErrorState } from '../../../shared/components/ErrorState';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';
import { useDebouncedValue } from '../../../shared/hooks/useDebouncedValue';

export function UsersPage() {
    useLanguage();
    const currentUser = useAuth((s) => s.user);
    const [page, setPage] = useState(0);
    const [nameFilter, setNameFilter] = useState('');
    const [studentIdFilter, setStudentIdFilter] = useState('');
    const [selected, setSelected] = useState<UserSummary | null>(null);
    const nameQuery = useDebouncedValue(nameFilter.trim());
    const studentIdQuery = useDebouncedValue(studentIdFilter.trim());
    const users = useUsers(page, nameQuery, studentIdQuery);
    const change = useChangeStatus();
    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('QUẢN TRỊ HỆ THỐNG')}
                title={tr('Quản lý người dùng')}
                description={`${users.data?.totalElements ?? 0} ${tr('tài khoản')}`}
            />

            {/* Filter by name and student ID */}
            <div className="filter-panel grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                    <label
                        htmlFor="users-name"
                        className="mb-1.5 block text-xs font-semibold text-text-secondary"
                    >
                        {tr('Tìm theo họ tên')}
                    </label>
                    <Input
                        id="users-name"
                        type="text"
                        value={nameFilter}
                        onChange={(e) => {
                            setNameFilter(e.target.value);
                            setPage(0);
                        }}
                        placeholder={tr('Nhập họ và tên…')}
                    />
                </div>
                <div>
                    <label
                        htmlFor="users-student-id"
                        className="mb-1.5 block text-xs font-semibold text-text-secondary"
                    >
                        {tr('Tìm theo mã sinh viên')}
                    </label>
                    <Input
                        id="users-student-id"
                        type="text"
                        value={studentIdFilter}
                        onChange={(e) => {
                            setStudentIdFilter(e.target.value);
                            setPage(0);
                        }}
                        placeholder={tr('Nhập mã sinh viên…')}
                        className="font-mono"
                    />
                </div>
                {(nameFilter || studentIdFilter) && (
                    <div className="flex items-end">
                        <Button
                            variant="secondary"
                            className="w-full text-xs sm:w-auto"
                            onClick={() => {
                                setNameFilter('');
                                setStudentIdFilter('');
                                setPage(0);
                            }}
                        >
                            <Icon name="close" size={14} />
                            <span>{tr('Xóa bộ lọc')}</span>
                        </Button>
                    </div>
                )}
            </div>

            {change.isError && <ErrorState message={errorMessage(change.error)} />}
            {change.isSuccess && (
                <p role="status" className="mb-4 text-success">
                    {tr('Đã cập nhật trạng thái tài khoản.')}
                </p>
            )}
            {users.isPending && <LoadingState message={tr('Đang tải người dùng…')} />}
            {users.isError && (
                <ErrorState
                    message={errorMessage(users.error)}
                    onRetry={() => void users.refetch()}
                />
            )}
            {users.data && (
                <>
                    <Table caption={tr('Người dùng đã đăng ký và trạng thái tài khoản')}>
                        <thead>
                            <tr>
                                {renderText(
                                    [
                                        tr('Họ tên / Mã sinh viên'),
                                        'Email',
                                        tr('Vai trò'),
                                        tr('Trạng thái'),
                                        tr('Ngày tham gia'),
                                        tr('Thao tác'),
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
                                users.data.items.map((user) => (
                                    <tr key={user.id}>
                                        <td className="p-4">
                                            <span className="font-medium">
                                                {renderText(user.fullName)}
                                            </span>
                                            <br />
                                            {renderText(user.studentId)}
                                        </td>
                                        <td className="p-4">{renderText(user.email)}</td>
                                        <td className="p-4">
                                            {renderText(
                                                user.role === 'ADMIN'
                                                    ? tr('Quản trị viên')
                                                    : tr('Sinh viên'),
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <Badge tone={accountStatuses[user.status].tone}>
                                                {renderText(accountStatuses[user.status].label)}
                                            </Badge>
                                        </td>
                                        <td className="p-4">
                                            {renderText(
                                                new Date(user.createdAt).toLocaleDateString(
                                                    locale(),
                                                ),
                                            )}
                                        </td>
                                        <td className="p-4">
                                            {user.id === currentUser?.id &&
                                            user.status === 'ACTIVE' ? (
                                                <Button
                                                    variant="secondary"
                                                    disabled
                                                    title={tr(
                                                        'Bạn không thể tự tạm ngừng tài khoản quản trị của chính mình.',
                                                    )}
                                                >
                                                    {tr('Tài khoản hiện tại')}
                                                </Button>
                                            ) : (
                                                <Button
                                                    disabled={change.isPending}
                                                    onClick={() => setSelected(user)}
                                                >
                                                    {renderText(
                                                        user.status === 'ACTIVE'
                                                            ? tr('Tạm ngừng')
                                                            : tr('Khôi phục'),
                                                    )}
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                )),
                            )}
                        </tbody>
                    </Table>
                    {users.data.items.length === 0 && (
                        <EmptyState message={tr('Không tìm thấy người dùng.')} />
                    )}
                    <Pagination
                        page={users.data.page}
                        totalPages={users.data.totalPages}
                        hasPrevious={users.data.hasPrevious}
                        hasNext={!users.isPlaceholderData && users.data.hasNext}
                        onPageChange={setPage}
                    />
                </>
            )}
            <ConfirmDialog
                open={selected !== null}
                title={
                    selected?.status === 'ACTIVE'
                        ? tr('Tạm ngừng tài khoản?')
                        : tr('Khôi phục tài khoản?')
                }
                message={
                    selected
                        ? `${selected.fullName}: ${selected.status === 'ACTIVE' ? tr('Thao tác sẽ khóa quyền truy cập và thu hồi các phiên đăng nhập.') : tr('Tài khoản sẽ có thể đăng nhập trở lại.')}`
                        : ''
                }
                confirmLabel={selected?.status === 'ACTIVE' ? tr('Tạm ngừng') : tr('Khôi phục')}
                busy={change.isPending}
                onClose={() => setSelected(null)}
                onConfirm={() => {
                    if (!selected) return;
                    change.mutate(
                        {
                            id: selected.id,
                            status: selected.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                            version: selected.version,
                        },
                        { onSettled: () => setSelected(null) },
                    );
                }}
            />
        </div>
    );
}
