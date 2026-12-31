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

const QUESTION = 'Bỏ giao dịch đang nhập?';
const commandDates = (create: jest.SpyInstance) => create.mock.calls.map(([command]) => (command as { localDate: string }).localDate);
const commandIds = (create: jest.SpyInstance) => create.mock.calls.map(([command]) => (command as { operationId: string }).operationId);

async function startOnAdd(today = '2027-05-21') {
  await freshWorld();
  mockClock.today = today as LocalDate;
  const view = await render(<App />);
  await settle();
  const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
  await pressAdd();
  return { view, create };
}

describe('App calendar', () => {
  it('closes the calendar on a remount and opens it again', async () => {
    const { view } = await startOnAdd();
    await fireEvent.changeText(amountField(), '45000');
    await choose('2027-04-30');
    await openCalendar();
    expect(screen.getByText('Chọn ngày')).toBeOnTheScreen();
    const before = draft();
    await view.unmount();

    const again = await render(<App />);
    await settle();
    expect(tab('Ghi giao dịch')).toBeSelected();
    expect(screen.queryByText('Chọn ngày')).toBeNull();
    expect(draft().fields).toEqual(before.fields);
    expect(draft().operationId).toBe(before.operationId);
    expect(amountField().props.value).toBe('45000');
    expect(fieldText()).toBe('Ngày: 30 tháng 4');
    await openCalendar();
    expect(screen.getAllByText('Chọn ngày')).toHaveLength(1);
    await again.unmount();
  });

  it('a chosen day makes back ask', async () => {
    const { view } = await startOnAdd();
    await choose('2027-05-20');
    await pressBack();
    expect(screen.getByText(QUESTION)).toBeOnTheScreen();
    await view.unmount();
  });

  it('keeps the chosen day across leaving and coming back', async () => {
    // (a) and (b): back and the Ledger tab, each answered with Tiếp tục nhập.
    {
      const { view, create } = await startOnAdd();
      await fireEvent.changeText(amountField(), '45000');
      await choose('2027-04-30');
      await pressBack();
      expect(screen.getByText(QUESTION)).toBeOnTheScreen();
      await keepEditing();
      expect(fieldText()).toBe('Ngày: 30 tháng 4');
      await pressLedger();
      expect(screen.getByText(QUESTION)).toBeOnTheScreen();
      await keepEditing();
      expect(fieldText()).toBe('Ngày: 30 tháng 4');
      await fireEvent.press(saveButton());
      await settle();
      expect(commandDates(create)).toEqual(['2027-04-30']);
      expect(storedRows().map((row) => row.localDate)).toEqual(['2027-04-30']);
      await view.unmount();
    }
    // (c): a held save, the Ledger, local today moves on, then Add and, in a fourth run, Mở lại.
    for (const back of ['add', 'banner'] as const) {
      const { view, create } = await startOnAdd();
      await fireEvent.changeText(amountField(), '45000');
      await choose('2027-04-30');
      mockDb.commitGate = gate();
      await fireEvent.press(saveButton());
      await settle();
      expect(draft().phase).toBe('saving');
      await pressLedger();
      await midnight('2027-05-22');
      if (back === 'add') await pressAdd();
      else await fireEvent.press(within(screen.getByTestId('shell-banner')).getByRole('button', { name: 'Mở lại' }));
      expect(tab('Ghi giao dịch')).toBeSelected();
      expect(draft().phase).toBe('saving');
      expect(fieldText()).toBe('Ngày: 30 tháng 4');
      expect(commandDates(create)).toEqual(['2027-04-30']);
      expect(draft().command?.localDate).toBe('2027-04-30');
      mockDb.commitGate.release();
      mockDb.commitGate = null;
      await settle();
      expect(storedRows().map((row) => row.localDate)).toEqual(['2027-04-30']);
      await view.unmount();
    }
    // (d): a held save ends not-committed with storage-error after leaving; Mở lại, then Save.
    {
      const { view, create } = await startOnAdd();
      await fireEvent.changeText(amountField(), '45000');
      await choose('2027-04-30');
      mockDb.holdPattern = /^\s*BEGIN/i;
      mockDb.commitGate = gate();
      driver().failOn(/^INSERT INTO entry/i, 'before', 1);
      await fireEvent.press(saveButton());
      await settle();
      await pressLedger();
      mockDb.commitGate.release();
      mockDb.commitGate = null;
      mockDb.holdPattern = /^\s*COMMIT/i;
      await settle();
      expect(draft().phase).toBe('notSaved');
      await fireEvent.press(within(screen.getByTestId('shell-banner')).getByRole('button', { name: 'Mở lại' }));
      expect(draft().phase).toBe('retryable');
      expect(fieldText()).toBe('Ngày: 30 tháng 4');
      await fireEvent.press(saveButton());
      await settle();
      expect(commandDates(create)).toEqual(['2027-04-30', '2027-04-30']);
      const [first, second] = commandIds(create);
      expect(second).not.toBe(first);
      expect(storedRows().map((row) => row.localDate)).toEqual(['2027-04-30']);
      await view.unmount();
    }
  });

  it('starts the next draft on today', async () => {
    for (const run of ['committed', 'discarded'] as const) {
      const { view, create } = await startOnAdd();
      await fireEvent.changeText(amountField(), '45000');
      await choose('2027-04-30');
      expect(fieldText()).toBe('Ngày: 30 tháng 4');
      if (run === 'committed') {
        await fireEvent.press(saveButton());
        await settle();
        expect(storedRows().map((row) => row.localDate)).toEqual(['2027-04-30']);
      } else {
        await pressBack();
        await discardDraft();
        await settle();
      }
      expect(draft().phase).toBe('none');
      await pressAdd();
      expect(fieldText()).toBe('Ngày: Hôm nay, 21 tháng 5');
      await fireEvent.changeText(amountField(), '45000');
      const before = create.mock.calls.length;
      await fireEvent.press(saveButton());
      await settle();
      expect(commandDates(create).slice(before)).toEqual(['2027-05-21']);
      await view.unmount();
    }
  });
});
