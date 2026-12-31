import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';
import { randomUUID } from 'node:crypto';

import type { DatabaseOpener } from '../data/openDatabase';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate, LocalMonth } from '../shared/rules/localDate';
import App from './App';

// The whole App on the real opener and repository over a node:sqlite file.
// Only the leaves are replaced: the clock, the device language, and a wrapper
// of the repository's month reads that can hold the reads of chosen months.
type MockGate = { promise: Promise<void>; release: () => void };
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-21' as LocalDate };
const mockDb = {
  dir: null as TempDir | null,
  opener: undefined as DatabaseOpener | undefined,
  /** Reads of these months wait for their gate. */
  readGates: new Map<string, MockGate>(),
};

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
  const crypto = jest.requireActual('node:crypto');
  return {
    ledgerDatabase: () => {
      if (!mockDb.opener) {
        const opener: DatabaseOpener = createDatabaseOpener(() => openNodeDriver(mockDb.dir!.file('tallybook.db')), {
          entries: {
            clock: () => mockClock.today,
            newId: () => crypto.randomUUID(),
            hash: async (text: string) => crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
          },
        });
        const held = async (month: string) => {
          const gate = mockDb.readGates.get(month);
          if (gate) await gate.promise;
        };
        mockDb.opener = {
          ...opener,
          repository: {
            ...opener.repository,
            listMonth: async (month: LocalMonth) => {
              await held(month);
              return opener.repository.listMonth(month);
            },
            monthTotals: async (month: LocalMonth) => {
              await held(month);
              return opener.repository.monthTotals(month);
            },
          },
        };
      }
      return mockDb.opener;
    },
  };
});

function gate(): MockGate {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

/** Lets the opener's queue (a held read has not entered it yet) and React settle. */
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

/** The title is shown and the month's reads have settled. */
async function shows(title: string): Promise<void> {
  await settle();
  expect(screen.getByText(title)).toBeOnTheScreen();
  expect(screen.queryByText('Đang đọc tháng…')).toBeNull();
}

async function save(localDate: string, description: string): Promise<void> {
  const { ledgerDatabase } = jest.requireMock<typeof import('../data/ledgerDatabase')>('../data/ledgerDatabase');
  const result = await ledgerDatabase().repository.createEntry({
    operationId: randomUUID(),
    kind: 'expense',
    amount: 45000,
    categoryCode: 'food',
    localDate: localDate as LocalDate,
    description,
  });
  expect(result.status).toBe('committed');
}

async function resetWorld(): Promise<void> {
  for (const held of mockDb.readGates.values()) held.release();
  mockDb.readGates.clear();
  const opener = mockDb.opener;
  mockDb.opener = undefined;
  globalThis.__tallybookEntryDraft = undefined;
  if (opener) await opener.close();
}

beforeEach(() => {
  mockDb.dir = makeTempDir();
  mockClock.today = '2027-05-21' as LocalDate;
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
  globalThis.__tallybookEntryDraft = undefined;
});

afterEach(async () => {
  await resetWorld();
  mockDb.dir?.remove();
});

describe('App month navigation', () => {
  it('walks back and forth and stops at the current month', async () => {
    const view = await render(<App />);
    await shows('Tháng 5, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 3, 2027');
    await fireEvent.press(next());
    await shows('Tháng 4, 2027');
    await fireEvent.press(next());
    await shows('Tháng 5, 2027');
    expect(next()).toBeDisabled();
    await fireEvent.press(next());
    await shows('Tháng 5, 2027');
    expect(next()).toBeDisabled();
    expect(previous()).toBeEnabled();
    await view.unmount();
  });

  it('returns to null on the current month and then follows midnight', async () => {
    const view = await render(<App />);
    await shows('Tháng 5, 2027');
    expect(backLink()).toBeNull();
    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    await fireEvent.press(backLink()!);
    await shows('Tháng 5, 2027');
    expect(backLink()).toBeNull();

    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    expect(backLink()).not.toBeNull();
    await fireEvent.press(next());
    await shows('Tháng 5, 2027');
    expect(backLink()).toBeNull();

    await act(() => mockClock.publish?.('2027-06-01' as LocalDate));
    await shows('Tháng 6, 2027');
    expect(screen.queryByText('Tháng 5, 2027')).toBeNull();
    await view.unmount();
  });

  it('counts two presses in one act as two months', async () => {
    const view = await render(<App />);
    await shows('Tháng 5, 2027');
    await act(() => {
      fireEvent.press(previous());
      fireEvent.press(previous());
    });
    await shows('Tháng 3, 2027');
    await act(() => {
      fireEvent.press(next());
      fireEvent.press(next());
    });
    await shows('Tháng 5, 2027');
    await view.unmount();
  });

  it('shows the month of the last press when reads settle out of order', async () => {
    for (const aprilFirst of [false, true]) {
      await resetWorld();
      mockDb.dir?.remove();
      mockDb.dir = makeTempDir();
      const view = await render(<App />);
      await shows('Tháng 5, 2027');
      await save('2027-04-10', 'Phở tháng tư');
      await save('2027-03-10', 'Phở tháng ba');
      const april = gate();
      const march = gate();
      mockDb.readGates.set('2027-04', april);
      mockDb.readGates.set('2027-03', march);

      await fireEvent.press(previous());
      await settle();
      expect(screen.getByText('Tháng 4, 2027')).toBeOnTheScreen();
      await fireEvent.press(previous());
      await settle();
      expect(screen.getByText('Tháng 3, 2027')).toBeOnTheScreen();

      const order = aprilFirst ? [april, march] : [march, april];
      for (const held of order) {
        held.release();
        await settle();
        expect(screen.queryByText('Phở tháng tư')).toBeNull();
        expect(screen.getByText('Tháng 3, 2027')).toBeOnTheScreen();
      }
      expect(screen.getByText('Phở tháng ba')).toBeOnTheScreen();
      expect(screen.queryByText('Phở tháng tư')).toBeNull();
      await view.unmount();
    }
  });

  it('walks across a year end', async () => {
    mockClock.today = '2027-02-10' as LocalDate;
    const view = await render(<App />);
    await shows('Tháng 2, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 1, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 12, 2026');
    await fireEvent.press(next());
    await shows('Tháng 1, 2027');
    await fireEvent.press(next());
    await shows('Tháng 2, 2027');
    expect(next()).toBeDisabled();
    await view.unmount();
  });

  it('disables Tháng trước on the first month', async () => {
    mockClock.today = '0001-02-10' as LocalDate;
    const view = await render(<App />);
    await shows('Tháng 2, 1');
    expect(previous()).toBeEnabled();
    await fireEvent.press(previous());
    await shows('Tháng 1, 1');
    expect(previous()).toBeDisabled();
    await expect(fireEvent.press(previous())).resolves.not.toThrow();
    await shows('Tháng 1, 1');
    expect(previous()).toBeDisabled();
    await view.unmount();
  });

  it('starts on the current month with Đã chi after a restart', async () => {
    const first = await render(<App />);
    await shows('Tháng 5, 2027');
    await fireEvent.press(previous());
    await shows('Tháng 4, 2027');
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã thu' }));
    expect(screen.getByRole('radio', { name: 'Đã thu' })).toBeChecked();
    await first.unmount();
    await resetWorld();

    const second = await render(<App />);
    await shows('Tháng 5, 2027');
    expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
    expect(backLink()).toBeNull();
    await second.unmount();
  });
});
