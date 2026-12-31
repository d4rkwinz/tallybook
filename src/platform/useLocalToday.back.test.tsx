import { act, renderHook } from '@testing-library/react-native';
import { getCalendars } from 'expo-localization';
import { AppState, type AppStateStatus } from 'react-native';

import { useLocalToday } from './useLocalToday';

// Only the zone source and AppState are replaced; today.ts and clock.ts are real.
jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), useLocales: jest.fn() }));

let appStateListeners: ((state: AppStateStatus) => void)[];

async function appState(state: AppStateStatus): Promise<void> {
  await act(() => {
    for (const listener of appStateListeners) listener(state);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(getCalendars).mockReturnValue([{ calendar: 'gregory', timeZone: 'Asia/Ho_Chi_Minh', uses24hourClock: true, firstWeekday: 2 }] as unknown as ReturnType<typeof getCalendars>);
  appStateListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') appStateListeners.push(listener as (state: AppStateStatus) => void);
    return { remove: jest.fn() };
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useLocalToday moved back', () => {
  it('publishes an earlier date on return to the foreground', async () => {
    // 2027-01-01 00:10 in Ho Chi Minh City (UTC+7).
    jest.setSystemTime(Date.UTC(2026, 11, 31, 17, 10, 0));
    const { result, unmount } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2027-01-01');

    await appState('background');
    expect(result.current).toBe('2027-01-01');

    // 2026-12-31 23:55 there; no timer runs before the foreground event.
    jest.setSystemTime(Date.UTC(2026, 11, 31, 16, 55, 0));
    await appState('active');
    expect(result.current).toBe('2026-12-31');

    await unmount();
  });
});
