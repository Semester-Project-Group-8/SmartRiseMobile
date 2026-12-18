import * as SecureStore from 'expo-secure-store';
import { request } from '../../src/services/request';

jest.mock('expo-secure-store', () => ({ getItemAsync: jest.fn() }));
jest.mock('../../src/services/config', () => ({ API_URL: 'https://api.test' }));

const mockGetItem = SecureStore.getItemAsync as jest.Mock;
const mockFetch = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();
    mockGetItem.mockResolvedValue(null);
    globalThis.fetch = mockFetch;
    console.warn = jest.fn();
});

describe('request', () => {
    it('sends the saved token and returns the data', async () => {
        mockGetItem.mockResolvedValue('my-token');
        mockFetch.mockResolvedValue({ ok: true, status: 200, text: async () => '{"id":"1"}' });

        const result = await request('/users/1');

        expect(result).toEqual({ id: '1' });
        expect(mockFetch).toHaveBeenCalledWith('https://api.test/users/1', {
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer my-token' },
        });
    });

    it('throws the error message from the server', async () => {
        mockFetch.mockResolvedValue({ ok: false, status: 403, text: async () => '{"message":"Account pending"}' });

        await expect(request('/api/login')).rejects.toMatchObject({
            status: 403,
            message: 'Account pending',
        });
    });

    it('throws an error when the server cannot be reached', async () => {
        mockFetch.mockRejectedValue(new Error('Network request failed'));

        await expect(request('/users')).rejects.toMatchObject({
            status: 0,
            message: "Can't reach the server at https://api.test. Check your Wi-Fi and that the backend is running.",
        });
    });

    it('returns undefined when the response is empty', async () => {
        mockFetch.mockResolvedValue({ ok: true, status: 204, text: async () => '' });

        const result = await request('/api/desks/1/assignment', { method: 'DELETE' });

        expect(result).toBeUndefined();
    });
});
