import { act, renderHook, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthProvider, useAuth } from '../../src/context/AuthContext';
import { getUserByEmail, login } from '../../src/services/api';

jest.mock('expo-secure-store', () => ({
    getItemAsync: jest.fn(),
    setItemAsync: jest.fn(),
    deleteItemAsync: jest.fn(),
}));
jest.mock('../../src/services/api', () => ({
    ...jest.requireActual('../../src/services/api'),
    login: jest.fn(),
    getUserByEmail: jest.fn(),
}));

const mockGetItem = SecureStore.getItemAsync as jest.Mock;
const mockSetItem = SecureStore.setItemAsync as jest.Mock;
const mockDeleteItem = SecureStore.deleteItemAsync as jest.Mock;
const mockLogin = login as jest.Mock;
const mockGetUserByEmail = getUserByEmail as jest.Mock;

const user = {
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
};

beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
    mockDeleteItem.mockResolvedValue(undefined);
    console.warn = jest.fn();
});

describe('restoring a saved login', () => {
    it('restores the saved user', async () => {
        mockGetItem.mockResolvedValueOnce('my-token');
        mockGetItem.mockResolvedValueOnce(JSON.stringify(user));

        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.user).toEqual(user);
    });

    it('stays logged out when the saved user is not valid JSON', async () => {
        mockGetItem.mockResolvedValueOnce('my-token');
        mockGetItem.mockResolvedValueOnce('{not json');

        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.user).toBeNull();
    });

    it('does not restore an admin and deletes the saved login', async () => {
        const admin = { ...user, role: 'admin' };
        mockGetItem.mockResolvedValueOnce('my-token');
        mockGetItem.mockResolvedValueOnce(JSON.stringify(admin));

        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        expect(result.current.user).toBeNull();
        expect(mockDeleteItem).toHaveBeenCalledWith('token');
        expect(mockDeleteItem).toHaveBeenCalledWith('user');
    });
});

describe('login', () => {
    it('saves the login and sets the user', async () => {
        mockLogin.mockResolvedValue('my-token');
        mockGetUserByEmail.mockResolvedValue(user);
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(() => result.current.login('anna@example.com', 'secret'));

        expect(result.current.user).toEqual(user);
        expect(mockSetItem).toHaveBeenCalledWith('token', 'my-token');
        expect(mockSetItem).toHaveBeenCalledWith('user', JSON.stringify(user));
        expect(mockSetItem).toHaveBeenCalledWith('presets', JSON.stringify({ sit: 70, stand: 110, mode: 'sit' }));
    });

    it('throws an error and saves nothing when the password is wrong', async () => {
        mockLogin.mockRejectedValue(new Error('Wrong email or password'));
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await expect(result.current.login('anna@example.com', 'wrong')).rejects.toThrow('Wrong email or password');
        expect(result.current.user).toBeNull();
        expect(mockSetItem).not.toHaveBeenCalled();
    });

    it('does not log in a user who is waiting for approval', async () => {
        mockLogin.mockResolvedValue('my-token');
        mockGetUserByEmail.mockResolvedValue({ ...user, approval: 'pending' });
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await expect(result.current.login('anna@example.com', 'secret')).rejects.toThrow(
            'Your account is waiting for admin approval. You can log in once it is approved.'
        );
        expect(result.current.user).toBeNull();
        expect(mockDeleteItem).toHaveBeenCalledWith('token');
    });
});

describe('logout', () => {
    it('deletes the saved data and logs the user out', async () => {
        mockGetItem.mockResolvedValueOnce('my-token');
        mockGetItem.mockResolvedValueOnce(JSON.stringify(user));
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.user).toEqual(user));

        await act(() => result.current.logout());

        expect(result.current.user).toBeNull();
        expect(mockDeleteItem).toHaveBeenCalledWith('token');
        expect(mockDeleteItem).toHaveBeenCalledWith('user');
        expect(mockDeleteItem).toHaveBeenCalledWith('presets');
    });

    it('throws an error when the saved data cannot be deleted', async () => {
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));
        mockDeleteItem.mockRejectedValueOnce(new Error('Storage error'));

        await expect(result.current.logout()).rejects.toThrow('Storage error');
    });

    it('works when nobody is logged in', async () => {
        const { result } = await renderHook(() => useAuth(), { wrapper: AuthProvider });
        await waitFor(() => expect(result.current.isLoading).toBe(false));

        await act(() => result.current.logout());

        expect(result.current.user).toBeNull();
    });
});
