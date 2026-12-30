import { render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import { useLocalToday } from '../platform/useLocalToday';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

jest.mock('expo-localization', () => ({ useLocales: jest.fn() }));
jest.mock('../platform/useLocalToday', () => ({ useLocalToday: jest.fn() }));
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

function deviceLanguages(...codes: (string | null)[]): void {
  const locales = codes.map((languageCode) => ({ languageCode }) as Locale);
  jest.mocked(useLocales).mockReturnValue(locales as [Locale, ...Locale[]]);
}

function localMonth(year: number, month: number): void {
  jest.mocked(useLocalToday).mockReturnValue(`${year}-${String(month).padStart(2, '0')}-15` as LocalDate);
}

async function expectVietnameseLedger(monthLabel: string): Promise<void> {
  expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
  expect(screen.getByText(monthLabel)).toBeOnTheScreen();
  expect(screen.getByText('Đã chi')).toBeOnTheScreen();
  expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
  expect(screen.queryByText('Spent')).toBeNull();
  expect(screen.queryByText('No transactions.')).toBeNull();
}

async function expectEnglishLedger(monthLabel: string): Promise<void> {
  expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
  expect(screen.getByText(monthLabel)).toBeOnTheScreen();
  expect(screen.getByText('Spent')).toBeOnTheScreen();
  expect(screen.getByText('No transactions.')).toBeOnTheScreen();
  expect(screen.queryByText('Đã chi')).toBeNull();
  expect(screen.queryByText('Không có giao dịch.')).toBeNull();
}

beforeEach(() => {
  localMonth(2026, 12);
});

describe('App', () => {
  it('shows the empty Ledger in the device language', async () => {
    deviceLanguages('vi');
    const view = await render(<App />);
    await expectVietnameseLedger('Tháng 12, 2026');

    deviceLanguages('en');
    await view.rerender(<App />);
    await expectEnglishLedger('December 2026');
  });

  it('shows the English Ledger for any other device language', async () => {
    deviceLanguages('fr');
    await render(<App />);
    await expectEnglishLedger('December 2026');
  });

  it('shows the Vietnamese Ledger for the device list [fr-FR, vi-VN]', async () => {
    deviceLanguages('fr', 'vi');
    await render(<App />);
    await expectVietnameseLedger('Tháng 12, 2026');
  });

  it('follows a device language change while it is open', async () => {
    deviceLanguages('en');
    const view = await render(<App />);
    await expectEnglishLedger('December 2026');

    deviceLanguages('vi');
    await view.rerender(<App />);
    await expectVietnameseLedger('Tháng 12, 2026');
  });

  it('shows the month of the local clock in each language', async () => {
    localMonth(2027, 5);
    deviceLanguages('vi');
    const view = await render(<App />);
    await expectVietnameseLedger('Tháng 5, 2027');

    deviceLanguages('en');
    await view.rerender(<App />);
    await expectEnglishLedger('May 2027');
  });
});
