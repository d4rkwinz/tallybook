import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import App from './App';

// The whole App on the real opener and repository over a node:sqlite file.
// Only the leaves are replaced: the driver (with faults and a held COMMIT or
// open), the clock, the ID source of the draft and the device language.
type MockGate = { promise: Promise<void>; release: () => void };
type MockDriver = import('../data/sqlite/driver').SqlDriver;
type MockFaultFactory = FaultFactory;
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-21' as LocalDate };
const mockIds = { next: [] as string[], made: 0 };
const mockDb = {
  dir: null as TempDir | null,
  opener: undefined as DatabaseOpener | undefined,
  factory: undefined as FaultFactory | undefined,
  commitGate: null as MockGate | null,
  /** The statements that commitGate holds; COMMIT unless a test holds another one. */
  holdPattern: /^\s*COMMIT/i,
  openGate: null as MockGate | null,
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
  newOperationId: () => {
    mockIds.made += 1;
    return mockIds.next.shift() ?? jest.requireActual('node:crypto').randomUUID();
  },
}));
jest.mock('../data/ledgerDatabase', () => {
  const { createDatabaseOpener } = jest.requireActual('../data/openDatabase');
  const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
  const { createFaultFactory } = jest.requireActual('../data/testing/faultDriver');
  const crypto = jest.requireActual('node:crypto');
  /** Holds each COMMIT (or each statement of holdPattern) while a gate is set, then runs it. */
  const holdCommit = (inner: MockDriver): MockDriver => ({
    exec: async (sql) => {
      const gate = mockDb.holdPattern.test(sql) ? mockDb.commitGate : null;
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
        mockDb.opener = createDatabaseOpener(
          async () => {
            const gate = mockDb.openGate;
            if (gate) await gate.promise;
            return factory.open();
          },
          {
            entries: {
              clock: () => mockClock.today,
              newId: () => crypto.randomUUID(),
              hash: async (text: string) => crypto.createHash('sha256').update(text, 'utf8').digest('hex'),
            },
          },
        );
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

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

/** The rows on disk, read on a connection of their own. */
function storedRows(): { kind: string; amount: number; localDate: string; description: string }[] {
  const db = openNodeDatabase(mockDb.dir!.file('tallybook.db'));
  try {
    return db.prepare('SELECT kind, amount, localDate, description FROM entry ORDER BY seq').all() as never;
  } finally {
    db.close();
  }
}

/** The current driver of the opener, for faults. */
const driver = () => mockDb.factory!.drivers[mockDb.factory!.drivers.length - 1]!;
const draft = () => globalThis.__tallybookEntryDraft!.getState();
const flush = () => act(async () => undefined);
/**
 * Lets the opener's queue, the store and React settle. The queue is awaited
 * only while no gate holds it; a held queue gets a few turns instead.
 */
const settle = async (times = 3) => {
  for (let i = 0; i < times; i += 1) {
    await act(async () => {
      if (!mockDb.commitGate && !mockDb.openGate) await mockDb.opener?.settled();
      await new Promise((resolve) => setImmediate(resolve));
    });
  }
};

const ledgerRows = () =>
  screen
    .queryAllByTestId(/^transaction-row-/)
    .filter((node) => !String(node.props.testID).endsWith('-badge'))
    .map((node) => String(node.props.accessibilityLabel));

const tab = (name: string) => screen.getByRole('tab', { name });
const pressAdd = () => fireEvent.press(tab('Ghi giao dịch'));
const pressLedger = () => fireEvent.press(tab('Sổ'));
const amountField = () => screen.getByLabelText('Số tiền (₫)');
const noteField = () => screen.getByLabelText('Ghi chú');
const saveButton = () => screen.getByRole('button', { name: 'Lưu' });
const tryAgainButtons = () => screen.queryAllByRole('button', { name: 'Thử lại' });

async function resetWorld() {
  mockDb.commitGate?.release();
  mockDb.openGate?.release();
  mockDb.commitGate = null;
  mockDb.openGate = null;
  mockDb.holdPattern = /^\s*COMMIT/i;
  const opener = mockDb.opener;
  mockDb.opener = undefined;
  mockDb.factory = undefined;
  globalThis.__tallybookEntryDraft = undefined;
  if (opener) await opener.close();
}

beforeEach(() => {
  mockDb.dir = makeTempDir();
  mockClock.today = '2027-05-21' as LocalDate;
  mockIds.next = [];
  mockIds.made = 0;
  deviceLanguage('vi');
  globalThis.__tallybookEntryDraft = undefined;
});

afterEach(async () => {
  jest.useRealTimers();
  await resetWorld();
  mockDb.dir?.remove();
});

async function freshWorld() {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
}

/** Moves local today and tells the App, as useLocalToday does at midnight. */
async function midnight(today: string) {
  mockClock.today = today as LocalDate;
  await act(async () => mockClock.publish?.(mockClock.today));
}

const shownDate = () => screen.getByTestId('entry-date');

describe('App today on the form', () => {
  it(
    'the shown date follows today until an edit and a retry keeps its month',
    async () => {
      // An untouched form opened at 2027-05-31 shows 2027-06-01 after midnight.
      mockClock.today = '2027-05-31' as LocalDate;
      {
        const view = await render(<App />);
        await settle();
        await pressAdd();
        expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 31 tháng 5');
        await midnight('2027-06-01');
        expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 1 tháng 6');
        await view.unmount();
      }

      // Typed before midnight: still 2027-05-31; Save sends 2027-05-31, the date the form shows,
      // and shows May 2027 with the row, Saved and Back to the current month.
      await freshWorld();
      mockClock.today = '2027-05-31' as LocalDate;
      {
        const view = await render(<App />);
        await settle();
        const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        await midnight('2027-06-01');
        expect(shownDate()).toHaveTextContent('Ngày: Hôm qua, 31 tháng 5');
        mockDb.commitGate = gate();
        await fireEvent.press(saveButton());
        await settle(10);
        expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-05-31']);
        expect(shownDate()).toHaveTextContent('Ngày: Hôm qua, 31 tháng 5');
        mockDb.commitGate.release();
        mockDb.commitGate = null;
        await settle();
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-31', description: '' }]);
        expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
        expect(ledgerRows()).toEqual(['Ăn uống, Chi 45.000 ₫']);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(screen.getByRole('button', { name: 'Về tháng hiện tại' })).toBeOnTheScreen();
        await view.unmount();
      }

      // Typed on 2027-06-01, then local today moves back to 2027-05-31 before Save: nothing is
      // stored, the form says the date has not come yet and shows 2027-05-31; the next Save sends it.
      await freshWorld();
      mockClock.today = '2027-06-01' as LocalDate;
      {
        const view = await render(<App />);
        await settle();
        const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        await midnight('2027-05-31');
        expect(shownDate()).toHaveTextContent('Ngày: 1 tháng 6');
        await fireEvent.press(saveButton());
        await settle();
        expect(create).not.toHaveBeenCalled();
        expect(storedRows()).toEqual([]);
        expect(screen.getByText('Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay.')).toBeOnTheScreen();
        expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 31 tháng 5');
        await fireEvent.press(saveButton());
        await settle();
        expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-05-31']);
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-31', description: '' }]);
        await view.unmount();
      }

      // Saved on 2027-05-31 into a storage error and retried after midnight: it keeps its date
      // and shows May 2027 with Saved and Back to the current month, which shows June 2027.
      await freshWorld();
      mockClock.today = '2027-05-31' as LocalDate;
      {
        const view = await render(<App />);
        await settle();
        const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        driver().failOn(/^INSERT INTO entry/i, 'before', 1);
        await fireEvent.press(saveButton());
        await settle();
        expect(draft().phase).toBe('retryable');
        await midnight('2027-06-01');
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-05-31', '2027-05-31']);
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-31', description: '' }]);
        expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(ledgerRows()).toEqual(['Ăn uống, Chi 45.000 ₫']);
        await fireEvent.press(screen.getByRole('button', { name: 'Về tháng hiện tại' }));
        await settle();
        expect(screen.getByText('Tháng 6, 2027')).toBeOnTheScreen();
        expect(ledgerRows()).toEqual([]);
        await view.unmount();
      }
    },
    20_000,
  );
});
