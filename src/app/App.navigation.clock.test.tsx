import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

// The whole App on the real opener over a node:sqlite file, with a clock the
// test moves: local today across midnight and back.
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-31' as LocalDate };
const mockDb = { dir: null as TempDir | null, opener: undefined as DatabaseOpener | undefined };

jest.mock('expo-localization', () => ({
  useLocales: jest.fn(),
  getCalendars: () => [{ timeZone: 'Asia/Ho_Chi_Minh' }],
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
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
jest.mock('../platform/today', () => ({ readToday: () => mockClock.today }));
jest.mock('../data/ledgerDatabase', () => {
  const { createDatabaseOpener } = jest.requireActual('../data/openDatabase');
  const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
  return {
    ledgerDatabase: () =>
      (mockDb.opener ??= createDatabaseOpener(() => openNodeDriver(mockDb.dir!.file('tallybook.db')), {
        entries: { clock: () => mockClock.today, newId: () => 'unused', hash: async () => 'unused' },
      })),
  };
});

const settle = async (times = 3) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      await mockDb.opener?.settled();
      await new Promise((resolve) => setImmediate(resolve));
    });
  }
};

const previous = () => screen.getByRole('button', { name: 'Tháng trước' });
const next = () => screen.getByRole('button', { name: 'Tháng sau' });
const backLink = () => screen.queryByRole('button', { name: 'Về tháng hiện tại' });

async function shows(title: string): Promise<void> {
  await settle();
  expect(screen.getByText(title)).toBeOnTheScreen();
  expect(screen.queryByText('Đang đọc tháng…')).toBeNull();
}

async function moveToday(today: string): Promise<void> {
  mockClock.today = today as LocalDate;
  await act(() => mockClock.publish?.(today as LocalDate));
}

beforeEach(() => {
  mockDb.dir = makeTempDir();
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
  globalThis.__tallybookEntryDraft = undefined;
});

afterEach(async () => {
  const opener = mockDb.opener;
  mockDb.opener = undefined;
  globalThis.__tallybookEntryDraft = undefined;
  if (opener) await opener.close();
  mockDb.dir?.remove();
});

describe('App month navigation and the clock', () => {
  it('keeps a past month across midnight', async () => {
    mockClock.today = '2027-05-31' as LocalDate;
    const view = await render(<App />);
    await shows('Tháng 5, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    await moveToday('2027-06-01');
    await shows('Tháng 4, 2027');
    expect(next()).toBeEnabled();
    await fireEvent.press(next());
    await shows('Tháng 5, 2027');
    expect(next()).toBeEnabled();
    await fireEvent.press(next());
    await shows('Tháng 6, 2027');
    expect(next()).toBeDisabled();
    await view.unmount();
  });

  it('never shows a month after today and follows today again', async () => {
    mockClock.today = '2027-05-01' as LocalDate;
    const view = await render(<App />);
    await shows('Tháng 5, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    await moveToday('2027-03-31');
    await shows('Tháng 3, 2027');
    expect(screen.queryByText('Tháng 4, 2027')).toBeNull();
    expect(next()).toBeDisabled();
    expect(backLink()).toBeNull();
    await moveToday('2027-05-01');
    await shows('Tháng 5, 2027');
    expect(backLink()).toBeNull();
    await view.unmount();
  });
});
