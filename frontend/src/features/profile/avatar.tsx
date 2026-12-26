import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../shared/api/client';
import { useAuth } from '../auth/store';
import type { UserSummary } from '../auth/types';
import type { Profile } from './types';
import { Icon } from '../../shared/components/Icon';
import { errorMessage } from '../../shared/api/errors';
import { ConfirmDialog } from '../../shared/components/ConfirmDialog';
import { ImageViewer } from '../../shared/components/ImageViewer';

async function getAvatar(): Promise<Blob | null> {
    const response = await apiClient.get<Blob>('/me/avatar', { responseType: 'blob' });
    return response.status === 204 ? null : response.data;
}

function useAvatarUrl() {
    const user = useAuth((s) => s.user);
    const avatar = useQuery({
        queryKey: ['avatar', user?.id],
        queryFn: getAvatar,
        enabled: !!user,
    });
    const [url, setUrl] = useState<string>();
    useEffect(() => {
        if (!avatar.data) {
            setUrl(undefined);
            return;
        }
        const value = URL.createObjectURL(avatar.data);
        setUrl(value);
        return () => URL.revokeObjectURL(value);
    }, [avatar.data]);
    return { user, url };
}

export function UserAvatar({ className = '' }: { className?: string }) {
    useLanguage();
    const { user, url } = useAvatarUrl();
    return (
        <span className={`avatar overflow-hidden shrink-0 ${className}`.trim()}>
            {renderText(
                url ? (
                    <img className="avatar-image" src={url} alt={tr('Ảnh đại diện')} />
                ) : (
                    user?.fullName.charAt(0).toUpperCase()
                ),
            )}
        </span>
    );
}

export function EditableUserAvatar({
    className = 'profile-avatar',
    onFeedback,
}: {
    className?: string;
    onFeedback?: (feedback: { tone: 'success' | 'error'; message: string } | null) => void;
}) {
    useLanguage();
    const client = useQueryClient();
    const { user, url } = useAvatarUrl();
    const [menuOpen, setMenuOpen] = useState(false);
    const [viewing, setViewing] = useState(false);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const containerRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (!menuOpen) return;
        const onMouseDown = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setMenuOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setMenuOpen(false);
                triggerRef.current?.focus();
            }
        };
        document.addEventListener('mousedown', onMouseDown);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [menuOpen]);

    const mutation = useMutation({
        mutationFn: async (action: { kind: 'upload'; file: File } | { kind: 'remove' }) => {
            const current = useAuth.getState().user;
            if (!current) throw Error('Authentication required');
            if (action.kind === 'remove') {
                return (
                    await apiClient.delete<UserSummary>('/me/avatar', {
                        params: { version: current.version },
                    })
                ).data;
            }
            const form = new FormData();
            form.append('image', action.file);
            form.append('version', String(current.version));
            return (await apiClient.put<UserSummary>('/me/avatar', form)).data;
        },
        onError: (err) => {
            setConfirmRemove(false);
            onFeedback?.({ tone: 'error', message: errorMessage(err) });
        },
        onSuccess: (updated) => {
            useAuth.getState().updateUser(updated);
            client.setQueryData<Profile>(['profile'], (old) =>
                old ? { ...old, user: updated } : old,
            );
            void client.invalidateQueries({ queryKey: ['avatar', updated.id] });
            setConfirmRemove(false);
            setMenuOpen(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
            onFeedback?.({ tone: 'success', message: tr('Đã cập nhật ảnh đại diện.') });
        },
    });

    const handleFileSelect = (selected?: File) => {
        if (!selected) return;
        if (!['image/png', 'image/jpeg'].includes(selected.type)) {
            onFeedback?.({
                tone: 'error',
                message: tr('Định dạng ảnh không hỗ trợ. Vui lòng chọn PNG hoặc JPEG.'),
            });
            setMenuOpen(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        if (selected.size > 1048576) {
            onFeedback?.({
                tone: 'error',
                message: tr('Ảnh vượt quá giới hạn 1 MB. Vui lòng chọn ảnh nhỏ hơn.'),
            });
            setMenuOpen(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
            return;
        }
        onFeedback?.(null);
        setMenuOpen(false);
        mutation.mutate({ kind: 'upload', file: selected });
    };

    return (
        <div ref={containerRef} className="relative shrink-0">
            <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                aria-label={tr('Chọn ảnh đại diện')}
                className="hidden"
                disabled={mutation.isPending}
                onChange={(e) => handleFileSelect(e.target.files?.[0])}
            />
            <button
                ref={triggerRef}
                type="button"
                disabled={mutation.isPending}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={tr('Chỉnh sửa ảnh đại diện')}
                title={tr('Nhấn để xem, thay đổi hoặc xóa ảnh đại diện')}
                onClick={() => setMenuOpen((o) => !o)}
                className={`group relative overflow-hidden ${className} transition-shadow hover:ring-3 hover:ring-primary/25 disabled:opacity-60`}
            >
                {renderText(
                    url ? (
                        <img className="avatar-image" src={url} alt={tr('Ảnh đại diện')} />
                    ) : (
                        user?.fullName.charAt(0).toUpperCase()
                    ),
                )}
                <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center bg-slate-900/45 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                >
                    <Icon name="camera" size={20} />
                </span>
            </button>
            <span
                aria-hidden="true"
                className="pointer-events-none absolute -bottom-1 -right-1 inline-flex h-7 w-7 items-center justify-center rounded-full border-2 border-surface bg-primary text-white shadow-sm"
            >
                <Icon name="camera" size={13} />
            </span>

            {menuOpen && (
                <div
                    role="menu"
                    className="ui-popover-enter absolute left-0 z-30 mt-2 w-52 rounded-2xl border border-border bg-surface p-1.5 shadow-xl ring-1 ring-slate-900/5"
                >
                    {url && (
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setMenuOpen(false);
                                setViewing(true);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-primary-light hover:text-primary"
                        >
                            <Icon name="eye" size={15} className="text-primary" />
                            <span>{tr('Xem ảnh đại diện')}</span>
                        </button>
                    )}
                    <button
                        type="button"
                        role="menuitem"
                        disabled={mutation.isPending}
                        onClick={() => {
                            setMenuOpen(false);
                            fileInputRef.current?.click();
                        }}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-text-primary transition-colors hover:bg-primary-light hover:text-primary"
                    >
                        <Icon name="upload" size={15} className="text-primary" />
                        <span>{tr('Chọn ảnh đại diện')}</span>
                    </button>
                    {url && (
                        <button
                            type="button"
                            role="menuitem"
                            disabled={mutation.isPending}
                            onClick={() => {
                                setMenuOpen(false);
                                setConfirmRemove(true);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-danger transition-colors hover:bg-danger-light"
                        >
                            <Icon name="trash" size={15} />
                            <span>{tr('Xóa ảnh đại diện')}</span>
                        </button>
                    )}
                </div>
            )}

            {viewing && url && (
                <ImageViewer
                    src={url}
                    caption={tr('Ảnh đại diện')}
                    onClose={() => setViewing(false)}
                />
            )}

            <ConfirmDialog
                open={confirmRemove}
                title={tr('Xóa ảnh đại diện?')}
                message={tr('Bạn có thể tải một ảnh mới sau khi xóa.')}
                confirmLabel={tr('Xóa')}
                busy={mutation.isPending}
                onClose={() => setConfirmRemove(false)}
                onConfirm={() => mutation.mutate({ kind: 'remove' })}
            />
        </div>
    );
}
