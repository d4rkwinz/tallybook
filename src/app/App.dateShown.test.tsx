import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';
import { BackHandler } from 'react-native';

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

type Fiber = { memoizedProps?: Record<string, unknown>; return: Fiber | null } | null;

/** A handler of the last render, as a tap or a keystroke would reach it before React renders again. */
function rendered(element: unknown, name: 'onPress' | 'onChangeText'): (value?: string) => void {
  let fiber = (element as { unstable_fiber: Fiber }).unstable_fiber;
  while (fiber) {
    const handler = fiber.memoizedProps?.[name];
    if (typeof handler === 'function') {
      return (value) => (handler as (arg: unknown) => void)(name === 'onPress' ? { nativeEvent: {} } : value);
    }
    fiber = fiber.return;
  }
  throw new Error(`no ${name}`);
}

/** Runs the handlers in one act: React renders only after all of them. */
async function inOneAct(...handlers: (() => void)[]) {
  await act(async () => {
    for (const handler of handlers) handler();
  });
}

const sentDates = (create: jest.SpyInstance) => create.mock.calls.map(([command]) => (command as { localDate: string }).localDate);


// record-entry-date: the date field, the calendar and the back event.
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

/** The text of the rendered date field, read from the screen. */
const fieldText = () => String(shownDate().props.children);
/** The date the rendered field shows: "Ngày: Hôm nay, 31 tháng 5", "Ngày: 30 tháng 4" or with a year. */
function screenDate(): string {
  const match = /(\d+) tháng (\d+)(?:, (\d{4}))?$/.exec(fieldText());
  if (!match) throw new Error(`no date in ${fieldText()}`);
  return `${match[3] ?? mockClock.today.slice(0, 4)}-${match[2]!.padStart(2, '0')}-${match[1]!.padStart(2, '0')}`;
}
const dialog = () => within(screen.getByTestId('calendar-dialog'));
const calendarShown = () => screen.queryByTestId('calendar-dialog') !== null;
async function openCalendar() {
  await fireEvent.press(shownDate());
}
/** Opens the calendar, steps back to the month of the day and taps it. */
async function choose(day: string) {
  await openCalendar();
  for (let i = 0; i < 24 && screen.queryByTestId(`calendar-day-${day}`) === null; i += 1) {
    await fireEvent.press(dialog().getByRole('button', { name: 'Tháng trước' }));
  }
  await fireEvent.press(screen.getByTestId(`calendar-day-${day}`));
}
async function cancelCalendar() {
  await openCalendar();
  await fireEvent.press(dialog().getByRole('button', { name: 'Hủy' }));
}
const keepEditing = () => fireEvent.press(screen.getByRole('button', { name: 'Tiếp tục nhập' }));
const discardDraft = () => fireEvent.press(screen.getByRole('button', { name: 'Bỏ' }));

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

// The date on the screen is the date stored. At every press of Lưu or Thử lại the date is read
// from the rendered field, never from the store, and compared with every createEntry of the
// press and with the row it stored. After an unknown result Thử lại resolves the receipt: it
// sends nothing, and a committed receipt has the date the field showed at that press, which is
// the stored command's date. A date after today because the clock moved back stores nothing.
const SEED = 20270521;
const STEPS = 60;

