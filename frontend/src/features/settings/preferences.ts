import { create } from 'zustand';

const STORAGE_KEY = 'dut-user-preferences';

export interface UserPreferencesState {
    realtimePopups: boolean;
    reducedMotion: boolean;
    setRealtimePopups: (enabled: boolean) => void;
    setReducedMotion: (enabled: boolean) => void;
}

function loadPreferences(): Pick<UserPreferencesState, 'realtimePopups' | 'reducedMotion'> {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { realtimePopups: true, reducedMotion: false };
        const parsed = JSON.parse(raw) as Partial<UserPreferencesState>;
        return {
            realtimePopups: parsed.realtimePopups !== false,
            reducedMotion: parsed.reducedMotion === true,
        };
    } catch {
        return { realtimePopups: true, reducedMotion: false };
    }
}

function savePreferences(prefs: Pick<UserPreferencesState, 'realtimePopups' | 'reducedMotion'>) {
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
        const next = { realtimePopups, reducedMotion: get().reducedMotion };
        savePreferences(next);
        set({ realtimePopups });
    },
    setReducedMotion: (reducedMotion) => {
        const next = { realtimePopups: get().realtimePopups, reducedMotion };
        savePreferences(next);
        set({ reducedMotion });
    },
}));
