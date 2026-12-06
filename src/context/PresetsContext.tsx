import { createContext, useContext, useState, useEffect } from "react";
import * as SecureStore from 'expo-secure-store';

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
export function PresetsProvider({ children }: { children: React.ReactNode }) {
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
        const loadPresets = async () => {
            const saved = await SecureStore.getItemAsync("presets");
            if (saved) {
                const parsed = JSON.parse(saved);
                setSit(parsed.sit);
                setStand(parsed.stand);
                if (parsed.mode) setMode(parsed.mode);
            }
        };
        loadPresets();
    }, []);
    return (
        <PresetsContext.Provider value={{ sit, stand, mode, savePresets }}>
            {children}
        </PresetsContext.Provider>
    );
}
export function usePresets() {
    return useContext(PresetsContext);
}
