import { PermissionsAndroid, Platform } from 'react-native';
import { requestBluetoothPermissions } from '../../src/services/bluetoothPermissions';

jest.mock('react-native', () => ({
    Platform: { OS: 'android', Version: 34 },
    PermissionsAndroid: {
        PERMISSIONS: {
            BLUETOOTH_SCAN: 'scan',
            BLUETOOTH_CONNECT: 'connect',
            ACCESS_FINE_LOCATION: 'location',
            POST_NOTIFICATIONS: 'notifications',
        },
        RESULTS: { GRANTED: 'granted', DENIED: 'denied' },
        requestMultiple: jest.fn(),
    },
}));

const mockRequestMultiple = PermissionsAndroid.requestMultiple as jest.Mock;

beforeEach(() => {
    jest.clearAllMocks();
    Platform.OS = 'android';
});

describe('requestBluetoothPermissions', () => {
    it('returns true when all permissions are granted', async () => {
        mockRequestMultiple.mockResolvedValue({
            scan: 'granted',
            connect: 'granted',
            location: 'granted',
            notifications: 'granted',
        });

        const result = await requestBluetoothPermissions();

        expect(result).toBe(true);
        expect(mockRequestMultiple).toHaveBeenCalledWith(['scan', 'connect', 'location', 'notifications']);
    });

    it('returns false when one permission is denied', async () => {
        mockRequestMultiple.mockResolvedValue({
            scan: 'granted',
            connect: 'denied',
            location: 'granted',
            notifications: 'granted',
        });

        const result = await requestBluetoothPermissions();

        expect(result).toBe(false);
    });

    it('returns true on iOS without asking for permissions', async () => {
        Platform.OS = 'ios';

        const result = await requestBluetoothPermissions();

        expect(result).toBe(true);
        expect(mockRequestMultiple).not.toHaveBeenCalled();
    });
});
