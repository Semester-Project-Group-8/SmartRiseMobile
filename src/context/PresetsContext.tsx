import { createContext, useCallback, useContext, useState, useEffect } from "react";
import * as SecureStore from 'expo-secure-store';
import { useAuth } from './AuthContext';
import { getUserById } from '../services/api';

type Mode = 'sit' | 'stand';
type PresetsContextType = {
    sit: number;
    stand: number;
    mode: Mode;
    savePresets: (sit: number, stand: number, mode: Mode) => Promise<void>;
    refreshPresets: () => Promise<void>;
};
const PresetsContext = createContext<PresetsContextType>({
    sit: 70,
    stand: 100,
    mode: 'stand',
    savePresets: async () => { },
    refreshPresets: async () => { },
});
const DEFAULTS = { sit: 70, stand: 100, mode: 'stand' as Mode };

export function PresetsProvider({ children }: { children: React.ReactNode }) {
    const { user } = useAuth();
    const [sit, setSit] = useState(70);
    const [stand, setStand] = useState(100);
    const [mode, setMode] = useState<Mode>('stand');
    const savePresets = async (newSit: number, newStand: number, newMode: Mode) => {
        await SecureStore.setItemAsync("presets", JSON.stringify({ sit: newSit, stand: newStand, mode: newMode }));
        setSit(newSit);
        setStand(newStand);
        setMode(newMode);
    };
    const userId = user?.id;
    const refreshPresets = useCallback(async () => {
        if (!userId) return;
        try {
            const fresh = await getUserById(userId);
            if (fresh.sitPreset == null || fresh.standPreset == null) return; // no desk
            const newMode = fresh.presetMode ?? 'stand';
            await SecureStore.setItemAsync("presets", JSON.stringify({
                sit: fresh.sitPreset,
                stand: fresh.standPreset,
                mode: newMode,
            }));
            setSit(fresh.sitPreset);
            setStand(fresh.standPreset);
            setMode(newMode);
        } catch (e) {
            console.warn('Could not refresh presets:', (e as Error).message);
        }
    }, [userId]);
    useEffect(() => {
        let cancelled = false;
        const loadPresets = async () => {
            let parsed = DEFAULTS;
            try {
                const saved = await SecureStore.getItemAsync("presets");
                if (saved) parsed = JSON.parse(saved);
            } catch (error) {
                console.warn('Could not load saved presets:', error);
            }
            if (cancelled) return;
            setSit(parsed.sit ?? DEFAULTS.sit);
            setStand(parsed.stand ?? DEFAULTS.stand);
            setMode(parsed.mode ?? DEFAULTS.mode);
        };
        loadPresets();
        return () => { cancelled = true; };
    }, [user]);
    return (
        <PresetsContext.Provider value={{ sit, stand, mode, savePresets, refreshPresets }}>
            {children}
        </PresetsContext.Provider>
    );
}
export function usePresets() {
    return useContext(PresetsContext);
}
