import { request } from '../../src/services/request';
import { resetSecureStore } from '../helpers/mockSecureStore';

jest.mock('expo-secure-store', () => require('../helpers/mockSecureStore').secureStoreMock);
jest.mock('../../src/services/config', () => ({ API_URL: 'https://api.test' }));

const fetchMock = jest.fn();

function response(status: number, body = ''): Response {
    return {
        ok: status >= 200 && status < 300,
        status,
        text: async () => body,
    } as unknown as Response;
}

beforeEach(() => {
    resetSecureStore();
    fetchMock.mockReset();
    globalThis.fetch = fetchMock;
    jest.spyOn(console, 'warn').mockImplementation(() => { });
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('request', () => {
    it('sends the stored token and returns the parsed JSON body', async () => {
        resetSecureStore({ token: 'abc123' });
        fetchMock.mockResolvedValue(response(200, '{"id":"1"}'));

        const result = await request('/users/1');

        expect(fetchMock).toHaveBeenCalledWith('https://api.test/users/1', {
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer abc123' },
        });
        expect(result).toEqual({ id: '1' });
    });

    it('throws an error with the server message when the response is not ok', async () => {
        fetchMock.mockResolvedValue(response(403, '{"message":"Account pending"}'));

        const promise = request('/api/login');

        await expect(promise).rejects.toMatchObject({ status: 403, message: 'Account pending' });
    });

    it('throws a "can\'t reach the server" error with status 0 when offline', async () => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        const promise = request('/users');

        await expect(promise).rejects.toMatchObject({
            status: 0,
            message: "Can't reach the server at https://api.test. Check your Wi-Fi and that the backend is running.",
        });
    });

    it('returns undefined when a successful response has an empty body', async () => {
        fetchMock.mockResolvedValue(response(204, ''));

        const result = await request('/api/desks/1/assignment', { method: 'DELETE' });

        expect(result).toBeUndefined();
    });
});
