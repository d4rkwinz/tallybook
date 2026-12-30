import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

import { render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import { useLocalToday } from '../platform/useLocalToday';
import type { LocalDate } from '../shared/rules/localDate';
import { sourceFiles, storageImports } from '../testing/storageImports';
import App from './App';

jest.mock('expo-localization', () => ({ useLocales: jest.fn() }));
jest.mock('../platform/useLocalToday', () => ({ useLocalToday: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const repositoryRoot = join(__dirname, '..', '..');

function deviceLanguages(...codes: (string | null)[]): void {
  const locales = codes.map((languageCode) => ({ languageCode }) as Locale);
  jest.mocked(useLocales).mockReturnValue(locales as [Locale, ...Locale[]]);
}

function localMonth(year: number, month: number): void {
  jest.mocked(useLocalToday).mockReturnValue(`${year}-${String(month).padStart(2, '0')}-15` as LocalDate);
}

function expectVietnameseLedger(monthLabel: string): void {
  expect(screen.getByText(monthLabel)).toBeOnTheScreen();
  expect(screen.getByText('Đã chi')).toBeOnTheScreen();
  expect(screen.getByText('0 ₫')).toBeOnTheScreen();
  expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
  expect(screen.queryByText('Spent')).toBeNull();
  expect(screen.queryByText('No transactions.')).toBeNull();
}

function expectEnglishLedger(monthLabel: string): void {
  expect(screen.getByText(monthLabel)).toBeOnTheScreen();
  expect(screen.getByText('Spent')).toBeOnTheScreen();
  expect(screen.getByText('0 ₫')).toBeOnTheScreen();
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
    expectVietnameseLedger('Tháng 12, 2026');

    deviceLanguages('en');
    await view.rerender(<App />);
    expectEnglishLedger('December 2026');
  });

  it('shows the English Ledger for any other device language', async () => {
    deviceLanguages('fr');
    await render(<App />);
    expectEnglishLedger('December 2026');
  });

  it('shows the Vietnamese Ledger for the device list [fr-FR, vi-VN]', async () => {
    deviceLanguages('fr', 'vi');
    await render(<App />);
    expectVietnameseLedger('Tháng 12, 2026');
  });

  it('follows a device language change while it is open', async () => {
    deviceLanguages('en');
    const view = await render(<App />);
    expectEnglishLedger('December 2026');

    deviceLanguages('vi');
    await view.rerender(<App />);
    expectVietnameseLedger('Tháng 12, 2026');
  });

  it('shows the month of the local clock in each language', async () => {
    localMonth(2027, 5);
    deviceLanguages('vi');
    const view = await render(<App />);
    expectVietnameseLedger('Tháng 5, 2027');

    deviceLanguages('en');
    await view.rerender(<App />);
    expectEnglishLedger('May 2027');
  });

  it('opens no database and renders no control', async () => {
    // Storage code may exist in src/data, but nothing outside it imports src/data or a
    // database package, and index.ts imports none statically.
    const dataDirectory = join(repositoryRoot, 'src', 'data');
    const files = sourceFiles(join(repositoryRoot, 'src'));
    expect(files).toContain(join(repositoryRoot, 'src', 'app', 'App.tsx'));
    const indexFile = join(repositoryRoot, 'index.ts');
    const findings = [
      ...files.flatMap((file) => storageImports(file, readFileSync(file, 'utf8'), { dataDirectory })),
      ...storageImports(indexFile, readFileSync(indexFile, 'utf8'), { dataDirectory, staticOnly: true }),
    ];
    expect(findings.map(({ file, specifier }) => `${relative(repositoryRoot, file)} imports ${specifier}`)).toEqual([]);

    deviceLanguages('vi');
    await render(<App />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.root?.queryAll((node) => node.type === 'TextInput') ?? []).toHaveLength(0);
  });
});
