import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { getUserByEmail, login as apiLogin } from '../../src/services/api';
import type { User } from '../../src/types/user';
import { readSecureStore, resetSecureStore, secureStoreMock } from '../helpers/mockSecureStore';

jest.mock('expo-secure-store', () => require('../helpers/mockSecureStore').secureStoreMock);
jest.mock('../../src/services/api', () => ({
    ...jest.requireActual('../../src/services/api'),
    login: jest.fn(),
    getUserByEmail: jest.fn(),
}));

const apiLoginMock = apiLogin as jest.MockedFunction<typeof apiLogin>;
const getUserByEmailMock = getUserByEmail as jest.MockedFunction<typeof getUserByEmail>;

function makeUser(overrides: Partial<User> = {}): User {
    return {
        id: 'user-1',
        name: 'Anna',
        surname: 'Novak',
        email: 'anna@example.com',
        height: 170,
        sitPreset: 70,
        standPreset: 110,
        presetMode: 'sit',
        role: 'user',
        approval: 'approved',
        assignedDeskID: 'desk-1',
        ...overrides,
    };
}

const wrapper = ({ children }: { children: React.ReactNode }) => <AuthProvider>{children}</AuthProvider>;

async function renderAuth() {
    const hook = await renderHook(() => useAuth(), { wrapper });
    await waitFor(() => expect(hook.result.current.isLoading).toBe(false));
    return hook;
}

beforeEach(() => {
    resetSecureStore();
    apiLoginMock.mockReset();
    getUserByEmailMock.mockReset();
});

describe('AuthProvider: restoring a saved login on start', () => {
    it('restores the saved user', async () => {
        resetSecureStore({ token: 't', user: JSON.stringify(makeUser()) });

        const { result } = await renderAuth();

        expect(result.current.user).toEqual(makeUser());
    });

    it('stops loading and stays logged out when the saved user is not valid JSON', async () => {
        resetSecureStore({ token: 't', user: '{not json' });

        const { result } = await renderAuth();

        expect(result.current.user).toBeNull();
    });

    it('does not restore a saved admin and clears their token and user', async () => {
        resetSecureStore({ token: 't', user: JSON.stringify(makeUser({ role: 'admin' })) });

        const { result } = await renderAuth();

        expect(result.current.user).toBeNull();
        expect(readSecureStore('token')).toBeNull();
        expect(readSecureStore('user')).toBeNull();
    });
});

describe('AuthProvider: login', () => {
    it('stores the token, user and presets and sets the logged-in user', async () => {
        const user = makeUser();
        apiLoginMock.mockResolvedValue('jwt');
        getUserByEmailMock.mockResolvedValue(user);
        const { result } = await renderAuth();

        await act(() => result.current.login('anna@example.com', 'secret'));

        expect(readSecureStore('token')).toBe('jwt');
        expect(JSON.parse(readSecureStore('user')!)).toEqual(user);
        expect(JSON.parse(readSecureStore('presets')!)).toEqual({ sit: 70, stand: 110, mode: 'sit' });
        expect(result.current.user).toEqual(user);
    });

    it('rethrows a failed login and stores nothing', async () => {
        apiLoginMock.mockRejectedValue(new Error('Wrong email or password'));
        const { result } = await renderAuth();

        const promise = result.current.login('anna@example.com', 'wrong');

        await expect(promise).rejects.toThrow('Wrong email or password');
        expect(readSecureStore('token')).toBeNull();
        expect(result.current.user).toBeNull();
    });

    it('refuses an account that is still pending approval and removes the token', async () => {
        apiLoginMock.mockResolvedValue('jwt');
        getUserByEmailMock.mockResolvedValue(makeUser({ approval: 'pending' }));
        const { result } = await renderAuth();

        const promise = result.current.login('anna@example.com', 'secret');

        await expect(promise).rejects.toThrow(
            'Your account is waiting for admin approval. You can log in once it is approved.',
        );
        expect(readSecureStore('token')).toBeNull();
        expect(result.current.user).toBeNull();
    });
});

describe('AuthProvider: logout', () => {
    it('clears the token, user and presets and logs the user out', async () => {
        resetSecureStore({ token: 't', user: JSON.stringify(makeUser()), presets: '{"sit":70}' });
        const { result } = await renderAuth();

        await act(() => result.current.logout());

        expect(result.current.user).toBeNull();
        expect(readSecureStore('token')).toBeNull();
        expect(readSecureStore('user')).toBeNull();
        expect(readSecureStore('presets')).toBeNull();
    });

    it('rejects with the storage error when secure storage cannot be cleared', async () => {
        resetSecureStore({ token: 't', user: JSON.stringify(makeUser()) });
        const { result } = await renderAuth();
        secureStoreMock.deleteItemAsync.mockRejectedValue(new Error('Keychain locked'));

        const promise = result.current.logout();

        await expect(promise).rejects.toThrow('Keychain locked');
    });

    it('works when nobody is logged in', async () => {
        const { result } = await renderAuth();

        await act(() => result.current.logout());

        expect(result.current.user).toBeNull();
    });
});
