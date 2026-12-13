import {
    createUser,
    getDeskById,
    login,
    reportProblem,
    setDeskHeight,
    updatePresets,
} from '../../src/services/api';
import { ApiError, request } from '../../src/services/request';
import type { ApiCreateEmployeeRequest, ApiDesk, ApiTicket } from '../../src/types/api';

jest.mock('../../src/services/request', () => ({
    ...jest.requireActual('../../src/services/request'),
    request: jest.fn(),
}));
jest.mock('expo-secure-store', () => require('../helpers/mockSecureStore').secureStoreMock);

const requestMock = request as jest.MockedFunction<typeof request>;

const HEIGHT_ERROR = 'Height must be between 30 and 150 cm.';

function sentBody() {
    return JSON.parse(requestMock.mock.calls[0][1]!.body as string);
}

beforeEach(() => {
    requestMock.mockReset();
});

describe('login', () => {
    it('returns the token and sends the trimmed email', async () => {
        requestMock.mockResolvedValue({ token: 'jwt-token' });

        const token = await login('  anna@example.com ', 'secret');

        expect(token).toBe('jwt-token');
        expect(sentBody()).toEqual({ userMail: 'anna@example.com', password: 'secret' });
    });

    it('throws "Wrong email or password" when the credentials are wrong', async () => {
        requestMock.mockRejectedValue(new ApiError(401, 'Unauthorized'));

        const promise = login('anna@example.com', 'wrong');

        await expect(promise).rejects.toThrow('Wrong email or password');
    });

    it('throws the waiting-for-approval message for an unapproved account', async () => {
        requestMock.mockRejectedValue(new ApiError(403, 'Request failed: 403'));

        const promise = login('anna@example.com', 'secret');

        await expect(promise).rejects.toThrow(
            'Your account is waiting for admin approval. You can log in once it is approved.',
        );
    });
});

describe('createUser', () => {
    const newEmployee: ApiCreateEmployeeRequest = {
        name: 'Anna Novak',
        email: 'anna@example.com',
        passwordHash: 'secret',
        dateOfBirth: '1990-05-01',
        phone: '+420123456789',
        height: 170,
    };

    it('posts the new employee to /users/employee', async () => {
        requestMock.mockResolvedValue({});

        await createUser(newEmployee);

        expect(requestMock).toHaveBeenCalledWith('/users/employee', expect.objectContaining({ method: 'POST' }));
        expect(sentBody()).toEqual(newEmployee);
    });

    it('propagates the error when the email is already taken', async () => {
        requestMock.mockRejectedValue(new ApiError(409, 'Email already exists'));

        const promise = createUser(newEmployee);

        await expect(promise).rejects.toThrow('Email already exists');
    });

    it('sends special characters in the name unchanged', async () => {
        requestMock.mockResolvedValue({});

        await createUser({ ...newEmployee, name: 'Žofie "Zo" Dvořáková' });

        expect(sentBody().name).toBe('Žofie "Zo" Dvořáková');
    });
});

describe('reportProblem', () => {
    const ticket: ApiTicket = {
        id: 't-1',
        title: 'Desk stuck',
        description_Text: 'It does not move',
        reportTime: '2026-12-13T10:00:00Z',
        employeeId: 'user-1',
        deskId: 'desk-1',
    };

    it('posts the report and returns the created ticket', async () => {
        requestMock.mockResolvedValue(ticket);

        const result = await reportProblem('Desk stuck', 'It does not move', 'user-1', 'desk-1');

        expect(requestMock).toHaveBeenCalledWith('/api/reports', expect.objectContaining({ method: 'POST' }));
        expect(sentBody()).toEqual({
            title: 'Desk stuck',
            description_Text: 'It does not move',
            employeeId: 'user-1',
            deskId: 'desk-1',
        });
        expect(result).toEqual(ticket);
    });

    it('propagates the error when the report is rejected', async () => {
        requestMock.mockRejectedValue(new ApiError(400, 'Title is required'));

        const promise = reportProblem('', '', 'user-1', 'desk-1');

        await expect(promise).rejects.toThrow('Title is required');
    });

    it('keeps quotes, newlines and emoji in the description intact', async () => {
        requestMock.mockResolvedValue(ticket);
        const description = 'Line 1\nIt says "error" 🙁';

        await reportProblem('Desk stuck', description, 'user-1', 'desk-1');

        expect(sentBody().description_Text).toBe(description);
    });
});

