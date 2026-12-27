import { create } from 'zustand';
import type { AuthResponse, UserSummary } from './types';

interface AuthState {
    accessToken: string | null;
    user: UserSummary | null;
    initialized: boolean;
    wakingUp: boolean;
    accept: (session: AuthResponse) => void;
    clear: () => void;
    markInitialized: () => void;
    setWakingUp: (wakingUp: boolean) => void;
    updateUser: (user: UserSummary) => void;
}

export const useAuth = create<AuthState>((set) => ({
    accessToken: null,
    user: null,
    initialized: false,
    wakingUp: false,
    accept: (session) =>
        set({
            accessToken: session.accessToken,
            user: session.user,
            initialized: true,
            wakingUp: false,
        }),
    clear: () =>
        set({ accessToken: null, user: null, initialized: true, wakingUp: false }),
    markInitialized: () => set({ initialized: true, wakingUp: false }),
    setWakingUp: (wakingUp) => set({ wakingUp }),
    updateUser: (user) => set({ user }),
}));
