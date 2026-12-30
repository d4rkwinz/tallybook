import { render, screen } from '@testing-library/react-native';
import { getCalendars, useLocales, type Locale } from 'expo-localization';

import App from './App';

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
    // Not awaited: a test with fake timers may hold the driver's turns.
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

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
  jest.mocked(getCalendars).mockImplementation(() => {
    throw new Error('calendar read failed');
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('App with a failing zone source', () => {
  it('opens the Ledger when the zone reading fails on the first render', async () => {
    // Mid-month at noon UTC, so every zone gives December 2026.
    jest.setSystemTime(Date.UTC(2026, 11, 15, 12, 0, 0));

    const view = await render(<App />);

    expect(getCalendars).toHaveBeenCalled();
    expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();
    await view.unmount();
  });
});
