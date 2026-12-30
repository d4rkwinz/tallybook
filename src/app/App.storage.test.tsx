import { render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import { openExpoDriver } from '../data/sqlite/expoDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import { useLocalToday } from '../platform/useLocalToday';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

// Only the leaves are replaced: the driver opens a node:sqlite file, so the
// real ledgerDatabase() and opener run. ledgerDatabase is wrapped to record
// where it is called from.
let mockDir = '';
const mockCallers: string[] = [];
jest.mock('../data/sqlite/expoDriver', () => ({
  openExpoDriver: jest.fn(async (name: string) => {
    const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
    return openNodeDriver(jest.requireActual('node:path').join(mockDir, name));
  }),
}));
jest.mock('../data/ledgerDatabase', () => {
  const actual = jest.requireActual('../data/ledgerDatabase');
  return {
    ...actual,
    ledgerDatabase: () => {
      mockCallers.push(new Error().stack?.split('\n')[2] ?? '');
      return actual.ledgerDatabase();
    },
  };
});
jest.mock('../platform/operationId', () => ({ newOperationId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../platform/sha256', () => ({
  sha256Hex: async (text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('expo-localization', () => ({ useLocales: jest.fn(), getCalendars: () => [{ timeZone: 'Asia/Ho_Chi_Minh' }] }));
jest.mock('../platform/useLocalToday', () => ({ useLocalToday: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

let tmp: TempDir;

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

beforeEach(() => {
  tmp = makeTempDir();
  mockDir = tmp.path;
  delete globalThis.__tallybookLedgerDatabase;
  jest.mocked(useLocalToday).mockReturnValue('2026-12-15' as LocalDate);
});

afterEach(async () => {
  await globalThis.__tallybookLedgerDatabase?.close();
  delete globalThis.__tallybookLedgerDatabase;
  tmp.remove();
});

describe('App storage', () => {
  it('opens the ledger database once at the composition root', async () => {
    deviceLanguage('vi');
    const view = await render(<App />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    await view.rerender(<App />);
    deviceLanguage('en');
    await view.rerender(<App />);
    expect(await screen.findByText('Spent')).toBeOnTheScreen();

    expect(jest.mocked(openExpoDriver)).toHaveBeenCalledTimes(1);
    expect(jest.mocked(openExpoDriver)).toHaveBeenCalledWith('tallybook.db');
    expect(mockCallers.length).toBeGreaterThanOrEqual(1);
    for (const caller of mockCallers) {
      expect(caller).toContain('ledgerStorage');
    }
  });
});
