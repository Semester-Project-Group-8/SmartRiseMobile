import {
    createUser,
    getDeskById,
    login,
    reportProblem,
    setDeskHeight,
    updatePresets,
} from '../../src/services/api';
import { ApiError, request } from '../../src/services/request';

jest.mock('../../src/services/request', () => ({
    ...jest.requireActual('../../src/services/request'),
    request: jest.fn(),
}));

const mockRequest = request as jest.Mock;

beforeEach(() => {
    jest.clearAllMocks();
});

describe('login', () => {
    it('returns the token and removes spaces around the email', async () => {
        mockRequest.mockResolvedValue({ token: 'my-token' });

        const result = await login('  anna@example.com ', 'secret');

        expect(result).toBe('my-token');
        expect(mockRequest).toHaveBeenCalledWith('/api/login', {
            method: 'POST',
            body: JSON.stringify({ userMail: 'anna@example.com', password: 'secret' }),
        });
    });

    it('throws an error when the password is wrong', async () => {
        mockRequest.mockRejectedValue(new ApiError(401, 'Unauthorized'));

        await expect(login('anna@example.com', 'wrong')).rejects.toThrow('Wrong email or password');
    });

    it('throws an error when the account is not approved yet', async () => {
        mockRequest.mockRejectedValue(new ApiError(403, 'Request failed: 403'));

        await expect(login('anna@example.com', 'secret')).rejects.toThrow(
            'Your account is waiting for admin approval. You can log in once it is approved.'
        );
    });
});

describe('createUser', () => {
    const newUser = {
        name: 'Anna Novak',
        email: 'anna@example.com',
        passwordHash: 'secret',
        dateOfBirth: '1990-05-01',
        phone: '+420123456789',
        height: 170,
    };

    it('sends the new user to the server', async () => {
        mockRequest.mockResolvedValue({});

        await createUser(newUser);

        expect(mockRequest).toHaveBeenCalledWith('/users/employee', {
            method: 'POST',
            body: JSON.stringify(newUser),
        });
    });

    it('throws an error when the email already exists', async () => {
        mockRequest.mockRejectedValue(new ApiError(409, 'Email already exists'));

        await expect(createUser(newUser)).rejects.toThrow('Email already exists');
    });

    it('sends special characters in the name', async () => {
        mockRequest.mockResolvedValue({});
        const specialUser = { ...newUser, name: 'Žofie "Zo" Dvořáková' };

        await createUser(specialUser);

        expect(mockRequest).toHaveBeenCalledWith('/users/employee', {
            method: 'POST',
            body: JSON.stringify(specialUser),
        });
    });
});

describe('reportProblem', () => {
    it('sends the report and returns the created ticket', async () => {
        const ticket = { id: 't-1', title: 'Desk stuck' };
        mockRequest.mockResolvedValue(ticket);

        const result = await reportProblem('Desk stuck', 'It does not move', 'user-1', 'desk-1');

        expect(result).toEqual(ticket);
        expect(mockRequest).toHaveBeenCalledWith('/api/reports', {
            method: 'POST',
            body: JSON.stringify({
                title: 'Desk stuck',
                description_Text: 'It does not move',
                employeeId: 'user-1',
                deskId: 'desk-1',
            }),
        });
    });

    it('throws an error when the report is not accepted', async () => {
        mockRequest.mockRejectedValue(new ApiError(400, 'Title is required'));

        await expect(reportProblem('', '', 'user-1', 'desk-1')).rejects.toThrow('Title is required');
    });

    it('sends special characters in the description', async () => {
        mockRequest.mockResolvedValue({});
        const description = 'Line 1\nIt says "error" 🙁';

        await reportProblem('Desk stuck', description, 'user-1', 'desk-1');

        expect(mockRequest).toHaveBeenCalledWith('/api/reports', {
            method: 'POST',
            body: JSON.stringify({
                title: 'Desk stuck',
                description_Text: description,
                employeeId: 'user-1',
                deskId: 'desk-1',
            }),
        });
    });
});

