import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';
import { BackHandler } from 'react-native';

import type { DatabaseOpener } from '../data/openDatabase';
import type { FaultFactory } from '../data/testing/faultDriver';
import { openNodeDatabase } from '../data/testing/nodeDriver';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import { entryFormCopy, shellCopy } from '../shared/i18n/entryFormCopy';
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

// The advice that names the month of a save into another month (L7) on the form, in the banner
// and after a second unknown; the current month keeps the accepted text.

const NAMED = {
  vi: 'rồi mở lại và xem Tháng 4, 2027 trong Sổ trước khi nhập lại.',
  en: 'open it again, and look at April 2027 in the Ledger before you enter it again.',
};
const LABELS = {
  vi: { add: shellCopy.vi.addTabName, ledger: shellCopy.vi.ledgerTab, amount: entryFormCopy.vi.amountLabel, save: entryFormCopy.vi.save },
  en: { add: shellCopy.en.addTabName, ledger: shellCopy.en.ledgerTab, amount: entryFormCopy.en.amountLabel, save: entryFormCopy.en.save },
};

async function heldSave(language: 'vi' | 'en', day: string | null) {
  deviceLanguage(language);
  const view = await render(<App />);
  await settle();
  await fireEvent.press(screen.getByRole('tab', { name: LABELS[language].add }));
  await fireEvent.changeText(screen.getByLabelText(LABELS[language].amount), '45000');
  if (day) {
    await fireEvent.press(shownDate());
    const previous = language === 'vi' ? 'Tháng trước' : 'Previous month';
    for (let i = 0; i < 3 && screen.queryByTestId(`calendar-day-${day}`) === null; i += 1) {
      await fireEvent.press(dialog().getByRole('button', { name: previous }));
    }
    await fireEvent.press(screen.getByTestId(`calendar-day-${day}`));
  }
  mockDb.commitGate = gate();
  await fireEvent.press(screen.getByRole('button', { name: LABELS[language].save }));
  await settle(10);
  await act(async () => jest.advanceTimersByTime(15_000));
  return view;
}

async function release() {
  mockDb.commitGate?.release();
  mockDb.commitGate = null;
  await settle();
}

describe('App advice', () => {
  beforeEach(() => {
    jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  });

  it("the form's stall advice names the month of a past save", async () => {
    for (const language of ['vi', 'en'] as const) {
      await freshWorld();
      const view = await heldSave(language, '2027-04-30');
      const form = entryFormCopy[language];
      // On the form at 15 s.
      const accepted = language === 'vi' ? 'rồi mở lại và xem Sổ trước khi nhập lại.' : 'open it again, and look at the Ledger before you enter it again.';
      expect(form.stallAdvice).toContain(accepted);
      expect(screen.getByText(form.stallAdvice.replace(accepted, NAMED[language]))).toBeOnTheScreen();
      expect(screen.queryByText(form.stallAdvice)).toBeNull();
      // The same held save left to the Ledger: the banner's advice.
      await fireEvent.press(screen.getByRole('tab', { name: LABELS[language].ledger }));
      const banner = within(screen.getByTestId('shell-banner'));
      expect(banner.getByText(new RegExp(NAMED[language].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))).toBeOnTheScreen();
      expect(banner.queryByText(shellCopy[language].bannerAdvice)).toBeNull();
      await release();
      await view.unmount();
    }
  });

  it('the second unknown names the month of a past save', async () => {
    deviceLanguage('vi');
    const view = await render(<App />);
    await settle();
    await pressAdd();
    await fireEvent.changeText(amountField(), '45000');
    await choose('2027-04-30');
    driver().failOn('COMMIT', 'after', 1);
    await fireEvent.press(saveButton());
    await settle();
    expect(draft().phase).toBe('unknown');
    driver().failOn('BEGIN', 'before', 1);
    driver().failOn(/^SELECT/i, 'before');
    await fireEvent.press(tryAgainButtons()[0]!);
    await settle();
    expect(draft().unknownInARow).toBeGreaterThanOrEqual(2);
    expect(screen.getByTestId('entry-message')).toHaveTextContent(`Vẫn chưa biết đã lưu chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, ${NAMED.vi}`);
    driver().clearFaults();
    await view.unmount();
  });

  it('keeps the accepted advice for the current month', async () => {
    const view = await heldSave('vi', null);
    expect(screen.getByText(entryFormCopy.vi.stallAdvice)).toBeOnTheScreen();
    await pressLedger();
    expect(within(screen.getByTestId('shell-banner')).getByText(shellCopy.vi.bannerAdvice)).toBeOnTheScreen();
    await release();
    await view.unmount();
  });
});
