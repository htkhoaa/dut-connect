import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { catalogLabel } from '../../shared/lib/catalogLabels';
import { useState, useRef } from 'react';
import type { Category } from './types';
import { useCategories, useSaveCategory } from './hooks';
import { errorMessage } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { Icon } from '../../shared/components/Icon';
import { Input } from '../../shared/components/Input';
import { PageHeader } from '../../shared/components/PageHeader';
import { Table } from '../../shared/components/Table';
import { Pagination } from '../../shared/components/Pagination';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { EmptyState } from '../../shared/components/EmptyState';
import { Badge } from '../../shared/components/Badge';

export function CategoryManagementPage() {
    useLanguage();
    const [page, setPage] = useState(0);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editingName, setEditingName] = useState<string>('');
    const [newCategoryName, setNewCategoryName] = useState<string>('');
    const [feedback, setFeedback] = useState<string | null>(null);
    const inputRef = useRef<HTMLInputElement>(null);

    const list = useCategories(page, true);
    const mutation = useSaveCategory();

    const startEditing = (c: Category) => {
        setEditingId(c.id);
        setEditingName(c.name);
        setTimeout(() => inputRef.current?.focus(), 50);
    };

    const cancelEditing = () => {
        setEditingId(null);
        setEditingName('');
    };

    const saveInlineEdit = async (c: Category) => {
        const trimmed = editingName.trim();
        if (!trimmed || trimmed === c.name) {
            cancelEditing();
            return;
        }
        try {
            await mutation.mutateAsync({
                id: c.id,
                values: {
                    name: trimmed,
                    description: c.description || '',
                    active: c.active,
                    version: c.version,
                },
            });
            setEditingId(null);
            setFeedback(tr('Đã đổi tên danh mục.') + ' ' + trimmed);
            setTimeout(() => setFeedback(null), 4000);
        } catch {
            setFeedback(null);
        }
    };

    const toggleStatus = async (c: Category) => {
        try {
            await mutation.mutateAsync({
                id: c.id,
                values: {
                    name: c.name,
                    description: c.description || '',
                    active: !c.active,
                    version: c.version,
                },
            });
            setFeedback(tr('Đã cập nhật trạng thái danh mục.'));
            setTimeout(() => setFeedback(null), 4000);
        } catch {
            setFeedback(null);
        }
    };

    const handleCreateNew = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmed = newCategoryName.trim();
        if (!trimmed) return;
        try {
            await mutation.mutateAsync({
                values: {
                    name: trimmed,
                    description: '',
                    active: true,
                },
            });
            setNewCategoryName('');
            setFeedback(tr('Đã tạo danh mục.') + ' ' + trimmed);
            setTimeout(() => setFeedback(null), 4000);
        } catch {
            setFeedback(null);
        }
    };

    return (
        <div className="space-y-6">
            <PageHeader
                eyebrow={tr('QUẢN TRỊ HỆ THỐNG')}
                title={tr('Danh mục chiến dịch')}
                description={tr(
                    'Quản lý danh mục trực tiếp. Nhấp vào tên để chỉnh sửa nhanh và bấm Enter để lưu.',
                )}
            />

            {/* Quick Add Bar */}
            <form
                onSubmit={handleCreateNew}
                className="filter-panel flex flex-wrap items-center gap-3"
            >
                <div className="relative min-w-[240px] flex-1">
                    <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-text-secondary"
                    >
                        <Icon name="folder" size={16} />
                    </span>
                    <Input
                        type="text"
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        aria-label={tr('Tên danh mục mới')}
                        placeholder={tr('Nhập tên danh mục mới và nhấn Enter…')}
                        className="pl-10"
                        maxLength={120}
                        disabled={mutation.isPending}
                    />
                </div>
                <Button
                    type="submit"
                    variant="primary"
                    disabled={!newCategoryName.trim() || mutation.isPending}
                    className="text-xs font-semibold"
                >
                    <Icon name="plus" size={15} />
                    <span>{tr('Thêm danh mục')}</span>
                </Button>
            </form>

            {feedback && (
                <div
                    role="status"
                    className="ui-banner-enter flex items-center justify-between gap-3 rounded-xl border border-success-border bg-success-light px-4 py-2.5 text-xs font-semibold text-success"
                >
                    <span className="flex items-center gap-2">
                        <Icon name="checkCircle" size={15} />
                        <span>{feedback}</span>
                    </span>
                    <button
                        type="button"
                        onClick={() => setFeedback(null)}
                        aria-label={tr('Đóng thông báo')}
                        className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-success transition-colors hover:bg-surface/60"
                    >
                        <Icon name="close" size={14} />
                    </button>
                </div>
            )}

            {mutation.isError && <ErrorState message={errorMessage(mutation.error)} />}

            {list.isPending ? (
                <LoadingState message={tr('Đang tải danh mục…')} />
            ) : list.isError ? (
                <ErrorState
                    message={errorMessage(list.error)}
                    onRetry={() => void list.refetch()}
                />
            ) : list.data.items.length === 0 ? (
                <EmptyState
                    message={tr('Chưa có danh mục nào. Hãy tạo danh mục đầu tiên ở trên.')}
                />
            ) : (
                <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-xs">
                    <Table caption={tr('Danh mục chiến dịch')}>
                        <thead className="bg-table-header text-xs font-bold uppercase text-text-secondary">
                            <tr>
                                <th scope="col" className="w-1/2 p-4">
                                    {tr('Tên danh mục (Nhấp để đổi tên)')}
                                </th>
                                <th scope="col" className="p-4">
                                    {tr('Trạng thái')}
                                </th>
                                <th scope="col" className="p-4 text-right">
                                    {tr('Thao tác')}
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                            {list.data.items.map((c) => {
                                const isEditing = editingId === c.id;
                                return (
                                    <tr
                                        key={c.id}
                                        className="group odd:bg-surface even:bg-table-stripe transition-colors hover:bg-table-hover"
                                    >
                                        <td className="p-4">
                                            {isEditing ? (
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <input
                                                        ref={inputRef}
                                                        type="text"
                                                        value={editingName}
                                                        onChange={(e) =>
                                                            setEditingName(e.target.value)
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                void saveInlineEdit(c);
                                                            } else if (e.key === 'Escape') {
                                                                cancelEditing();
                                                            }
                                                        }}
                                                        onBlur={() => void saveInlineEdit(c)}
                                                        className="w-full max-w-md rounded-lg border-2 border-primary bg-surface px-3 py-1.5 text-sm font-semibold text-primary shadow-xs focus:ring-3 focus:ring-primary/20"
                                                        maxLength={120}
                                                    />
                                                    <span className="whitespace-nowrap text-xs text-text-secondary">
                                                        {tr('↵ Enter để lưu · Esc để hủy')}
                                                    </span>
                                                </div>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => startEditing(c)}
                                                    className="-ml-2 inline-flex items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors hover:bg-surface/80"
                                                    title={tr('Nhấp để chỉnh sửa tên')}
                                                >
                                                    <span className="text-sm font-semibold text-text-primary transition-colors group-hover:text-primary">
                                                        {renderText(catalogLabel(c.name))}
                                                    </span>
                                                    <Icon
                                                        name="edit"
                                                        size={14}
                                                        className="text-text-secondary opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
                                                    />
                                                </button>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <button
                                                type="button"
                                                onClick={() => void toggleStatus(c)}
                                                className="rounded-full text-left transition-opacity hover:opacity-85"
                                                title={tr('Nhấp để đổi trạng thái')}
                                                disabled={mutation.isPending}
                                            >
                                                <Badge tone={c.active ? 'success' : 'neutral'}>
                                                    {renderText(
                                                        c.active
                                                            ? tr('Đang hoạt động')
                                                            : tr('Ngừng sử dụng'),
                                                    )}
                                                </Badge>
                                            </button>
                                        </td>
                                        <td className="p-4 text-right">
                                            <Button
                                                variant="secondary"
                                                className="rounded-lg px-3 py-1 text-xs"
                                                disabled={mutation.isPending}
                                                onClick={() => void toggleStatus(c)}
                                            >
                                                {c.active ? tr('Ngừng dùng') : tr('Kích hoạt')}
                                            </Button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </Table>
                    <div className="border-t border-border p-3">
                        <Pagination {...list.data} onPageChange={setPage} />
                    </div>
                </div>
            )}
        </div>
    );
}
