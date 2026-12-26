import { create } from 'zustand';

const STORAGE_KEY = 'dut-user-preferences';

export interface UserPreferencesState {
    realtimePopups: boolean;
    reducedMotion: boolean;
    defaultAnonymousDonation: boolean;
    setRealtimePopups: (enabled: boolean) => void;
    setReducedMotion: (enabled: boolean) => void;
    setDefaultAnonymousDonation: (enabled: boolean) => void;
}

type PersistedPreferences = Pick<
    UserPreferencesState,
    'realtimePopups' | 'reducedMotion' | 'defaultAnonymousDonation'
>;

function loadPreferences(): PersistedPreferences {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
            return {
                realtimePopups: true,
                reducedMotion: false,
                defaultAnonymousDonation: false,
            };
        }
        const parsed = JSON.parse(raw) as Partial<PersistedPreferences>;
        return {
            realtimePopups: parsed.realtimePopups !== false,
            reducedMotion: parsed.reducedMotion === true,
            defaultAnonymousDonation: parsed.defaultAnonymousDonation === true,
        };
    } catch {
        return {
            realtimePopups: true,
            reducedMotion: false,
            defaultAnonymousDonation: false,
        };
    }
}

function savePreferences(prefs: PersistedPreferences) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
        /* Preference remains in memory when storage is restricted. */
    }
}

const initial = loadPreferences();

export const useUserPreferences = create<UserPreferencesState>((set, get) => ({
    ...initial,
    setRealtimePopups: (realtimePopups) => {
        const next: PersistedPreferences = {
            realtimePopups,
            reducedMotion: get().reducedMotion,
            defaultAnonymousDonation: get().defaultAnonymousDonation,
        };
        savePreferences(next);
        set({ realtimePopups });
    },
    setReducedMotion: (reducedMotion) => {
        const next: PersistedPreferences = {
            realtimePopups: get().realtimePopups,
            reducedMotion,
            defaultAnonymousDonation: get().defaultAnonymousDonation,
        };
        savePreferences(next);
        set({ reducedMotion });
    },
    setDefaultAnonymousDonation: (defaultAnonymousDonation) => {
        const next: PersistedPreferences = {
            realtimePopups: get().realtimePopups,
            reducedMotion: get().reducedMotion,
            defaultAnonymousDonation,
        };
        savePreferences(next);
        set({ defaultAnonymousDonation });
    },
}));
