import { renderHook } from '@testing-library/react-native';
import { useAutoRefreshPresets } from '../../src/hooks/useAutoRefreshPresets';
import { usePresets } from '../../src/context/PresetsContext';

jest.mock('@react-navigation/native', () => ({
    useFocusEffect: jest.requireActual('react').useEffect,
}));
jest.mock('../../src/context/PresetsContext', () => ({ usePresets: jest.fn() }));

const mockUsePresets = usePresets as jest.Mock;
const mockRefresh = jest.fn();

beforeEach(() => {
    jest.clearAllMocks();
    jest.useFakeTimers();
    mockUsePresets.mockReturnValue({ refreshPresets: mockRefresh });
});

afterEach(() => {
    jest.useRealTimers();
});

describe('useAutoRefreshPresets', () => {
    it('refreshes at the start and then every 10 seconds', async () => {
        await renderHook(() => useAutoRefreshPresets());

        jest.advanceTimersByTime(30000);

        expect(mockRefresh).toHaveBeenCalledTimes(4);
    });

    it('stops refreshing when the screen is closed', async () => {
        const { unmount } = await renderHook(() => useAutoRefreshPresets());

        await unmount();
        jest.advanceTimersByTime(60000);

        expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    it('does not refresh again before 10 seconds have passed', async () => {
        await renderHook(() => useAutoRefreshPresets());

        jest.advanceTimersByTime(9999);

        expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
});