describe('App date shown', () => {
  it('sends and stores the date that the form shows at every press', async () => {
    let create!: jest.SpyInstance;
    const cases: string[] = [];

    async function press(fault: 'none' | 'insert' | 'commitAfter' = 'none', button: 'auto' | 'save' = 'auto') {
      const phase = draft().phase;
      const retry = phase === 'unknown' || (phase === 'retryable' && button === 'auto');
      const resolving = phase === 'unknown';
      const shown = screenDate();
      const rowsBefore = storedRows().length;
      const callsBefore = create.mock.calls.length;
      if (fault === 'insert') driver().failOn(/^INSERT INTO entry/i, 'before', 1);
      if (fault === 'commitAfter') driver().failOn('COMMIT', 'after', 1);
      await fireEvent.press(retry ? tryAgainButtons()[0]! : saveButton());
      await settle();
      const sent = create.mock.calls.slice(callsBefore).map(([command]) => (command as { localDate: string }).localDate);
      expect({ shown, sent }).toEqual({ shown, sent: sent.map(() => shown) });
      if (resolving) expect(sent).toEqual([]);
      const rows = storedRows();
      expect(rows.length - rowsBefore).toBeLessThanOrEqual(1);
      for (const row of rows.slice(rowsBefore)) expect({ shown, stored: row.localDate }).toEqual({ shown, stored: shown });
      if (draft().phase === 'none') {
        expect(rows.length).toBeGreaterThan(0);
        expect({ shown, stored: rows[rows.length - 1]!.localDate }).toEqual({ shown, stored: shown });
      }
    }

    async function start(today: string) {
      await freshWorld();
      mockClock.today = today as LocalDate;
      const view = await render(<App />);
      await settle();
      create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
      await pressAdd();
      await fireEvent.changeText(amountField(), '45000');
      return view;
    }

    // The named cases, each without a chosen day and with 2027-05-20 chosen.
    for (const chosen of [null, '2027-05-20'] as const) {
      for (const name of ['failed-midnight-retry', 'unknown-midnight-retry', 'failed-midnight-calendar-save', 'calendar-cancel-save', 'leave-back-save', 'clock-back'] as const) {
        cases.push(`${name}/${chosen ?? 'shown'}`);
        const view = await start('2027-05-31');
        if (chosen) await choose(chosen);
        if (name === 'failed-midnight-retry') {
          await press('insert');
          expect(draft().phase).toBe('retryable');
          await midnight('2027-06-01');
          await press();
        } else if (name === 'unknown-midnight-retry') {
          await press('commitAfter');
          expect(draft().phase).toBe('unknown');
          await midnight('2027-06-01');
          await press();
        } else if (name === 'failed-midnight-calendar-save') {
          await press('insert');
          await midnight('2027-06-01');
          await cancelCalendar();
          expect(draft().phase).toBe('retryable');
          await press('none', 'save');
        } else if (name === 'calendar-cancel-save') {
          await midnight('2027-06-01');
          await cancelCalendar();
          await press();
        } else if (name === 'leave-back-save') {
          await pressBack();
          await keepEditing();
          await pressLedger();
          await keepEditing();
          await midnight('2027-06-01');
          await press();
        } else {
          if (!chosen) await choose('2027-05-31');
          await midnight('2027-05-19');
          const rows = storedRows().length;
          await press();
          expect(storedRows()).toHaveLength(rows);
        }
        await view.unmount();
      }
    }
    expect(cases).toHaveLength(12);

    // A seeded random run of the same events.
    const next = random(SEED);
    const pick = <T,>(items: readonly T[]): T => items[Math.floor(next() * items.length)]!;
    const DAYS = ['2027-05-29', '2027-05-30', '2027-05-31', '2027-06-01'] as const;
    const view = await start('2027-05-31');
    const tally = { presses: 0, unknown: 0, failed: 0, chosen: 0, cancelled: 0, left: 0 };
    for (let step = 0; step < STEPS; step += 1) {
      if (draft().phase === 'none') {
        await pressAdd();
        await fireEvent.changeText(amountField(), `${1 + Math.floor(next() * 900)}.000`);
      }
      const action = pick(['clock', 'type', 'choose', 'cancel', 'leave', 'press', 'press', 'press'] as const);
      const phase = draft().phase;
      const open = phase === 'editing' || phase === 'refused' || phase === 'retryable' || phase === 'idError';
      if (action === 'clock') {
        await midnight(pick(DAYS));
      } else if (action === 'type' && open) {
        await fireEvent.changeText(amountField(), `${1 + Math.floor(next() * 900)}.000`);
      } else if (action === 'choose' && open) {
        const day = pick(['2027-05-20', '2027-05-29', '2027-05-30'] as const);
        if (day <= mockClock.today) {
          await choose(day);
          tally.chosen += 1;
        }
      } else if (action === 'cancel' && open) {
        await cancelCalendar();
        tally.cancelled += 1;
      } else if (action === 'leave' && open) {
        await pressLedger();
        if (screen.queryByRole('button', { name: 'Tiếp tục nhập' })) await keepEditing();
        else await pressAdd();
        tally.left += 1;
      } else if (action === 'press') {
        const fault = pick(['none', 'none', 'insert', 'commitAfter'] as const);
        await press(fault, pick(['auto', 'save'] as const));
        tally.presses += 1;
        if (draft().phase === 'unknown') tally.unknown += 1;
        if (draft().phase === 'retryable') tally.failed += 1;
      }
    }
    expect(tally.presses).toBeGreaterThan(10);
    expect(tally.unknown).toBeGreaterThan(0);
    expect(tally.failed).toBeGreaterThan(0);
    expect(tally.chosen).toBeGreaterThan(0);
    await view.unmount();
  });

  it('keeps the date shown for two presses before a render, with and without a chosen day', async () => {
    for (const chosen of [null, '2027-05-31'] as const) {
      await freshWorld();
      mockClock.today = '2027-05-31' as LocalDate;
      const view = await render(<App />);
      await settle();
      const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
      await pressAdd();
      await fireEvent.changeText(amountField(), '45.000');
      if (chosen) await choose(chosen);
      // The clock moves back: the date on the screen is after today.
      await midnight('2027-05-30');
      expect(screenDate()).toBe('2027-05-31');
      const tap = rendered(saveButton(), 'onPress');
      await inOneAct(tap, tap);
      await settle();
      expect(create).not.toHaveBeenCalled();
      expect(storedRows()).toEqual([]);
      if (chosen) {
        // A chosen day stays, with its own message, and every later press refuses it the same way.
        expect(screen.getByText('Ngày này chưa tới. Hãy chọn ngày khác.')).toBeOnTheScreen();
        expect(screenDate()).toBe('2027-05-31');
        const again = rendered(saveButton(), 'onPress');
        await inOneAct(again, again);
        await settle();
        expect(create).not.toHaveBeenCalled();
        await choose('2027-05-30');
      } else {
        expect(screen.getByText('Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay.')).toBeOnTheScreen();
      }
      expect(screenDate()).toBe('2027-05-30');
      // Two presses before a render now store the day shown, once.
      const tapAgain = rendered(saveButton(), 'onPress');
      await inOneAct(tapAgain, tapAgain);
      await settle();
      expect(create.mock.calls.map(([command]) => (command as { localDate: string }).localDate)).toEqual(['2027-05-30']);
      expect(storedRows().map((row) => row.localDate)).toEqual(['2027-05-30']);
      await view.unmount();
    }
  });
});
