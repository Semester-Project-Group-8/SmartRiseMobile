import { createContext, useContext, useState, useEffect } from "react";
import * as SecureStore from 'expo-secure-store';
import { useAuth } from './AuthContext';

type Mode = 'sit' | 'stand';
type PresetsContextType = {
    sit: number;
    stand: number;
    mode: Mode;
    savePresets: (sit: number, stand: number, mode: Mode) => Promise<void>;
};
const PresetsContext = createContext<PresetsContextType>({
    sit: 70,
    stand: 100,
    mode: 'stand',
    savePresets: async () => { },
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
    useEffect(() => {
        let cancelled = false;
        const loadPresets = async () => {
            const saved = await SecureStore.getItemAsync("presets");
            const parsed = saved ? JSON.parse(saved) : DEFAULTS;
            if (cancelled) return;
            setSit(parsed.sit ?? DEFAULTS.sit);
            setStand(parsed.stand ?? DEFAULTS.stand);
            setMode(parsed.mode ?? DEFAULTS.mode);
        };
        loadPresets();
        return () => { cancelled = true; };
    }, [user]);
    return (
        <PresetsContext.Provider value={{ sit, stand, mode, savePresets }}>
            {children}
        </PresetsContext.Provider>
    );
}
export function usePresets() {
    return useContext(PresetsContext);
}
