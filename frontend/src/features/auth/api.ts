import { loginSession, logoutSession } from '../../shared/api/client';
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
