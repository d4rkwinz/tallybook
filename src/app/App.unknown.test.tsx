import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import { entryFormCopy } from '../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../shared/i18n/ledgerCopy';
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

const copy = entryFormCopy.vi;

/** Spies on the real opener's calls, in the order the store makes them. */
function spyOnOpener() {
  const opener = mockDb.opener!;
  return {
    create: jest.spyOn(opener.repository, 'createEntry'),
    resolve: jest.spyOn(opener.repository, 'resolveOperation'),
    retry: jest.spyOn(opener, 'retry'),
  };
}

async function freshWorld() {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
}

describe('App after unknown', () => {
  it(
    'keeps the operation ID and values after unknown until resolveOperation answers',
    async () => {
      // COMMIT fails after it runs: unknown, with the row on disk.
      {
        const view = await render(<App />);
        await settle();
        const spies = spyOnOpener();
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        driver().failOn('COMMIT', 'after', 1);
        await fireEvent.press(saveButton());
        await settle();
        const id = draft().operationId;
        expect(draft().phase).toBe('unknown');
        expect(screen.getByTestId('entry-message')).toHaveTextContent(copy.unknown);
        expect(storedRows()).toHaveLength(1);

        // An edit and a press on Add change nothing.
        await fireEvent.changeText(amountField(), '46.000');
        await pressAdd();
        expect(amountField().props.value).toBe('45.000');
        expect(draft()).toMatchObject({ phase: 'unknown', operationId: id, fields: { amount: '45.000' } });

        // The next BEGIN fails and every read fails on the open connection: Try again only resolves.
        driver().failOn('BEGIN', 'before', 1);
        driver().failOn(/^SELECT/i, 'before');
        expect(tryAgainButtons()).toHaveLength(1);
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(draft().phase).toBe('unknown');
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(screen.getByTestId('entry-message')).toHaveTextContent(copy.unknownAgain);
        expect(copy.unknownAgain).toMatch(/vuốt Sổ Kỳ/);
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(spies.resolve.mock.calls.map(([operationId]) => operationId)).toEqual([id, id]);

        // Reads work again: Try again resolves committed, with the same ID.
        driver().clearFaults();
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(spies.resolve.mock.calls.map(([operationId]) => operationId)).toEqual([id, id, id]);
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-21', description: '' }]);
        expect(ledgerRows()).toEqual(['Ăn uống, Chi 45.000 ₫']);
        await view.unmount();
      }

      // COMMIT fails after it runs and breaks the connection; the reopen fails: the opener is failed.
      await freshWorld();
      {
        const view = await render(<App />);
        await settle();
        const spies = spyOnOpener();
        await pressAdd();
        await fireEvent.changeText(amountField(), '45.000');
        driver().failOn('COMMIT', 'after', 1);
        driver().inTransactionFault(true, 1);
        driver().inTransactionFault('throw', 1);
        mockDb.factory!.failOpens(1);
        await fireEvent.press(saveButton());
        await settle();
        const id = draft().operationId;
        expect(draft().phase).toBe('unknown');
        expect(mockDb.opener!.getState().status).toBe('failed');
        expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
        expect(tryAgainButtons()).toHaveLength(1);

        // Try again reopens first, then resolves on the new connection.
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(spies.retry).toHaveBeenCalledTimes(1);
        expect(spies.resolve).toHaveBeenCalledTimes(1);
        expect(spies.retry.mock.invocationCallOrder[0]!).toBeLessThan(spies.resolve.mock.invocationCallOrder[0]!);
        expect(spies.resolve.mock.calls[0]![0]).toBe(id);
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }
    },
    20_000,
  );
});