describe('getDeskById', () => {
    const desk: ApiDesk = {
        id: 'desk-1',
        externalDeskId: 'ext-1',
        minor: 7,
        preferredHeight: 754,
        secondHeight: 1100,
        companyHeight: 750,
        employeeId: 'user-1',
        departmentId: 'dep-1',
    };

    it('returns the desk with its height converted from mm to cm', async () => {
        requestMock.mockResolvedValue(desk);

        const result = await getDeskById('desk-1');

        expect(requestMock).toHaveBeenCalledWith('/api/desks/desk-1');
        expect(result).toEqual({
            id: 'desk-1',
            externalDeskId: 'ext-1',
            deskNum: 7,
            currentHeight: 75,
            isConnected: false,
            assignedUserID: 'user-1',
            picoID: '',
        });
    });

    it('propagates the error when the desk does not exist', async () => {
        requestMock.mockRejectedValue(new ApiError(404, 'Desk not found'));

        const promise = getDeskById('missing');

        await expect(promise).rejects.toThrow('Desk not found');
    });

    it('returns a height of 0 cm for a desk at 0 mm', async () => {
        requestMock.mockResolvedValue({ ...desk, preferredHeight: 0 });

        const result = await getDeskById('desk-1');

        expect(result.currentHeight).toBe(0);
    });
});

describe('setDeskHeight', () => {
    it('sends the height in mm to the desk\'s height endpoint', async () => {
        requestMock.mockResolvedValue({ message: 'ok' });

        await setDeskHeight(72.5, 'ext-1');

        expect(requestMock).toHaveBeenCalledWith('/api/desks/ext-1/height', expect.objectContaining({ method: 'PATCH' }));
        expect(sentBody()).toEqual({ position_mm: 725 });
    });

    it.each([29, 151])('rejects height %p without calling the server', async (height) => {
        const promise = setDeskHeight(height, 'ext-1');

        await expect(promise).rejects.toThrow(HEIGHT_ERROR);
        expect(requestMock).not.toHaveBeenCalled();
    });

    it('rejects a height that is not a number', async () => {
        const promise = setDeskHeight(NaN, 'ext-1');

        await expect(promise).rejects.toThrow(HEIGHT_ERROR);
        expect(requestMock).not.toHaveBeenCalled();
    });

    it.each([30, 150])('accepts the boundary height %p', async (height) => {
        requestMock.mockResolvedValue({ message: 'ok' });

        await setDeskHeight(height, 'ext-1');

        expect(sentBody()).toEqual({ position_mm: height * 10 });
    });
});

describe('updatePresets', () => {
    it('in sit mode sends the sit height as preferred and the stand height as second, in mm', async () => {
        requestMock.mockResolvedValue({ message: 'ok' });

        await updatePresets('user-1', 'sit', 70, 110);

        expect(requestMock).toHaveBeenCalledWith('/users/user-1/presets', expect.objectContaining({ method: 'PATCH' }));
        expect(sentBody()).toEqual({ presetValue: true, presetHeight: 700, secondHeight: 1100 });
    });

    it('rejects an out-of-range height without calling the server', async () => {
        const promise = updatePresets('user-1', 'sit', 70, 151);

        await expect(promise).rejects.toThrow(HEIGHT_ERROR);
        expect(requestMock).not.toHaveBeenCalled();
    });

    it('in stand mode sends the stand height as preferred', async () => {
        requestMock.mockResolvedValue({ message: 'ok' });

        await updatePresets('user-1', 'stand', 70, 110);

        expect(sentBody()).toEqual({ presetValue: false, presetHeight: 1100, secondHeight: 700 });
    });
});
