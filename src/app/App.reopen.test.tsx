import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import { BackHandler } from 'react-native';
import { entryFormCopy, shellCopy } from '../shared/i18n/entryFormCopy';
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

const form = entryFormCopy.vi;
const shell = shellCopy.vi;

async function freshWorld() {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
}

/**
 * Renders the App, types 45.000 with a note and saves with BEGIN failing and the
 * connection broken; the reopen fails, so the opener is failed: storage-error.
 */
async function saveIntoFailedOpener() {
  const view = await render(<App />);
  await settle();
  const opener = mockDb.opener!;
  const spies = {
    create: jest.spyOn(opener.repository, 'createEntry'),
    retry: jest.spyOn(opener, 'retry'),
  };
  await pressAdd();
  await fireEvent.changeText(amountField(), '45.000');
  await fireEvent.changeText(noteField(), 'Phở');
  driver().failOn('BEGIN', 'before', 1);
  driver().inTransactionFault('throw', 1);
  mockDb.factory!.failOpens(1);
  await fireEvent.press(saveButton());
  await settle();
  expect(draft().phase).toBe('retryable');
  expect(opener.getState().status).toBe('failed');
  expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
  expect(tryAgainButtons()).toHaveLength(1);
  expect(spies.create).toHaveBeenCalledTimes(1);
  return { view, spies };
}

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
let backHandlers: BackListener[] = [];
const pressBack = () =>
  act(async () => {
    backHandlers.some((handler) => handler({} as never) === true);
  });

beforeEach(() => {
  backHandlers = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_type, handler) => {
    backHandlers.push(handler);
    return {
      remove: () => {
        backHandlers = backHandlers.filter((h) => h !== handler);
      },
    };
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('App reopen', () => {
  it(
    'try again locks the form while a failed opener reopens',
    async () => {
      // A held reopen: two taps and an edit change nothing; back leaves with the banner.
      {
        const { view, spies } = await saveIntoFailedOpener();
        mockDb.openGate = gate();
        const tryAgain = tryAgainButtons()[0]!;
        await fireEvent.press(tryAgain);
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle(10);
        expect(spies.retry).toHaveBeenCalledTimes(1);
        expect(draft().phase).toBe('reopening');
        await fireEvent.changeText(noteField(), 'Bún');
        expect(noteField().props.value).toBe('Phở');
        await pressBack();
        expect(screen.queryByText(shell.discardQuestion)).toBeNull();
        expect(tab('Sổ')).toBeSelected();
        expect(screen.getByText(shell.bannerSaving)).toBeOnTheScreen();
        expect(draft()).toMatchObject({ phase: 'reopening', left: true, fields: { amount: '45.000', note: 'Phở' } });
        // Released: the stored command goes once more, with the same ID.
        mockDb.openGate.release();
        mockDb.openGate = null;
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(2);
        expect(spies.create.mock.calls[1]![0]).toEqual(spies.create.mock.calls[0]![0]);
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-21', description: 'Phở' }]);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        await view.unmount();
      }

      // The reopen fails again: nothing sent, retryable and unlocked with the opener error.
      await freshWorld();
      {
        const { view, spies } = await saveIntoFailedOpener();
        mockDb.factory!.failOpens(1);
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(spies.retry).toHaveBeenCalledTimes(1);
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(draft().phase).toBe('retryable');
        expect(amountField().props.editable).toBe(true);
        expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
        expect(tryAgainButtons()).toHaveLength(1);
        expect(storedRows()).toEqual([]);
        await view.unmount();
      }

      // A reopen held for 15 s: the form's lines at 2 s and 15 s, then the Ledger's banner and advice.
      await freshWorld();
      jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
      {
        const { view, spies } = await saveIntoFailedOpener();
        mockDb.openGate = gate();
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle(10);
        await act(async () => jest.advanceTimersByTime(1_999));
        expect(screen.queryByText(form.stillSaving)).toBeNull();
        await act(async () => jest.advanceTimersByTime(1));
        expect(screen.getByText(form.stillSaving)).toBeOnTheScreen();
        await act(async () => jest.advanceTimersByTime(12_999));
        expect(screen.queryByText(form.stallAdvice)).toBeNull();
        await act(async () => jest.advanceTimersByTime(1));
        expect(screen.getByText(form.stallAdvice)).toBeOnTheScreen();
        expect(amountField().props.editable).toBe(false);
        expect(spies.create).toHaveBeenCalledTimes(1);
        await pressBack();
        expect(screen.getByText(shell.bannerSaving)).toBeOnTheScreen();
        expect(screen.getByText(shell.bannerAdvice)).toBeOnTheScreen();
        mockDb.openGate.release();
        mockDb.openGate = null;
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(2);
        expect(spies.create.mock.calls[1]![0]).toEqual(spies.create.mock.calls[0]![0]);
        expect(storedRows()).toHaveLength(1);
        await view.unmount();
      }
      jest.useRealTimers();

      // Left during a held reopen that then fails: not saved, and Open it shows it retryable.
      await freshWorld();
      {
        const { view, spies } = await saveIntoFailedOpener();
        mockDb.openGate = gate();
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle(10);
        await pressBack();
        expect(screen.getByText(shell.bannerSaving)).toBeOnTheScreen();
        mockDb.factory!.failOpens(1);
        mockDb.openGate.release();
        mockDb.openGate = null;
        await settle();
        expect(draft().phase).toBe('notSaved');
        expect(screen.getByText(shell.bannerNotSaved)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: shell.bannerOpen }));
        expect(draft().phase).toBe('retryable');
        expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
        expect(tryAgainButtons()).toHaveLength(1);
        expect(spies.create).toHaveBeenCalledTimes(1);
        await view.unmount();
      }

      // A retry() that rejects counts as an opener that did not become ready.
      await freshWorld();
      {
        const { view, spies } = await saveIntoFailedOpener();
        spies.retry.mockRejectedValueOnce(new Error('reopen threw'));
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        expect(spies.create).toHaveBeenCalledTimes(1);
        expect(draft().phase).toBe('retryable');
        expect(amountField().props.editable).toBe(true);
        expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
        expect(tryAgainButtons()).toHaveLength(1);

        // Rejected after the person left: the shell shows not saved with Open it.
        let reject!: (error: Error) => void;
        spies.retry.mockImplementationOnce(() => new Promise<void>((_resolve, fail) => (reject = fail)));
        await fireEvent.press(tryAgainButtons()[0]!);
        await settle();
        await pressBack();
        expect(screen.getByText(shell.bannerSaving)).toBeOnTheScreen();
        await act(async () => reject(new Error('reopen threw')));
        await settle();
        expect(screen.getByText(shell.bannerNotSaved)).toBeOnTheScreen();
        expect(screen.getByRole('button', { name: shell.bannerOpen })).toBeOnTheScreen();
        expect(spies.create).toHaveBeenCalledTimes(1);
        await view.unmount();
      }
    },
    20_000,
  );
});
