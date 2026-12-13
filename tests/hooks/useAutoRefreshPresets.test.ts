import { renderHook } from '@testing-library/react-native';
import { useAutoRefreshPresets } from '../../src/hooks/useAutoRefreshPresets';
import { usePresets } from '../../src/context/PresetsContext';

jest.mock('@react-navigation/native', () => {
    const { useEffect } = jest.requireActual('react');
    return { useFocusEffect: (effect: () => () => void) => useEffect(effect, [effect]) };
});
jest.mock('../../src/context/PresetsContext', () => ({ usePresets: jest.fn() }));

const usePresetsMock = usePresets as jest.MockedFunction<typeof usePresets>;

function givenRefresh(refreshPresets: () => Promise<void>) {
    usePresetsMock.mockReturnValue({
        sit: 70,
        stand: 100,
        mode: 'stand',
        savePresets: jest.fn(),
        refreshPresets,
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    usePresetsMock.mockReset();
});

afterEach(() => {
    jest.useRealTimers();
});

describe('useAutoRefreshPresets', () => {
    it('refreshes on focus and then every 10 seconds', async () => {
        const refresh = jest.fn().mockResolvedValue(undefined);
        givenRefresh(refresh);
        await renderHook(() => useAutoRefreshPresets());

        jest.advanceTimersByTime(30_000);

        expect(refresh).toHaveBeenCalledTimes(4);
    });

    it('stops refreshing after the screen loses focus', async () => {
        const refresh = jest.fn().mockResolvedValue(undefined);
        givenRefresh(refresh);
        const { unmount } = await renderHook(() => useAutoRefreshPresets());

        await unmount();
        jest.advanceTimersByTime(60_000);

        expect(refresh).toHaveBeenCalledTimes(1);
    });

    it('does not refresh a second time before 10 seconds have passed', async () => {
        const refresh = jest.fn().mockResolvedValue(undefined);
        givenRefresh(refresh);
        await renderHook(() => useAutoRefreshPresets());

        jest.advanceTimersByTime(9_999);

        expect(refresh).toHaveBeenCalledTimes(1);
    });
});
