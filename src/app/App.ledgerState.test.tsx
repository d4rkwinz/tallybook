import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

let mockDir = '';
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-31' as LocalDate };
jest.mock('../data/sqlite/expoDriver', () => ({
  openExpoDriver: async (name: string) => {
    const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
    return openNodeDriver(jest.requireActual('node:path').join(mockDir, name));
  },
}));
jest.mock('../platform/operationId', () => ({ newOperationId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../platform/sha256', () => ({
  sha256Hex: async (text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('expo-localization', () => ({ useLocales: jest.fn(), getCalendars: () => [{ timeZone: 'Asia/Ho_Chi_Minh' }] }));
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

let tmp: TempDir;

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

beforeEach(() => {
  tmp = makeTempDir();
  mockDir = tmp.path;
  delete globalThis.__tallybookLedgerDatabase;
  mockClock.today = '2027-05-31' as LocalDate;
});

afterEach(async () => {
  await globalThis.__tallybookLedgerDatabase?.close();
  delete globalThis.__tallybookLedgerDatabase;
  tmp.remove();
});

describe('App ledger state', () => {
  it('follows local today while no month is chosen and keeps the chosen kind', async () => {
    deviceLanguage('vi');
    const view = await render(<App />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    const opener = globalThis.__tallybookLedgerDatabase!;
    const listMonth = jest.spyOn(opener.repository, 'listMonth');
    const monthTotals = jest.spyOn(opener.repository, 'monthTotals');

    await fireEvent.press(screen.getByRole('radio', { name: 'Đã thu' }));
    expect(screen.getByRole('radio', { name: 'Đã thu' })).toBeChecked();

    // A language change rerenders the App: the kind stays.
    deviceLanguage('en');
    await view.rerender(<App />);
    expect(screen.getByRole('radio', { name: 'Income' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Spent' })).not.toBeChecked();

    // Local midnight: the Ledger reads June and shows its label; the kind stays.
    await act(() => mockClock.publish?.('2027-06-01' as LocalDate));
    expect(screen.getByText('June 2027')).toBeOnTheScreen();
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(listMonth).toHaveBeenCalledWith('2027-06');
    expect(monthTotals).toHaveBeenCalledWith('2027-06');
    expect(screen.queryByText('May 2027')).toBeNull();
    expect(screen.getByRole('radio', { name: 'Income' })).toBeChecked();

    // A new App starts on Spent: the kind is not stored.
    await view.unmount();
    await render(<App />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Spent' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Income' })).not.toBeChecked();
  });
});
