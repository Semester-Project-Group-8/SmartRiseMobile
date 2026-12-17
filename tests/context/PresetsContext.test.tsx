import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { PresetsProvider, usePresets } from '../../src/context/PresetsContext';
import { useAuth } from '../../src/context/AuthContext';
import { getUserById } from '../../src/services/api';

jest.mock('expo-secure-store', () => ({
    getItemAsync: jest.fn(),
    setItemAsync: jest.fn(),
}));
jest.mock('../../src/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/services/api', () => ({ getUserById: jest.fn() }));

const mockGetItem = SecureStore.getItemAsync as jest.Mock;
const mockSetItem = SecureStore.setItemAsync as jest.Mock;
const mockUseAuth = useAuth as jest.Mock;
const mockGetUserById = getUserById as jest.Mock;

const user = { id: 'user-1' };

beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
    mockUseAuth.mockReturnValue({ user: user });
    console.warn = jest.fn();
});

describe('loading saved presets', () => {
    it('loads the saved presets', async () => {
        mockGetItem.mockResolvedValue(JSON.stringify({ sit: 65, stand: 115, mode: 'sit' }));

        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await waitFor(() => expect(result.current.sit).toBe(65));
        expect(result.current.stand).toBe(115);
        expect(result.current.mode).toBe('sit');
    });

    it('uses the default presets when the saved presets are not valid JSON', async () => {
        mockGetItem.mockResolvedValue('{not json');

        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await waitFor(() => expect(console.warn).toHaveBeenCalled());
        expect(result.current.sit).toBe(70);
        expect(result.current.stand).toBe(100);
        expect(result.current.mode).toBe('stand');
    });

    it('uses the default presets when nothing is saved', async () => {
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        expect(mockGetItem).toHaveBeenCalledWith('presets');
        expect(result.current.sit).toBe(70);
        expect(result.current.stand).toBe(100);
        expect(result.current.mode).toBe('stand');
    });
});

describe('savePresets', () => {
    it('saves the new presets', async () => {
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await act(() => result.current.savePresets(68, 118, 'sit'));

        expect(mockSetItem).toHaveBeenCalledWith('presets', JSON.stringify({ sit: 68, stand: 118, mode: 'sit' }));
        expect(result.current.sit).toBe(68);
        expect(result.current.stand).toBe(118);
        expect(result.current.mode).toBe('sit');
    });

    it('throws an error and keeps the old presets when saving fails', async () => {
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });
        mockSetItem.mockRejectedValueOnce(new Error('Storage error'));

        await expect(result.current.savePresets(68, 118, 'sit')).rejects.toThrow('Storage error');
        expect(result.current.sit).toBe(70);
        expect(result.current.stand).toBe(100);
        expect(result.current.mode).toBe('stand');
    });

    it('saves zero values', async () => {
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await act(() => result.current.savePresets(0, 0, 'stand'));

        expect(result.current.sit).toBe(0);
        expect(result.current.stand).toBe(0);
        expect(result.current.mode).toBe('stand');
    });
});

describe('refreshPresets', () => {
    it('gets the presets from the server and saves them', async () => {
        mockGetUserById.mockResolvedValue({ sitPreset: 72, standPreset: 112, presetMode: 'sit' });
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await act(() => result.current.refreshPresets());

        expect(mockGetUserById).toHaveBeenCalledWith('user-1');
        expect(mockSetItem).toHaveBeenCalledWith('presets', JSON.stringify({ sit: 72, stand: 112, mode: 'sit' }));
        expect(result.current.sit).toBe(72);
        expect(result.current.stand).toBe(112);
        expect(result.current.mode).toBe('sit');
    });

    it('keeps the old presets when the server request fails', async () => {
        mockGetUserById.mockRejectedValue(new Error('Offline'));
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await act(() => result.current.refreshPresets());

        expect(console.warn).toHaveBeenCalledWith('Could not refresh presets:', 'Offline');
        expect(result.current.sit).toBe(70);
        expect(result.current.stand).toBe(100);
        expect(result.current.mode).toBe('stand');
    });

    it('keeps the old presets when the user has no desk', async () => {
        mockGetUserById.mockResolvedValue({ sitPreset: null, standPreset: null, presetMode: null });
        const { result } = await renderHook(() => usePresets(), { wrapper: PresetsProvider });

        await act(() => result.current.refreshPresets());

        expect(mockSetItem).not.toHaveBeenCalled();
        expect(result.current.sit).toBe(70);
        expect(result.current.stand).toBe(100);
        expect(result.current.mode).toBe('stand');
    });
});
