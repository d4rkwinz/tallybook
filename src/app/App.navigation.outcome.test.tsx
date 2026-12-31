import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

// The whole App on the real opener and repository over a node:sqlite file,
// with saves made through the form. Only the leaves are replaced: the driver
// (with faults and a held COMMIT), the clock and the device language. The
// rendered today (useLocalToday) moves only when the test publishes it, while
// readToday() returns mockClock.today at each call.
type MockGate = { promise: Promise<void>; release: () => void };
type MockDriver = import('../data/sqlite/driver').SqlDriver;
type MockFaultFactory = FaultFactory;
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-21' as LocalDate };
const mockDb = {
  dir: null as TempDir | null,
  opener: undefined as DatabaseOpener | undefined,
  factory: undefined as FaultFactory | undefined,
  commitGate: null as MockGate | null,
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
jest.mock('../platform/operationId', () => ({
  newOperationId: () => jest.requireActual('node:crypto').randomUUID(),
}));
jest.mock('../data/ledgerDatabase', () => {
  const { createDatabaseOpener } = jest.requireActual('../data/openDatabase');
  const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
  const { createFaultFactory } = jest.requireActual('../data/testing/faultDriver');
  const crypto = jest.requireActual('node:crypto');
  /** Holds each COMMIT while a gate is set, then runs it. */
  const holdCommit = (inner: MockDriver): MockDriver => ({
    exec: async (sql) => {
      const gate = /^\s*COMMIT/i.test(sql) ? mockDb.commitGate : null;
      if (gate) await gate.promise;
      return inner.exec(sql);
    },
    run: (sql, params) => inner.run(sql, params),
    get: (sql, params) => inner.get(sql, params),
    all: (sql, params) => inner.all(sql, params),
    inTransaction: () => inner.inTransaction(),
    close: () => inner.close(),
  });
  return {
    ledgerDatabase: () => {
      if (!mockDb.opener) {
        const file = mockDb.dir!.file('tallybook.db');
        const factory: MockFaultFactory = createFaultFactory(async () => holdCommit(await openNodeDriver(file)));
        mockDb.factory = factory;
        mockDb.opener = createDatabaseOpener(() => factory.open(), {
          entries: {
            clock: () => mockClock.today,
            newId: () => crypto.randomUUID(),
            hash: async (text: string) => crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
          },
        });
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

/** The current driver of the opener, for faults. */
const driver = () => mockDb.factory!.drivers[mockDb.factory!.drivers.length - 1]!;
const draft = () => globalThis.__tallybookEntryDraft!.getState();

/** Lets the opener's queue (awaited only while no COMMIT is held), the store and React settle. */
const settle = async (times = 3) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      if (!mockDb.commitGate) await mockDb.opener?.settled();
      await new Promise((resolve) => setImmediate(resolve));
    });
  }
};

const ledgerRows = () =>
  screen
    .queryAllByTestId(/^transaction-row-/)
    .filter((node) => !String(node.props.testID).endsWith('-badge'))
    .map((node) => String(node.props.accessibilityLabel));

const ROW = 'Ăn uống, Chi 45.000 ₫';
const tab = (name: string) => screen.getByRole('tab', { name });
const pressAdd = () => fireEvent.press(tab('Ghi giao dịch'));
const pressLedger = () => fireEvent.press(tab('Sổ'));
const amountField = () => screen.getByLabelText('Số tiền (₫)');
const saveButton = () => screen.getByRole('button', { name: 'Lưu' });
const previous = () => screen.getByRole('button', { name: 'Tháng trước' });
const backLink = () => screen.queryByRole('button', { name: 'Về tháng hiện tại' });
const notice = () => screen.queryByTestId('shell-notice');

/** Local today moves, and the App hears it, as useLocalToday does at midnight. */
async function moveToday(today: string): Promise<void> {
  mockClock.today = today as LocalDate;
  await act(async () => mockClock.publish?.(mockClock.today));
}

/** Types 45.000 on the form and presses Save, with the COMMIT held when `hold` is set. */
async function saveExpense(hold = false): Promise<void> {
  await pressAdd();
  await fireEvent.changeText(amountField(), '45.000');
  if (hold) mockDb.commitGate = gate();
  await fireEvent.press(saveButton());
  await settle();
}

async function releaseCommit(): Promise<void> {
  mockDb.commitGate?.release();
  mockDb.commitGate = null;
  await settle(5);
}

/** The rendered tree as text, in tree order, without the list's header and empty props. */
function treeText(): string {
  return JSON.stringify(screen.toJSON(), (key, value) => (key === 'ListHeaderComponent' || key === 'ListEmptyComponent' ? undefined : value));
}

function expectAbove(first: string, second: string): void {
  const tree = treeText();
  const firstAt = tree.indexOf(first);
  expect(firstAt).toBeGreaterThanOrEqual(0);
  expect(tree.indexOf(second)).toBeGreaterThan(firstAt);
}

const BACK_LINK = '"accessibilityLabel":"Về tháng hiện tại"';

async function resetWorld(): Promise<void> {
  mockDb.commitGate?.release();
  mockDb.commitGate = null;
  const opener = mockDb.opener;
  mockDb.opener = undefined;
  mockDb.factory = undefined;
  globalThis.__tallybookEntryDraft = undefined;
  if (opener) await opener.close();
}

async function freshWorld(): Promise<void> {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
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

describe('App month navigation and saves', () => {
  it('a save of today made on a past month ends on the current month', async () => {
    const view = await render(<App />);
    await settle();
    await fireEvent.press(previous());
    await settle();
    expect(screen.getByText('Tháng 4, 2027')).toBeOnTheScreen();
    await saveExpense();
    await settle(5);
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expect(ledgerRows()).toEqual([ROW]);
    expect(notice()).toHaveTextContent('Đã lưu.');
    expect(backLink()).toBeNull();
    await view.unmount();
  });

  it('a late save moves the Ledger to its month', async () => {
    const view = await render(<App />);
    await settle();
    await saveExpense(true);
    await pressLedger();
    await settle();
    expect(draft().left).toBe(true);
    await fireEvent.press(previous());
    await settle();
    await fireEvent.press(previous());
    await settle();
    expect(screen.getByText('Tháng 3, 2027')).toBeOnTheScreen();
    await releaseCommit();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expect(ledgerRows()).toEqual([ROW]);
    expect(notice()).toHaveTextContent('Đã lưu.');
    await view.unmount();
  });

  it('takes the current month from readToday when it applies an outcome', async () => {
    mockClock.today = '2027-05-31' as LocalDate;
    const view = await render(<App />);
    await settle();
    await saveExpense(true);
    // readToday() moves to June; the rendered today is still 2027-05-31.
    mockClock.today = '2027-06-01' as LocalDate;
    await releaseCommit();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    await moveToday('2027-06-01');
    await settle();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expect(ledgerRows()).toEqual([ROW]);
    expect(notice()).toHaveTextContent('Đã lưu.');
    expect(backLink()).not.toBeNull();
    await view.unmount();
  });

  it('clears the saved notice only on a later month change', async () => {
    const view = await render(<App />);
    await settle();
    await fireEvent.press(previous());
    await settle();
    await saveExpense();
    await settle(5);
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expect(notice()).toHaveTextContent('Đã lưu.');
    // More renders after the one in which the outcome set the month.
    await act(async () => undefined);
    await settle(5);
    expect(notice()).toHaveTextContent('Đã lưu.');
    await fireEvent.press(previous());
    await settle();
    expect(screen.getByText('Tháng 4, 2027')).toBeOnTheScreen();
    expect(notice()).toBeNull();
    await view.unmount();
  });

  it('orders the banners above the Ledger', async () => {
    // A held save left while April is shown: its banner is above the return link.
    {
      const view = await render(<App />);
      await settle();
      await fireEvent.press(previous());
      await settle();
      await saveExpense(true);
      await pressLedger();
      await settle();
      expect(screen.getByText('Tháng 4, 2027')).toBeOnTheScreen();
      expect(screen.getByTestId('shell-banner')).toBeOnTheScreen();
      expect(backLink()).not.toBeNull();
      expectAbove('"testID":"shell-banner"', BACK_LINK);
      await releaseCommit();
      await view.unmount();
    }

    // A retry past midnight commits into May while today is June: "Đã lưu." is above the return link.
    await freshWorld();
    mockClock.today = '2027-05-31' as LocalDate;
    {
      const view = await render(<App />);
      await settle();
      await pressAdd();
      await fireEvent.changeText(amountField(), '45.000');
      driver().failOn(/^INSERT INTO entry/i, 'before', 1);
      await fireEvent.press(saveButton());
      await settle();
      expect(draft().phase).toBe('retryable');
      await moveToday('2027-06-01');
      await fireEvent.press(screen.getAllByRole('button', { name: 'Thử lại' })[0]!);
      await settle(5);
      expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
      expect(notice()).toHaveTextContent('Đã lưu.');
      expect(backLink()).not.toBeNull();
      expectAbove('"testID":"shell-notice"', BACK_LINK);
      await view.unmount();
    }
  });
});
