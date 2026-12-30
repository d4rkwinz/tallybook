import { act, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = {
  today: '2026-12-31' as LocalDate,
};

jest.mock('expo-localization', () => ({ useLocales: jest.fn() }));
jest.mock('../platform/useLocalToday', () => {
  const { useState } = jest.requireActual<typeof import('react')>('react');
  return {
    useLocalToday: () => {
      const [today, setToday] = useState(mockClock.today);
      mockClock.publish = setToday;
      return today;
    },
  };
});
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

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

describe('App month', () => {
  it('updates the shown month when local today moves to the next month', async () => {
    const cases = [
      ['vi', 'Tháng 12, 2026', 'Tháng 1, 2027'],
      ['en', 'December 2026', 'January 2027'],
    ] as const;

    for (const [language, before, after] of cases) {
      deviceLanguage(language);
      mockClock.today = '2026-12-31' as LocalDate;
      const view = await render(<App />);
      expect(screen.getByText(before)).toBeOnTheScreen();

      await act(() => {
        mockClock.publish?.('2027-01-01' as LocalDate);
      });

      expect(screen.getByText(after)).toBeOnTheScreen();
      expect(screen.queryByText(before)).toBeNull();
      expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
      await view.unmount();
    }
  });
});
