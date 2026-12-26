import { returnPath } from './returnPath';
import { useLanguage, tr, renderText } from '../../shared/lib/i18n';
import { useQuery } from '@tanstack/react-query';
import { useForm, type FieldPath } from 'react-hook-form';
import { useEffect, useState } from 'react';
import { dutPhotography } from '../../shared/lib/dutPhotography';
import { z } from 'zod';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './store';
import { useLogin, useVerifyLoginLink } from './hooks';
import type { RegisterValues } from './types';
import { apiError, errorMessage } from '../../shared/api/errors';
import { FormField } from '../../shared/components/FormField';
import { Icon } from '../../shared/components/Icon';
import { Button } from '../../shared/components/Button';
import { Input } from '../../shared/components/Input';
import { LoadingState } from '../../shared/components/LoadingState';
import { useToast } from '../../shared/components/ToastProvider';
import { apiClient } from '../../shared/api/client';

const loginSchema = z.object({
    studentId: z.string().trim().min(1).max(32),
    password: z.string().min(1).max(72),
});
const adminLoginSchema = z.object({
    email: z.string().trim().email(),
    password: z.string().min(1).max(72),
});

export function AuthPage({ admin = false }: { admin?: boolean }) {
    useLanguage();
    const form = useForm<RegisterValues>();
    const [showPassword, setShowPassword] = useState(false);
    const login = useLogin();
    const verifyLink = useVerifyLoginLink();
    const navigate = useNavigate();
    const location = useLocation();
    const { initialized, user } = useAuth();
    const { show } = useToast();
    const configuration = useQuery({
        queryKey: ['microsoft-configuration'],
        queryFn: async () =>
            (await apiClient.get<{ enabled: boolean }>('/auth/microsoft/configuration')).data,
    });
    const previousPath = returnPath((location.state as { from?: string } | null)?.from);
    const readReturnPath = () => {
        try {
            return previousPath || returnPath(sessionStorage.getItem('dut-auth-return'));
        } catch {
            return previousPath;
        }
    };
    const targetPath = readReturnPath();
    useEffect(() => {
        if (user) {
            try {
                sessionStorage.removeItem('dut-auth-return');
            } catch {
                /* Optional browser storage. */
            }
        }
    }, [user?.id]);
    const startMicrosoftLogin = () => {
        try {
            if (previousPath) sessionStorage.setItem('dut-auth-return', previousPath);
            else sessionStorage.removeItem('dut-auth-return');
        } catch {
            /* Login still works if browser storage is disabled. */
        }
        window.location.assign(`${apiClient.defaults.baseURL}/auth/microsoft/authorize`);
    };
    useEffect(() => {
        const token = new URLSearchParams(location.search).get('token');
        if (token)
            void verifyLink
                .mutateAsync(token)
                .then(() => navigate('/me/profile', { replace: true }))
                .catch(() => undefined);
    }, []);
    const mutation = login;
    if (!initialized) return <LoadingState message={tr('Đang khôi phục phiên đăng nhập…')} />;
    if (initialized && user)
        return (
            <Navigate
                to={targetPath || (user.role === 'ADMIN' ? '/admin' : '/me/profile')}
                replace
            />
        );
    const submit = form.handleSubmit(async (values) => {
        const validation = (admin ? adminLoginSchema : loginSchema).safeParse(values);
        if (!validation.success) {
            for (const issue of validation.error.issues)
                form.setError(String(issue.path[0]) as FieldPath<RegisterValues>, {
                    message: issue.message,
                });
            return;
        }
        try {
            {
                const session = await login.mutateAsync(values);
                show('Đăng nhập thành công.', 'success');
                navigate(targetPath || (session.user.role === 'ADMIN' ? '/admin' : '/me/profile'), {
                    replace: true,
                });
            }
        } catch (error) {
            for (const field of apiError(error)?.fieldErrors || []) {
                if (['password', 'studentId', 'email'].includes(field.field))
                    form.setError(field.field as FieldPath<RegisterValues>, {
                        message: field.message,
                    });
            }
        }
    });
    const fields: {
        name: keyof RegisterValues;
        label: string;
        type: string;
        autocomplete: string;
        max: number;
    }[] = [
        {
            name: admin ? 'email' : 'studentId',
            label: admin ? tr('Email quản trị viên') : tr('Mã sinh viên'),
            type: admin ? 'email' : 'text',
            autocomplete: 'username',
            max: 255,
        },
        {
            name: 'password',
            label: 'Mật khẩu',
            type: 'password',
            autocomplete: 'current-password',
            max: 72,
        },
    ];
    if (!admin)
        return (
            <div className="auth-layout">
                <div className="auth-art">
                    <img src={dutPhotography.tower.src} alt="" />
                    <div className="auth-art-copy">
                        <span className="eyebrow mb-4 text-white/90">
                            <Icon name="leaf" size={16} />
                            DUT CONNECT
                        </span>
                        <h2>
                            {tr('Một cộng đồng.')}
                            <br />
                            {tr('Vạn điều tốt đẹp.')}
                        </h2>
                        <p className="text-sm leading-relaxed text-white/85">
                            {tr(
                                'Mang thời gian, kỹ năng và sự sẻ chia của bạn đến những chiến dịch ý nghĩa.',
                            )}
                        </p>
                    </div>
                </div>
                <div className="auth-form">
                    <span className="icon-tile mb-5">
                        <Icon name="users" size={24} />
                    </span>
                    <h1 className="mb-2 text-3xl font-bold">{tr('Đăng nhập DUT Connect')}</h1>
                    <p className="mb-6 text-sm text-text-secondary">
                        {tr('Sử dụng tài khoản Microsoft do DUT cấp để tiếp tục.')}
                    </p>
                    {new URLSearchParams(location.search).get('oauth_error') && (
                        <p
                            role="alert"
                            className="mb-4 rounded-xl border border-danger-border bg-danger-light px-3.5 py-2.5 text-sm font-medium text-danger"
                        >
                            {tr(
                                'Đăng nhập Microsoft thất bại. Vui lòng kiểm tra tài khoản DUT hoặc liên hệ quản trị viên.',
                            )}
                        </p>
                    )}
                    {configuration.data?.enabled && (
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={startMicrosoftLogin}
                            className="min-h-12 w-full text-sm font-semibold shadow-sm hover:border-primary"
                        >
                            <span className="grid h-5 w-5 grid-cols-2 gap-0.5" aria-hidden="true">
                                <i className="bg-[#f25022]" />
                                <i className="bg-[#7fba00]" />
                                <i className="bg-[#00a4ef]" />
                                <i className="bg-[#ffb900]" />
                            </span>
                            {tr('Đăng nhập bằng Microsoft DUT')}
                        </Button>
                    )}
                    {configuration.isPending && <LoadingState />}
                    {(configuration.isError || configuration.data?.enabled === false) && (
                        <p role="alert" className="text-sm text-danger">
                            {tr(
                                'Đăng nhập Microsoft chưa được cấu hình. Vui lòng liên hệ quản trị viên.',
                            )}
                        </p>
                    )}
                    <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-text-secondary">
                        {tr(
                            'Tài khoản dùng để đăng ký tình nguyện, theo dõi nhiệm vụ và các khoản đóng góp của bạn.',
                        )}
                    </p>
                </div>
            </div>
        );
    return (
        <div className="auth-layout">
            <div className="auth-art">
                <img src={dutPhotography.tower.src} alt="" />
                <div className="auth-art-copy">
                    <span className="eyebrow mb-4">
                        <Icon name="leaf" size={18} />
                        DUT CONNECT
                    </span>
                    <h2>
                        {tr('Một cộng đồng.')}
                        <br />
                        {tr('Vạn điều tốt đẹp.')}
                    </h2>
                    <p className="text-sm leading-relaxed text-white/85">
                        {tr(
                            'Mang thời gian, kỹ năng và sự sẻ chia của bạn đến những chiến dịch ý nghĩa.',
                        )}
                    </p>
                </div>
            </div>
            <div className="auth-form">
                <span className="icon-tile mb-5">
                    <Icon name="shield" size={25} />
                </span>
                <h1 className="mb-2 text-3xl font-bold">{tr('Đăng nhập quản trị')}</h1>
                <p className="mb-6 text-sm text-text-secondary">
                    {tr('Khu vực này chỉ dành cho quản trị viên.')}
                </p>
                <form noValidate onSubmit={submit} className="space-y-4">
                    {renderText(
                        fields.map((field) => (
                            <FormField
                                key={field.name}
                                id={field.name}
                                label={field.label}
                                error={form.formState.errors[field.name]?.message}
                            >
                                {renderText(
                                    <div className="relative">
                                        <Input
                                            id={field.name}
                                            type={
                                                field.name === 'password' && showPassword
                                                    ? 'text'
                                                    : field.type
                                            }
                                            autoComplete={field.autocomplete}
                                            maxLength={field.max}
                                            className={field.name === 'password' ? 'pr-16' : ''}
                                            aria-invalid={!!form.formState.errors[field.name]}
                                            aria-describedby={field.name + '-error'}
                                            {...form.register(field.name)}
                                        />
                                        {renderText(
                                            field.name === 'password' && (
                                                <button
                                                    type="button"
                                                    className="absolute inset-y-1.5 right-1.5 inline-flex items-center rounded-lg px-2.5 text-xs font-semibold text-primary transition-colors hover:bg-primary-light"
                                                    aria-label={
                                                        showPassword
                                                            ? 'Ẩn mật khẩu'
                                                            : 'Hiện mật khẩu'
                                                    }
                                                    aria-pressed={showPassword}
                                                    onClick={() => setShowPassword(!showPassword)}
                                                >
                                                    {renderText(showPassword ? 'Ẩn' : 'Hiện')}
                                                </button>
                                            ),
                                        )}
                                    </div>,
                                )}
                            </FormField>
                        )),
                    )}
                    {renderText(
                        mutation.isError && (
                            <p role="alert" className="text-danger">
                                {renderText(errorMessage(mutation.error))}
                            </p>
                        ),
                    )}
                    <Button type="submit" disabled={mutation.isPending} className="w-full">
                        {renderText(mutation.isPending ? tr('Vui lòng đợi…') : tr('Đăng nhập'))}
                    </Button>
                </form>
                <p className="mt-6 border-t border-border pt-4 text-xs leading-relaxed text-text-secondary">
                    {tr(
                        'Tài khoản dùng để đăng ký tình nguyện, theo dõi nhiệm vụ và các khoản đóng góp của bạn.',
                    )}
                </p>
            </div>
        </div>
    );
}
