import { randomUUID } from 'node:crypto';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useLocales, type Locale } from 'expo-localization';

import { ledgerDatabase } from '../data/ledgerDatabase';
import { makeTempDir, type TempDir } from '../data/testing/tempDir';
import type { LocalDate, LocalMonth } from '../shared/rules/localDate';
import App from './App';

// The whole App on a real opener over a node:sqlite file. Only the storage
// leaves (the driver, operation IDs and hashes) and the platform clock and
// language are replaced, so ledgerDatabase() in src/app/ledgerStorage.ts runs.
let mockDir = '';
const mockClock: { today: LocalDate; publish?: (today: LocalDate) => void } = { today: '2027-05-21' as LocalDate };
jest.mock('../data/sqlite/expoDriver', () => ({
  openExpoDriver: async (name: string) => {
    const { openNodeDriver } = jest.requireActual('../data/testing/nodeDriver');
    return openNodeDriver(jest.requireActual('node:path').join(mockDir, name));
  },
}));
jest.mock('../platform/operationId', () => ({ newOperationId: () => jest.requireActual('node:crypto').randomUUID() }));
jest.mock('../platform/sha256', () => ({
  sha256Hex: async (text: string) => jest.requireActual('node:crypto').createHash('sha256').update(text, 'utf8').digest('hex'),
}));
jest.mock('../platform/today', () => ({ readToday: () => mockClock.today }));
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
jest.mock('expo-localization', () => ({ useLocales: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

let tmp: TempDir;

function deviceLanguage(languageCode: string): void {
  jest.mocked(useLocales).mockReturnValue([{ languageCode } as Locale]);
}

async function restart(): Promise<void> {
  await globalThis.__tallybookLedgerDatabase?.close();
  delete globalThis.__tallybookLedgerDatabase;
}

async function save(kind: 'expense' | 'income', amount: number, categoryCode: string, localDate: string, description = '') {
  const result = await ledgerDatabase().repository.createEntry({
    operationId: randomUUID(),
    kind,
    amount,
    categoryCode,
    localDate,
    description,
  });
  expect(result.status).toBe('committed');
}

/** Raw rows, written as the storage suite does, past any CHECK. */
async function seed(values: readonly string[]): Promise<void> {
  const statements = values.map((row) => `INSERT INTO entry VALUES (${row});`).join(' ');
  const result = await ledgerDatabase().write((driver) =>
    driver.exec(`PRAGMA ignore_check_constraints = ON; ${statements} PRAGMA ignore_check_constraints = OFF;`),
  );
  expect(result.status).toBe('committed');
}

function headers(): string[] {
  return screen
    .queryAllByLabelText(/₫$|^\d+ tháng \d+$|^Hôm (nay|qua)$/)
    .filter((node) => node.props.accessible === true && node.props.accessibilityRole === undefined && node.props.testID === undefined)
    .map((node) => String(node.props.accessibilityLabel));
}

beforeEach(async () => {
  tmp = makeTempDir();
  mockDir = tmp.path;
  await restart();
  mockClock.today = '2027-05-21' as LocalDate;
  deviceLanguage('vi');
});

afterEach(async () => {
  await restart();
  tmp.remove();
});

describe('App on a real opener', () => {
  it('shows entries stored before a restart on node:sqlite', async () => {
    // createEntry refuses a date after today, so the entries are saved with the clock at 2027-06-01.
    mockClock.today = '2027-06-01' as LocalDate;
    await save('income', 900000, 'income', '2027-05-18', 'Lương');
    await save('expense', 45000, 'food', '2027-05-19', 'Phở');
    await save('expense', 125000, 'household', '2027-05-20', 'Điện nước');
    await save('expense', 5000, 'transport', '2027-05-20', 'Xe buýt');
    await save('expense', 1000, 'other', '2027-05-01', 'Đầu tháng');
    await save('expense', 2000, 'other', '2027-05-31', 'Cuối tháng');
    await save('expense', 7000, 'food', '2027-04-30', 'Tháng trước');
    await save('expense', 9000, 'food', '2027-06-01', 'Tháng sau');

    await restart();
    mockClock.today = '2027-05-21' as LocalDate;
    const view = await render(<App />);
    expect(await screen.findByText('178.000 ₫')).toBeOnTheScreen();
    expect(headers()).toEqual(['31 tháng 5, 2.000 ₫', 'Hôm qua, 130.000 ₫', '19 tháng 5, 45.000 ₫', '1 tháng 5, 1.000 ₫']);
    const rows = screen.getAllByTestId(/^transaction-row-/).filter((node) => !String(node.props.testID).endsWith('-badge'));
    expect(rows.map((node) => node.props.accessibilityLabel)).toEqual([
      'Cuối tháng, Khác, Chi 2.000 ₫',
      'Xe buýt, Di chuyển, Chi 5.000 ₫',
      'Điện nước, Sinh hoạt, Chi 125.000 ₫',
      'Phở, Ăn uống, Chi 45.000 ₫',
      'Đầu tháng, Khác, Chi 1.000 ₫',
    ]);
    expect(screen.queryByText('Tháng trước')).toBeNull();
    expect(screen.queryByText('Tháng sau')).toBeNull();

    await fireEvent.press(screen.getByRole('radio', { name: 'Đã thu' }));
    expect(screen.getByText('900.000 ₫')).toBeOnTheScreen();
    expect(screen.getAllByText('Lương')).toHaveLength(1);

    // A language change shows the same snapshot, with no reading message in between.
    deviceLanguage('en');
    await view.rerender(<App />);
    expect(screen.queryByText('Reading this month…')).toBeNull();
    expect(screen.getByText('900,000 ₫')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Spent' }));
    expect(screen.getByText('178,000 ₫')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));

    // After a further restart Spent is selected again: the kind is not stored.
    await view.unmount();
    await restart();
    await render(<App />);
    expect(await screen.findByText('178,000 ₫')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Spent' })).toBeChecked();
  });

  it('rows and total agree when a save is queued between the reads', async () => {
    const may = '2027-05' as LocalMonth;
    const insert = (id: string) =>
      ledgerDatabase().write((driver) =>
        driver.exec(`INSERT INTO entry VALUES ('${id}', 1, 'expense', 45000, 'VND', 'food', '2027-05-19', 'Phở', 0, 1);`),
      );

    // Control: reads issued one after the other with the save queued between them disagree.
    const opener = ledgerDatabase();
    await opener.settled();
    const list = opener.repository.listMonth(may);
    const saved = insert('control');
    const totals = opener.repository.monthTotals(may);
    expect(await list).toEqual({ ok: true, entries: [] });
    expect(await totals).toEqual({ ok: true, expense: 45000, income: 0 });
    expect((await saved).status).toBe('committed');
    await opener.write((driver) => driver.exec("DELETE FROM entry WHERE id = 'control';"));

    // The real run: the save is queued in a microtask right after the Ledger calls listMonth.
    const listMonth = opener.repository.listMonth.bind(opener.repository);
    let queued: Promise<unknown> | undefined;
    opener.repository.listMonth = (month) => {
      const result = listMonth(month);
      if (queued === undefined) {
        queueMicrotask(() => {
          queued = insert('raced');
        });
      }
      return result;
    };
    await render(<App />);
    await act(async () => {
      await opener.settled();
    });
    const rowShown = screen.queryAllByTestId('transaction-row-raced').length > 0;
    const totalShown = screen.queryByText('45.000 ₫') !== null;
    expect(rowShown).toBe(totalShown);
    expect(screen.getByText(rowShown ? '45.000 ₫' : '0 ₫')).toBeOnTheScreen();
    expect(queued).toBeDefined();
    expect((await queued) as { status: string }).toMatchObject({ status: 'committed' });
  });

  it('shows a seeded overflow and a seeded bad row from a real opener', async () => {
    // (a) The first two rows sum to 9007199254740986, still safe; the row of 6 makes it overflow.
    await ledgerDatabase().settled();
    await seed([
      "'seed-1', 1, 'expense', 9000000000000000, 'VND', 'food', '2027-05-01', '', 0, 1",
      "'seed-2', 2, 'expense', 7199254740986, 'VND', 'food', '2027-05-02', '', 0, 1",
      "'seed-3', 3, 'expense', 6, 'VND', 'food', '2027-05-03', '', 0, 1",
    ]);
    let view = await render(<App />);
    expect(await screen.findByText('Tổng của tháng này quá lớn để hiển thị.')).toBeOnTheScreen();
    expect(screen.queryByText(/₫$/)).toBeNull();
    expect(screen.queryByText('Không có giao dịch.')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã thu' }));
    expect(screen.getByText('Tổng của tháng này quá lớn để hiển thị.')).toBeOnTheScreen();
    expect(screen.queryByText(/₫$/)).toBeNull();
    expect(screen.queryByText('Không có giao dịch.')).toBeNull();
    await view.unmount();

    // (b) A second file: monthTotals reports a bad row before an overflow.
    await restart();
    tmp.remove();
    tmp = makeTempDir();
    mockDir = tmp.path;
    await ledgerDatabase().settled();
    await save('expense', 45000, 'food', '2027-05-19', 'Phở');
    await seed(["'bad-row', 99, 'expense', 9007199254740993, 'VND', 'food', '2027-05-10', '', 0, 1"]);
    view = await render(<App />);
    expect(await screen.findByText(/Mã giao dịch:$/)).toBeOnTheScreen();
    expect(screen.getByText('bad-row')).toBeOnTheScreen();
    expect(screen.queryByText(/₫/)).toBeNull();
    expect(screen.queryAllByTestId(/^transaction-row-/)).toHaveLength(0);
    await view.unmount();

    // (c) A third file: a row with a bad date inside the month range, past the date CHECK of
    // storage-guards. The repository on this base reports it as a stored value problem.
    await restart();
    tmp.remove();
    tmp = makeTempDir();
    mockDir = tmp.path;
    await ledgerDatabase().settled();
    await save('expense', 45000, 'food', '2027-05-19', 'Phở');
    await seed(["'bad-date', 98, 'expense', 12000, 'VND', 'food', '2027-05-32', '', 0, 1"]);
    await render(<App />);
    expect(await screen.findByText(/Mã giao dịch:$/)).toBeOnTheScreen();
    expect(screen.getByText('bad-date')).toBeOnTheScreen();
    expect(screen.queryByText(/₫/)).toBeNull();
    expect(screen.queryAllByTestId(/^transaction-row-/)).toHaveLength(0);
  });

  it('shows the empty Ledger of a new file in both languages', async () => {
    mockClock.today = '2026-12-15' as LocalDate;
    const view = await render(<App />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
    expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Đã thu' }));
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
    await view.unmount();

    deviceLanguage('en');
    await render(<App />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('December 2026')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Spent' })).toBeChecked();
    expect(screen.getByText('No transactions.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('radio', { name: 'Income' }));
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('No transactions.')).toBeOnTheScreen();
  });
});
