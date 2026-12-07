import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { usePresets } from '../context/PresetsContext';

export function useAutoRefreshPresets() {
    const { refreshPresets } = usePresets();
    useFocusEffect(
        useCallback(() => {
            refreshPresets();                               
            const timer = setInterval(refreshPresets, 10000); 
            return () => clearInterval(timer);              
        }, [refreshPresets])
    );
}