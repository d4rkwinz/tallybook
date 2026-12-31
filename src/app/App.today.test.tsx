import { act, render, screen } from '@testing-library/react-native';
import { getCalendars, useLocales, type Locale } from 'expo-localization';
import { AppState, type AppStateStatus } from 'react-native';

import App from './App';

// useLocalToday, today.ts and clock.ts are real. Replaced: expo-localization
// (zone source and language), the database opener, the safe-area mock, the
// system clock and AppState.addEventListener.
jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), useLocales: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
// A ready opener on an empty node:sqlite file stands in for the device's.
jest.mock('../data/ledgerDatabase', () => {
  const { createDatabaseOpener } = jest.requireActual('../data/openDatabase');
  const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
  const { makeTempDir } = jest.requireActual('../data/testing/tempDir');
  const dir = makeTempDir();
  let opener: { close(): Promise<void> } | undefined;
  globalThis.afterAll(() => {
    void opener?.close();
    dir.remove();
  });
  return {
    ledgerDatabase: () =>
      (opener ??= createDatabaseOpener(() => openNodeDriver(dir.file('tallybook.db')), {
        entries: { clock: () => '2026-12-15', newId: () => 'unused', hash: async () => 'unused' },
      })),
  };
});

let appStateListeners: ((state: AppStateStatus) => void)[];

async function appState(state: AppStateStatus): Promise<void> {
  await act(() => {
    for (const listener of appStateListeners) listener(state);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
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

describe('App today', () => {
  it(
    'follows a date moved forward and back over a month end on the real hook',
    async () => {
      // 2026-12-31 23:50 in Ho Chi Minh City (UTC+7).
      jest.setSystemTime(Date.UTC(2026, 11, 31, 16, 50, 0));
      const view = await render(<App />);
      expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();

      await appState('background');
      jest.setSystemTime(Date.UTC(2026, 11, 31, 17, 10, 0)); // 2027-01-01 00:10
      await appState('active');
      expect(screen.getByText('Tháng 1, 2027')).toBeOnTheScreen();
      expect(screen.queryByText('Tháng 12, 2026')).toBeNull();

      await appState('background');
      jest.setSystemTime(Date.UTC(2026, 11, 31, 16, 55, 0)); // 2026-12-31 23:55
      await appState('active');
      expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();
      expect(screen.queryByText('Tháng 1, 2027')).toBeNull();

      await view.unmount();
    },
    20_000,
  );
});
