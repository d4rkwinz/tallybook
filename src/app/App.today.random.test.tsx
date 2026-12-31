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

// A seeded random run: today moves forward and back while amounts are typed and
// saved, some saves fail once at the insert, and some have today move between the
// press and the write job. After each Save or Try again, every createEntry of the
// tap carries the date the screen showed at the press, and the tap stored one row
// with that date when the draft ended, none otherwise. RANDOM_RUN_MS lengthens the
// run (the default is a short run in the suite) and RANDOM_SEED picks another run.

const DAYS = ['2027-05-30', '2027-05-31', '2027-06-01', '2027-06-02'] as const;

function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The date of the form's date line, "Ngày: Hôm nay, 31 tháng 5" or "Ngày: 1 tháng 6", in 2027. */
function screenDate(): string {
  const text = String(shownDate().props.children);
  const match = /(\d+) tháng (\d+)$/.exec(text);
  if (!match) throw new Error(`no date in ${text}`);
  return `2027-${match[2]!.padStart(2, '0')}-${match[1]!.padStart(2, '0')}`;
}

const SEED = Number(process.env.RANDOM_SEED ?? 20261231);
const RUN_MS = Number(process.env.RANDOM_RUN_MS ?? 0);
const MIN_TAPS = 12;

describe('App today on the form, random run', () => {
  it(
    'stores the date the screen showed at the press, one row per committed tap',
    async () => {
      const next = random(SEED);
      const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;
      mockClock.today = '2027-05-31' as LocalDate;
      const view = await render(<App />);
      await settle();
      const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
      const started = Date.now();
      const tally = { taps: 0, committed: 0, futureAtPress: 0, futureAtWrite: 0, storageErrors: 0, clockMoves: 0 };

      while (tally.taps < MIN_TAPS || Date.now() - started < RUN_MS) {
        if (draft().phase === 'none') {
          await pressAdd();
          await fireEvent.changeText(amountField(), `${1 + Math.floor(next() * 900)}.000`);
        }
        const action = pick(['clock', 'clock', 'type', 'tap', 'tap', 'tap'] as const);
        if (action === 'clock') {
          await midnight(pick(DAYS));
          tally.clockMoves += 1;
          continue;
        }
        if (action === 'type') {
          await fireEvent.changeText(amountField(), `${1 + Math.floor(next() * 900)}.000`);
          continue;
        }

        const phase = draft().phase;
        const retry = phase === 'retryable';
        const shown = screenDate();
        const todayAtPress = mockClock.today;
        const rowsBefore = storedRows().length;
        const callsBefore = create.mock.calls.length;
        const fault = pick(['none', 'none', 'none', 'insert', 'clockAtWrite'] as const);
        if (fault === 'insert') {
          driver().failOn(/^INSERT INTO entry/i, 'before', 1);
          tally.storageErrors += 1;
        }
        if (fault === 'clockAtWrite') {
          mockDb.holdPattern = /^\s*BEGIN/i;
          mockDb.commitGate = gate();
        }
        await fireEvent.press(retry ? tryAgainButtons()[0]! : saveButton());
        if (fault === 'clockAtWrite') {
          await settle(3);
          await midnight(pick(DAYS));
          mockDb.commitGate!.release();
          mockDb.commitGate = null;
          mockDb.holdPattern = /^\s*COMMIT/i;
        }
        await settle();
        tally.taps += 1;

        const sent = create.mock.calls.slice(callsBefore).map(([command]) => command.localDate);
        expect({ shown, sent }).toEqual({ shown, sent: sent.map(() => shown) });
        const rows = storedRows();
        const after = draft();
        if (after.phase === 'none') {
          expect(rows).toHaveLength(rowsBefore + 1);
          expect(rows[rows.length - 1]!.localDate).toBe(shown);
          tally.committed += 1;
        } else {
          expect(rows).toHaveLength(rowsBefore);
          if (after.notice?.kind === 'refusal' && after.notice.reason === 'future') {
            // The form moved to today, which the next Save sends: today at the press when the
            // press refused it, today at the answer when the storage did.
            expect(screenDate()).toBe(sent.length === 0 ? todayAtPress : mockClock.today);
            if (sent.length === 0) tally.futureAtPress += 1;
            else tally.futureAtWrite += 1;
          }
        }
      }
      expect(storedRows()).toHaveLength(tally.committed);
      if (RUN_MS > 0) console.log(`random run seed ${SEED}: ${JSON.stringify(tally)} in ${Date.now() - started} ms`);
      await view.unmount();
    },
    RUN_MS + 60_000,
  );
});
