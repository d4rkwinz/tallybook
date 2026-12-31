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

/** Types an amount on a form opened on 2027-06-01. */
async function typedOnJune1() {
  mockClock.today = '2027-06-01' as LocalDate;
  const view = await render(<App />);
  await settle();
  const create = jest.spyOn(mockDb.opener!.repository, 'createEntry');
  await pressAdd();
  await fireEvent.changeText(amountField(), '45.000');
  expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 1 tháng 6');
  return { view, create };
}

/** The storage answered future: nothing stored, the message, today on the form, an editable draft. */
function expectMovedToToday() {
  expect(storedRows()).toEqual([]);
  expect(draft().phase).toBe('refused');
  expect(screen.getByText('Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay.')).toBeOnTheScreen();
  expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 31 tháng 5');
  expect(amountField().props.editable).toBe(true);
}

describe('App when the storage answers future', () => {
  it('a first save whose day has not come at the write moves the form to today and the next Save sends today', async () => {
    const { view, create } = await typedOnJune1();
    // Today moves back between the press and the write job: BEGIN is held until then.
    mockDb.holdPattern = /^\s*BEGIN/i;
    mockDb.commitGate = gate();
    await fireEvent.press(saveButton());
    await settle(5);
    expect(draft().phase).toBe('saving');
    expect(shownDate()).toHaveTextContent('Ngày: Hôm nay, 1 tháng 6');
    await midnight('2027-05-31');
    mockDb.commitGate.release();
    mockDb.commitGate = null;
    await settle();
    expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-06-01']);
    expectMovedToToday();

    // The next Save sends the day now shown, with a new ID by the rule of a refused draft.
    await fireEvent.press(saveButton());
    await settle();
    expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-06-01', '2027-05-31']);
    expect(create.mock.calls[1]![0].operationId).not.toBe(create.mock.calls[0]![0].operationId);
    expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-31', description: '' }]);
    expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    await view.unmount();
  });

  it('a retry of a stored command after the clock went back moves the form to today and an edit then Save sends today', async () => {
    const { view, create } = await typedOnJune1();
    driver().failOn(/^INSERT INTO entry/i, 'before', 1);
    await fireEvent.press(saveButton());
    await settle();
    expect(draft().phase).toBe('retryable');
    await midnight('2027-05-31');
    // The form still shows the date of the stored command, which Try again sends.
    expect(shownDate()).toHaveTextContent('Ngày: 1 tháng 6');
    await fireEvent.press(tryAgainButtons()[0]!);
    await settle();
    expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-06-01', '2027-06-01']);
    expectMovedToToday();

    await fireEvent.changeText(noteField(), 'cafe');
    await fireEvent.press(saveButton());
    await settle();
    expect(create.mock.calls.map(([command]) => command.localDate)).toEqual(['2027-06-01', '2027-06-01', '2027-05-31']);
    expect(create.mock.calls[2]![0].operationId).not.toBe(create.mock.calls[0]![0].operationId);
    expect(storedRows()).toEqual([{ kind: 'expense', amount: 45000, localDate: '2027-05-31', description: 'cafe' }]);
    await view.unmount();
  });
});
