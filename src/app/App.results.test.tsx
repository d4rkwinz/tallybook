import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate } from '../shared/rules/localDate';
import { entryFormCopy, shellCopy } from '../shared/i18n/entryFormCopy';
import type { Language } from '../shared/rules/language';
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

function spyOnOpener() {
  const opener = mockDb.opener!;
  return {
    create: jest.spyOn(opener.repository, 'createEntry'),
    resolve: jest.spyOn(opener.repository, 'resolveOperation'),
    listMonth: jest.spyOn(opener.repository, 'listMonth'),
  };
}

async function freshWorld() {
  await resetWorld();
  mockDb.dir?.remove();
  mockDb.dir = makeTempDir();
}

/** Runs SQL on the file through a connection of its own, past any CHECK. */
function rawExec(sql: string): void {
  const db = openNodeDatabase(mockDb.dir!.file('tallybook.db'));
  try {
    db.exec(`PRAGMA ignore_check_constraints = ON; ${sql}; PRAGMA ignore_check_constraints = OFF;`);
  } finally {
    db.close();
  }
}

/** Opens Add and saves an amount in the given language; `kind` picks income first. */
async function saveIn(language: Language, amount: string, kind: 'expense' | 'income' = 'expense') {
  await fireEvent.press(screen.getByRole('tab', { name: shellCopy[language].addTabName }));
  if (kind === 'income') await fireEvent.press(screen.getByRole('radio', { name: language === 'vi' ? 'Thu' : 'Income' }));
  await fireEvent.changeText(screen.getByLabelText(entryFormCopy[language].amountLabel), amount);
  await fireEvent.press(screen.getByRole('button', { name: entryFormCopy[language].save }));
  await settle();
}

const tryAgainIn = async (language: Language) => {
  await fireEvent.press(screen.getByRole('button', { name: entryFormCopy[language].tryAgain }));
  await settle();
};
const notice = () => screen.getByTestId('shell-notice');

