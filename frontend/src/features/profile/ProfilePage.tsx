import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useState } from 'react';
import { useProfile } from './hooks';
import { ProfileEditor } from './components/ProfileEditor';
import { SkillEditor } from './components/SkillEditor';
import { errorMessage } from '../../shared/api/errors';
import { Button } from '../../shared/components/Button';
import { LoadingState } from '../../shared/components/LoadingState';
import { ErrorState } from '../../shared/components/ErrorState';
import { EditableUserAvatar } from './avatar';

export function ProfilePage() {
    useLanguage();
    const profile = useProfile();
    const [avatarFeedback, setAvatarFeedback] = useState<{
        tone: 'success' | 'error';
        message: string;
    } | null>(null);

    if (profile.isPending) return <LoadingState message={tr('Đang tải hồ sơ…')} />;
    if (profile.isError)
        return (
            <ErrorState
                message={errorMessage(profile.error)}
                onRetry={() => void profile.refetch()}
            />
        );

    return (
        <div className="space-y-6">
            <div className="profile-heading">
                <EditableUserAvatar
                    className="profile-avatar"
                    onFeedback={setAvatarFeedback}
                />
                <div className="min-w-0 flex-1">
                    <p className="eyebrow text-primary">{tr('KHÔNG GIAN CỦA BẠN')}</p>
                    <h1 className="mt-2 break-words text-3xl font-bold">
                        {renderText(profile.data.user.fullName)}
                    </h1>
                    <p className="mt-1.5 text-sm text-text-secondary">
                        {profile.data.className ? `${profile.data.className} · ` : ''}
                        {renderText(profile.data.faculty)} ·{' '}
                        {renderText(profile.data.user.studentId)}
                    </p>
                    {avatarFeedback && (
                        <p
                            role={avatarFeedback.tone === 'error' ? 'alert' : 'status'}
                            className={`mt-2 text-xs font-semibold ${
                                avatarFeedback.tone === 'error' ? 'text-danger' : 'text-success'
                            }`}
                        >
                            {renderText(avatarFeedback.message)}
                        </p>
                    )}
                </div>
                <Button
                    variant="secondary"
                    disabled={profile.isFetching}
                    onClick={() => void profile.refetch()}
                >
                    {tr('Tải lại hồ sơ')}
                </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <ProfileEditor profile={profile.data} />
                <SkillEditor profile={profile.data} />
            </div>
        </div>
    );
}
