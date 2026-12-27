import { apiClient, loginSession, logoutSession } from '../../shared/api/client';
import { useAuth } from './store';
import type { LoginValues } from './types';

export async function login(values: LoginValues) {
    return loginSession(values);
}

export async function logout() {
    await logoutSession(false);
}

export async function logoutAll() {
    await logoutSession(true);
}

export async function verifyLoginLink(token: string) {
    const { data } = await apiClient.post('/auth/login-link/verify', undefined, {
        params: { token },
    });
    useAuth.getState().accept(data);
    return data;
}
