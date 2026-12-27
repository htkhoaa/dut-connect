import { useMutation } from '@tanstack/react-query';
import { useEffect } from 'react';
import { login, logout, logoutAll, verifyLoginLink } from './api';
import { clearSession, refreshSession } from '../../shared/api/client';
import { initializeAuthWithRetry } from '../../shared/api/coldStart';
import { useAuth } from './store';

let initialization: Promise<void> | undefined;

export function useInitializeAuth() {
    useEffect(() => {
        initialization ??= initializeAuthWithRetry({
            refresh: () => refreshSession({ deferInitOnTransientError: true }),
            clearSession,
            markInitialized: () => useAuth.getState().markInitialized(),
            onWakingUp: (waking) => useAuth.getState().setWakingUp(waking),
        });
    }, []);
}

export function useLogin() {
    return useMutation({ mutationFn: login });
}

export function useLogout() {
    return useMutation({ mutationFn: logout });
}

export function useLogoutAll() {
    return useMutation({ mutationFn: logoutAll });
}

export function useVerifyLoginLink() {
    return useMutation({ mutationFn: verifyLoginLink });
}
