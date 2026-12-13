import { PermissionsAndroid, Platform } from 'react-native';
import { requestBluetoothPermissions } from '../../src/services/bluetoothPermissions';

const { PERMISSIONS, RESULTS } = PermissionsAndroid;

function setPlatform(os: string, version: number) {
    Object.defineProperty(Platform, 'OS', { value: os, configurable: true });
    Object.defineProperty(Platform, 'Version', { value: version, configurable: true });
}

function allWith(status: string) {
    return async (permissions: string[]) =>
        Object.fromEntries(permissions.map((p) => [p, status])) as never;
}

let requestMultiple: jest.SpyInstance;
const originalOS = Platform.OS;
const originalVersion = Platform.Version;

beforeEach(() => {
    requestMultiple = jest.spyOn(PermissionsAndroid, 'requestMultiple');
});

afterEach(() => {
    jest.restoreAllMocks();
    setPlatform(originalOS, originalVersion as number);
});

describe('requestBluetoothPermissions', () => {
    it('on Android 13+ returns true when scan, connect, location and notifications are granted', async () => {
        setPlatform('android', 34);
        requestMultiple.mockImplementation(allWith(RESULTS.GRANTED));

        const granted = await requestBluetoothPermissions();

        expect(granted).toBe(true);
        expect(requestMultiple).toHaveBeenCalledWith([
            PERMISSIONS.BLUETOOTH_SCAN,
            PERMISSIONS.BLUETOOTH_CONNECT,
            PERMISSIONS.ACCESS_FINE_LOCATION,
            PERMISSIONS.POST_NOTIFICATIONS,
        ]);
    });

    it('returns false when one permission is denied', async () => {
        setPlatform('android', 34);
        requestMultiple.mockResolvedValue({
            [PERMISSIONS.BLUETOOTH_SCAN]: RESULTS.GRANTED,
            [PERMISSIONS.BLUETOOTH_CONNECT]: RESULTS.DENIED,
            [PERMISSIONS.ACCESS_FINE_LOCATION]: RESULTS.GRANTED,
            [PERMISSIONS.POST_NOTIFICATIONS]: RESULTS.GRANTED,
        } as never);

        const granted = await requestBluetoothPermissions();

        expect(granted).toBe(false);
    });

    it('returns true on iOS without asking for Android permissions', async () => {
        setPlatform('ios', 17);

        const granted = await requestBluetoothPermissions();

        expect(granted).toBe(true);
        expect(requestMultiple).not.toHaveBeenCalled();
    });
});
