import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { deviceTimeZone } from './locale';
import { useLocalToday } from './useLocalToday';

jest.mock('./locale', () => ({ deviceTimeZone: jest.fn() }));

const HO_CHI_MINH = 'Asia/Ho_Chi_Minh';
const KIRITIMATI = 'Pacific/Kiritimati';
const DAY = 24 * 60 * 60 * 1000;

let appStateListeners: ((state: AppStateStatus) => void)[];
let removeSubscription: jest.Mock;

function hoChiMinhTime(year: number, month: number, day: number, hours: number, minutes: number, seconds = 0): number {
  return Date.UTC(year, month - 1, day, hours - 7, minutes, seconds);
}

async function advance(milliseconds: number): Promise<void> {
  await act(() => {
    jest.advanceTimersByTime(milliseconds);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(deviceTimeZone).mockReturnValue(HO_CHI_MINH);
  appStateListeners = [];
  removeSubscription = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') {
      appStateListeners.push(listener as (state: AppStateStatus) => void);
    }
    return { remove: removeSubscription };
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useLocalToday', () => {
  it('refreshes today when the app returns to the foreground', async () => {
    jest.setSystemTime(hoChiMinhTime(2027, 5, 21, 12, 0, 10));
    const { result } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2027-05-21');

    jest.setSystemTime(hoChiMinhTime(2027, 5, 22, 12, 0, 10));
    await act(() => {
      for (const listener of appStateListeners) {
        listener('background');
      }
    });
    expect(result.current).toBe('2027-05-21');

    await act(() => {
      for (const listener of appStateListeners) {
        listener('active');
      }
    });
    expect(result.current).toBe('2027-05-22');
  });

  it('refreshes today at local midnight while open', async () => {
    jest.setSystemTime(hoChiMinhTime(2026, 12, 31, 23, 59, 30));
    const { result } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2026-12-31');

    await advance(29_000);
    expect(new Date(Date.now()).toISOString()).toBe('2026-12-31T16:59:59.000Z');
    expect(result.current).toBe('2026-12-31');

    await advance(2_000);
    expect(result.current).toBe('2027-01-01');
  });

  it('follows a clock or zone change within a minute while open', async () => {
    jest.setSystemTime(hoChiMinhTime(2027, 5, 21, 20, 0, 20));
    const { result } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2027-05-21');

    jest.setSystemTime(Date.now() + DAY);
    await advance(60_000);
    expect(result.current).toBe('2027-05-22');

    jest.setSystemTime(Date.now() - DAY);
    await advance(60_000);
    expect(result.current).toBe('2027-05-21');

    jest.mocked(deviceTimeZone).mockReturnValue(KIRITIMATI);
    await advance(60_000);
    expect(result.current).toBe('2027-05-22');

    jest.mocked(deviceTimeZone).mockReturnValue(HO_CHI_MINH);
    await advance(60_000);
    expect(result.current).toBe('2027-05-21');
  });

  it('removes its listener and timer on unmount', async () => {
    jest.setSystemTime(hoChiMinhTime(2027, 5, 21, 12, 0, 10));
    const { unmount } = await renderHook(() => useLocalToday());
    expect(appStateListeners).toHaveLength(1);
    expect(jest.getTimerCount()).toBeGreaterThan(0);
    await advance(120_000);

    await unmount();
    jest.runOnlyPendingTimers();

    expect(removeSubscription).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('reads today again when its effect starts, after a midnight that passed during the first render', async () => {
    jest.setSystemTime(hoChiMinhTime(2026, 12, 31, 23, 59, 59));
    jest.mocked(deviceTimeZone).mockImplementationOnce(() => {
      jest.setSystemTime(hoChiMinhTime(2027, 1, 1, 0, 0, 0) + 500);
      return HO_CHI_MINH;
    });

    const { result } = await renderHook(() => useLocalToday());

    expect(jest.mocked(deviceTimeZone).mock.calls.length).toBeGreaterThanOrEqual(2);
    expect(result.current).toBe('2027-01-01');
  });

  it('keeps the minute timer running after a reading fails', async () => {
    jest.setSystemTime(hoChiMinhTime(2027, 5, 21, 12, 0, 10));
    const { result } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2027-05-21');

    jest.mocked(deviceTimeZone).mockImplementationOnce(() => {
      throw new Error('zone read failed');
    });
    await expect(advance(60_000)).rejects.toThrow('zone read failed');

    jest.setSystemTime(Date.now() + 2 * DAY);
    await advance(60_000);
    expect(result.current).toBe('2027-05-23');
  });
});
