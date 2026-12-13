import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { PresetsProvider, usePresets } from '../../src/context/PresetsContext';
import { useAuth } from '../../src/context/AuthContext';
import { getUserById } from '../../src/services/api';
import type { User } from '../../src/types/user';
import { readSecureStore, resetSecureStore, secureStoreMock } from '../helpers/mockSecureStore';

jest.mock('expo-secure-store', () => require('../helpers/mockSecureStore').secureStoreMock);
jest.mock('../../src/context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../src/services/api', () => ({ getUserById: jest.fn() }));

const useAuthMock = useAuth as jest.MockedFunction<typeof useAuth>;
const getUserByIdMock = getUserById as jest.MockedFunction<typeof getUserById>;

const DEFAULTS = { sit: 70, stand: 100, mode: 'stand' };

function makeUser(overrides: Partial<User> = {}): User {
    return {
        id: 'user-1',
        name: 'Anna',
        surname: 'Novak',
        height: 170,
        sitPreset: 72,
        standPreset: 112,
        presetMode: 'sit',
        role: 'user',
        approval: 'approved',
        assignedDeskID: 'desk-1',
        ...overrides,
    };
}

const wrapper = ({ children }: { children: React.ReactNode }) => <PresetsProvider>{children}</PresetsProvider>;

async function renderPresets() {
    const hook = await renderHook(() => usePresets(), { wrapper });
    await waitFor(() => expect(secureStoreMock.getItemAsync).toHaveBeenCalledWith('presets'));
    return hook;
}

function current(result: { current: ReturnType<typeof usePresets> }) {
    const { sit, stand, mode } = result.current;
    return { sit, stand, mode };
}

beforeEach(() => {
    resetSecureStore();
    getUserByIdMock.mockReset();
    useAuthMock.mockReturnValue({ user: makeUser(), login: jest.fn(), logout: jest.fn(), isLoading: false });
    jest.spyOn(console, 'warn').mockImplementation(() => { });
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('PresetsProvider: loading saved presets', () => {
    it('loads the presets saved in secure storage', async () => {
        resetSecureStore({ presets: JSON.stringify({ sit: 65, stand: 115, mode: 'sit' }) });

        const { result } = await renderPresets();

        await waitFor(() => expect(current(result)).toEqual({ sit: 65, stand: 115, mode: 'sit' }));
    });

    it('keeps the defaults when the saved presets are not valid JSON', async () => {
        resetSecureStore({ presets: '{broken' });

        const { result } = await renderPresets();

        expect(current(result)).toEqual(DEFAULTS);
    });

    it('uses the defaults when nothing is saved', async () => {
        const { result } = await renderPresets();

        expect(current(result)).toEqual(DEFAULTS);
    });
});

describe('PresetsProvider: savePresets', () => {
    it('saves the presets to secure storage and updates the state', async () => {
        const { result } = await renderPresets();

        await act(() => result.current.savePresets(68, 118, 'sit'));

        expect(JSON.parse(readSecureStore('presets')!)).toEqual({ sit: 68, stand: 118, mode: 'sit' });
        expect(current(result)).toEqual({ sit: 68, stand: 118, mode: 'sit' });
    });

    it('rejects and keeps the old presets when secure storage fails', async () => {
        const { result } = await renderPresets();
        secureStoreMock.setItemAsync.mockRejectedValue(new Error('Keychain locked'));

        const promise = result.current.savePresets(68, 118, 'sit');

        await expect(promise).rejects.toThrow('Keychain locked');
        expect(current(result)).toEqual(DEFAULTS);
    });

    it('saves boundary values as given, without validating them', async () => {
        const { result } = await renderPresets();

        await act(() => result.current.savePresets(0, 0, 'stand'));

        expect(current(result)).toEqual({ sit: 0, stand: 0, mode: 'stand' });
    });
});

describe('PresetsProvider: refreshPresets', () => {
    it('fetches the user\'s presets from the server, saves them and updates the state', async () => {
        getUserByIdMock.mockResolvedValue(makeUser({ sitPreset: 72, standPreset: 112, presetMode: 'sit' }));
        const { result } = await renderPresets();

        await act(() => result.current.refreshPresets());

        expect(getUserByIdMock).toHaveBeenCalledWith('user-1');
        expect(JSON.parse(readSecureStore('presets')!)).toEqual({ sit: 72, stand: 112, mode: 'sit' });
        expect(current(result)).toEqual({ sit: 72, stand: 112, mode: 'sit' });
    });

    it('logs a warning and keeps the current presets when the request fails', async () => {
        getUserByIdMock.mockRejectedValue(new Error('Offline'));
        const { result } = await renderPresets();

        await act(() => result.current.refreshPresets());

        expect(console.warn).toHaveBeenCalledWith('Could not refresh presets:', 'Offline');
        expect(current(result)).toEqual(DEFAULTS);
    });

    it('keeps the current presets when the user has no desk', async () => {
        getUserByIdMock.mockResolvedValue(makeUser({ sitPreset: null, standPreset: null, presetMode: null }));
        const { result } = await renderPresets();

        await act(() => result.current.refreshPresets());

        expect(secureStoreMock.setItemAsync).not.toHaveBeenCalled();
        expect(current(result)).toEqual(DEFAULTS);
    });
});