describe('getDeskById', () => {
    const apiDesk = {
        id: 'desk-1',
        externalDeskId: 'ext-1',
        minor: 7,
        preferredHeight: 754,
        employeeId: 'user-1',
    };

    it('returns the desk with the height in cm', async () => {
        mockRequest.mockResolvedValue(apiDesk);

        const result = await getDeskById('desk-1');

        expect(mockRequest).toHaveBeenCalledWith('/api/desks/desk-1');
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

    it('throws an error when the desk does not exist', async () => {
        mockRequest.mockRejectedValue(new ApiError(404, 'Desk not found'));

        await expect(getDeskById('missing')).rejects.toThrow('Desk not found');
    });

    it('returns height 0 when the desk height is 0', async () => {
        mockRequest.mockResolvedValue({ ...apiDesk, preferredHeight: 0 });

        const result = await getDeskById('desk-1');

        expect(result.currentHeight).toBe(0);
    });
});

describe('setDeskHeight', () => {
    it('sends the height in mm', async () => {
        mockRequest.mockResolvedValue({ message: 'ok' });

        await setDeskHeight(72.5, 'ext-1');

        expect(mockRequest).toHaveBeenCalledWith('/api/desks/ext-1/height', {
            method: 'PATCH',
            body: JSON.stringify({ position_mm: 725 }),
        });
    });

    it('throws an error when the height is 29 (too low)', async () => {
        await expect(setDeskHeight(29, 'ext-1')).rejects.toThrow('Height must be between 30 and 150 cm.');
        expect(mockRequest).not.toHaveBeenCalled();
    });

    it('throws an error when the height is 151 (too high)', async () => {
        await expect(setDeskHeight(151, 'ext-1')).rejects.toThrow('Height must be between 30 and 150 cm.');
        expect(mockRequest).not.toHaveBeenCalled();
    });

    it('throws an error when the height is not a number', async () => {
        await expect(setDeskHeight(NaN, 'ext-1')).rejects.toThrow('Height must be between 30 and 150 cm.');
        expect(mockRequest).not.toHaveBeenCalled();
    });

    it('accepts the lowest height 30', async () => {
        mockRequest.mockResolvedValue({ message: 'ok' });

        await setDeskHeight(30, 'ext-1');

        expect(mockRequest).toHaveBeenCalledWith('/api/desks/ext-1/height', {
            method: 'PATCH',
            body: JSON.stringify({ position_mm: 300 }),
        });
    });

    it('accepts the highest height 150', async () => {
        mockRequest.mockResolvedValue({ message: 'ok' });

        await setDeskHeight(150, 'ext-1');

        expect(mockRequest).toHaveBeenCalledWith('/api/desks/ext-1/height', {
            method: 'PATCH',
            body: JSON.stringify({ position_mm: 1500 }),
        });
    });
});

describe('updatePresets', () => {
    it('sends the sit height first in sit mode', async () => {
        mockRequest.mockResolvedValue({ message: 'ok' });

        await updatePresets('user-1', 'sit', 70, 110);

        expect(mockRequest).toHaveBeenCalledWith('/users/user-1/presets', {
            method: 'PATCH',
            body: JSON.stringify({ presetValue: true, presetHeight: 700, secondHeight: 1100 }),
        });
    });

    it('sends the stand height first in stand mode', async () => {
        mockRequest.mockResolvedValue({ message: 'ok' });

        await updatePresets('user-1', 'stand', 70, 110);

        expect(mockRequest).toHaveBeenCalledWith('/users/user-1/presets', {
            method: 'PATCH',
            body: JSON.stringify({ presetValue: false, presetHeight: 1100, secondHeight: 700 }),
        });
    });

    it('throws an error when a height is too high', async () => {
        await expect(updatePresets('user-1', 'sit', 70, 151)).rejects.toThrow('Height must be between 30 and 150 cm.');
        expect(mockRequest).not.toHaveBeenCalled();
    });
});