describe('App results', () => {
  it(
    'committed results end the draft and show the month with Saved',
    async () => {
      mockClock.today = '2027-05-19' as LocalDate;
      await render(<App />);
      await settle();
      const spies = spyOnOpener();

      // A committed entry dated 2027-05-19.
      let reads = spies.listMonth.mock.calls.length;
      await saveIn('vi', '45.000');
      expect(draft().phase).toBe('none');
      expect(notice()).toHaveTextContent('Đã lưu.');
      expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
      expect(spies.listMonth.mock.calls.length).toBeGreaterThan(reads);
      expect(ledgerRows()).toEqual(['Ăn uống, Chi 45.000 ₫']);

      // committed with deleted, for an income dated 2027-05-20.
      mockClock.today = '2027-05-20' as LocalDate;
      driver().failOn('COMMIT', 'after', 1);
      await saveIn('vi', '900.000', 'income');
      expect(draft().phase).toBe('unknown');
      rawExec('DELETE FROM entry WHERE amount = 900000');
      reads = spies.listMonth.mock.calls.length;
      await tryAgainIn('vi');
      expect(draft().phase).toBe('none');
      expect(notice()).toHaveTextContent('Đã lưu.');
      expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Đã thu' })).toBeChecked();
      expect(spies.listMonth.mock.calls.length).toBeGreaterThan(reads);
      // The deleted save is never offered again: no banner, and Add starts an empty draft with a new ID.
      expect(screen.queryByTestId('shell-banner')).toBeNull();
      const deletedId = spies.create.mock.calls[1]![0].operationId;
      await pressAdd();
      expect(amountField().props.value).toBe('');
      expect(draft().operationId).not.toBe(deletedId);
      await pressLedger();

      // committed with stored-value-problem, for an expense dated 2027-05-21.
      mockClock.today = '2027-05-21' as LocalDate;
      driver().failOn('COMMIT', 'after', 1);
      await saveIn('vi', '12.000');
      expect(draft().phase).toBe('unknown');
      // A stored date no decoder accepts: the outcome is stored-value-problem, and the row falls
      // out of May's read, so the Ledger can show the month and its kind.
      rawExec("UPDATE entry SET localDate = '2027-13-45' WHERE amount = 12000");
      reads = spies.listMonth.mock.calls.length;
      await tryAgainIn('vi');
      expect(draft().phase).toBe('none');
      expect(notice()).toHaveTextContent('Đã lưu.');
      expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
      expect(spies.listMonth.mock.calls.length).toBeGreaterThan(reads);
      expect(spies.create).toHaveBeenCalledTimes(3);
    },
    20_000,
  );

  it(
    'operation-reused resolves to the stored entry on a real opener',
    async () => {
      const reusedId = '11111111-1111-4111-8111-111111111111';
      for (const language of ['vi', 'en'] as const) {
        await freshWorld();
        deviceLanguage(language);
        const view = await render(<App />);
        await settle();
        const spies = spyOnOpener();
        mockIds.next = [reusedId];
        await saveIn(language, language === 'vi' ? '45.000' : '45,000');
        expect(notice()).toHaveTextContent(shellCopy[language].saved);

        // The same ID, injected for a save of 54000.
        mockIds.next = [reusedId];
        const made = mockIds.made;
        await saveIn(language, language === 'vi' ? '54.000' : '54,000');
        expect(spies.create.mock.calls[1]![0]).toMatchObject({ operationId: reusedId, amount: 54000 });
        expect(spies.resolve.mock.calls.map(([id]) => id)).toEqual([reusedId]);
        // One ID, made when Add opened; operation-reused and its resolve make none.
        expect(mockIds.made).toBe(made + 1);
        expect(draft().phase).toBe('none');
        expect(notice()).toHaveTextContent(shellCopy[language].earlierVersion);
        expect(shellCopy[language].earlierVersion).toMatch(language === 'vi' ? /Giao dịch bạn vừa nhập chưa được lưu\./ : /The entry you just typed was not saved\./);
        expect(screen.queryByText(shellCopy[language].saved)).toBeNull();
        expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-21', description: '' }]);
        await view.unmount();
      }
    },
    20_000,
  );

  it(
    'unknown resolves to exactly one stored row in all four cases',
    async () => {
      for (const mode of ['after', 'before'] as const) {
        for (const connection of ['kept', 'broken'] as const) {
          const label = `${mode} ${connection}`;
          await freshWorld();
          const view = await render(<App />);
          await settle();
          await pressAdd();
          await fireEvent.changeText(amountField(), '45.000');
          driver().failOn('COMMIT', mode, 1);
          if (connection === 'broken') {
            driver().inTransactionFault(true, 1);
            driver().inTransactionFault('throw', 1);
            mockDb.openGate = gate();
          }
          await fireEvent.press(saveButton());
          // While the open gate holds the queue, settle gives turns instead of awaiting it.
          await settle(connection === 'broken' ? 30 : 3);
          if (connection === 'broken') {
            // The connection is replaced inside the save's slot: the form stays locked while it reopens.
            expect({ label, phase: draft().phase, opener: mockDb.opener!.getState().status }).toEqual({
              label,
              phase: 'saving',
              opener: 'opening',
            });
            expect(amountField().props.editable).toBe(false);
            mockDb.openGate!.release();
            mockDb.openGate = null;
            await settle();
            expect(mockDb.opener!.getState().status).toBe('ready');
          }
          expect({ label, phase: draft().phase }).toEqual({ label, phase: 'unknown' });
          await fireEvent.press(tryAgainButtons()[0]!);
          await settle();
          if (mode === 'before') {
            // Nothing was stored: the resolve answers not-committed and one more press saves.
            expect({ label, phase: draft().phase, rows: storedRows().length }).toEqual({ label, phase: 'retryable', rows: 0 });
            await fireEvent.press(tryAgainButtons()[0]!);
            await settle();
          }
          expect({ label, phase: draft().phase, rows: storedRows().length }).toEqual({ label, phase: 'none', rows: 1 });
          expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
          await view.unmount();
        }
      }

      // A repeated ID whose createEntry promise rejects resolves to another command's entry.
      await freshWorld();
      await render(<App />);
      await settle();
      const reusedId = '22222222-2222-4222-8222-222222222222';
      mockIds.next = [reusedId];
      await saveIn('vi', '45.000');
      const spies = spyOnOpener();
      spies.create.mockRejectedValueOnce(new Error('the bridge dropped the call'));
      mockIds.next = [reusedId];
      await saveIn('vi', '54.000');
      expect(draft().phase).toBe('unknown');
      await tryAgainIn('vi');
      expect(spies.resolve.mock.calls.map(([id]) => id)).toEqual([reusedId]);
      expect(draft().phase).toBe('none');
      expect(notice()).toHaveTextContent(shellCopy.vi.earlierVersion);
      expect(notice()).toHaveTextContent(/Giao dịch bạn vừa nhập chưa được lưu\./);
      expect(screen.queryByText('Đã lưu.')).toBeNull();
      expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
      expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-21', description: '' }]);
    },
    20_000,
  );
});
