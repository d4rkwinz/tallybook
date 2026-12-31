import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { entryCopy } from '../../shared/i18n/entryCopy';
import { CATEGORY_CODES } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import { expectNoControls, findControls, type ControlNode } from '../../testing/controls';
import type { LedgerEntry, LedgerMonthList, LedgerMonthTotals, LedgerOpenerState } from './ports';
import { day, entry, f1, fakePort, Ledger, monthKey, monthOf, renderLedger } from './testing/fakePort';

const SPENT: Record<Language, string> = { vi: 'Đã chi', en: 'Spent' };
const INCOME: Record<Language, string> = { vi: 'Đã thu', en: 'Income' };

async function showMonth(entries: readonly LedgerEntry[], props: Parameters<typeof renderLedger>[0] extends infer P ? Omit<P, 'port'> : never = {}) {
  const fake = fakePort({ data: () => monthOf(entries) });
  const view = await renderLedger({ port: fake.port, ...props });
  await screen.findAllByText(/₫/);
  return { fake, view };
}

function dayHeader(name: string) {
  return screen.getByLabelText(name);
}

function headerNames(): string[] {
  return screen
    .queryAllByLabelText(/./)
    .filter((node) => node.props.accessible === true && node.props.accessibilityRole === undefined && !String(node.props.testID ?? '').startsWith('transaction-row'))
    .map((node) => String(node.props.accessibilityLabel));
}

function rowNames(): string[] {
  return screen.queryAllByTestId(/^transaction-row-[^-]+.*$/).filter((node) => !String(node.props.testID).endsWith('-badge')).map((node) => String(node.props.accessibilityLabel));
}

async function selectKind(language: Language, kind: 'expense' | 'income') {
  await fireEvent.press(screen.getByRole('radio', { name: kind === 'expense' ? SPENT[language] : INCOME[language] }));
}

function controlNodes(): ControlNode[] {
  const root = screen.root as unknown as ControlNode;
  return [root, ...root.queryAll(() => true)].filter((node) => findControls({ root: { type: node.type, props: node.props, queryAll: () => [] } }).length > 0);
}

describe('LedgerScreen month', () => {
  it.each(['vi', 'en'] as const)('shows F1 by day under each kind toggle in both languages', async (language) => {
    await showMonth(f1(), { language });
    const vi = language === 'vi';
    expect(screen.getByRole('radio', { name: SPENT[language] })).toBeChecked();
    expect(screen.getByText(vi ? '170.000 ₫' : '170,000 ₫')).toBeOnTheScreen();
    // The colours come from the rendered tree: a navy summary with a white total.
    expect(StyleSheet.flatten(screen.getByTestId('ledger-summary').props.style).backgroundColor).toBe('#10213D');
    expect(StyleSheet.flatten(screen.getByText(vi ? '170.000 ₫' : '170,000 ₫').props.style).color).toBe('#FFFFFF');
    expect(headerNames()).toEqual(vi ? ['Hôm qua, 125.000 ₫', '19 tháng 5, 45.000 ₫'] : ['Yesterday, 125,000 ₫', 'May 19, 45,000 ₫']);
    for (const name of headerNames()) {
      const header = dayHeader(name);
      expect(header.props.accessible).toBe(true);
      expect(header.children[0]).toMatchObject({ props: { importantForAccessibility: 'no-hide-descendants', accessibilityElementsHidden: true } });
    }
    expect(rowNames()).toEqual(
      vi ? ['Điện nước, Sinh hoạt, Chi 125.000 ₫', 'Phở, Ăn uống, Chi 45.000 ₫'] : ['Điện nước, Household, Expense 125,000 ₫', 'Phở, Food, Expense 45,000 ₫'],
    );

    await selectKind(language, 'income');
    expect(screen.getByRole('radio', { name: INCOME[language] })).toBeChecked();
    expect(screen.getByText(vi ? '900.000 ₫' : '900,000 ₫')).toBeOnTheScreen();
    expect(headerNames()).toEqual(vi ? ['18 tháng 5, 900.000 ₫'] : ['May 18, 900,000 ₫']);
    expect(rowNames()).toEqual(vi ? ['Lương, Thu nhập, Thu 900.000 ₫'] : ['Lương, Income 900,000 ₫']);
  });

  it('keeps the stored order and sums each day with checked math', async () => {
    const rows = [
      entry('2027-05-20', 'expense', 10000, 'food', 'Ba', { id: 'seq-3', seq: 3, createdAt: 300 } as Partial<LedgerEntry>),
      entry('2027-05-20', 'expense', 20000, 'transport', 'Bốn', { id: 'seq-4', seq: 4, createdAt: 100 } as Partial<LedgerEntry>),
      entry('2027-05-18', 'expense', 5000, 'other', 'Năm', { id: 'seq-5', seq: 5 }),
    ];
    await showMonth(rows);
    expect(headerNames()).toEqual(['Hôm qua, 30.000 ₫', '18 tháng 5, 5.000 ₫']);
    expect(rowNames()).toEqual(['Bốn, Di chuyển, Chi 20.000 ₫', 'Ba, Ăn uống, Chi 10.000 ₫', 'Năm, Khác, Chi 5.000 ₫']);

    // A day whose sum is not a safe integer shows its label alone.
    const huge = [
      entry('2027-05-19', 'expense', 9007199254740000, 'food', 'A', { id: 'h-1', seq: 1 }),
      entry('2027-05-19', 'expense', 9007199254740000, 'food', 'B', { id: 'h-2', seq: 2 }),
    ];
    const fake = fakePort({ data: () => ({ list: { ok: true, entries: huge }, totals: { ok: true, expense: 0, income: 0 } }) });
    await renderLedger({ port: fake.port });
    expect(await screen.findByLabelText('19 tháng 5')).toBeOnTheScreen();
    expect(screen.getByLabelText('19 tháng 5').props.accessibilityLabel).toBe('19 tháng 5');
    expect(screen.queryByText(/NaN|undefined/)).toBeNull();
  });

  it('shows zero and the empty message for a kind without rows', async () => {
    await showMonth([entry('2027-05-18', 'income', 900000, 'income', 'Lương', { id: 'only-income', seq: 1 })]);
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
    await selectKind('vi', 'income');
    expect(screen.getByText('900.000 ₫')).toBeOnTheScreen();
    expect(screen.getByTestId('transaction-row-only-income')).toBeOnTheScreen();
    expect(screen.queryByText('Không có giao dịch.')).toBeNull();

    for (const language of ['vi', 'en'] as const) {
      await showMonth([], { language });
      for (const kind of ['expense', 'income'] as const) {
        await selectKind(language, kind);
        expect(screen.getByText('0 ₫')).toBeOnTheScreen();
        expect(screen.getByText(language === 'vi' ? 'Không có giao dịch.' : 'No transactions.')).toBeOnTheScreen();
      }
    }
  });

  it('sums a day by the shown kind only', async () => {
    const rows = [
      entry('2027-05-18', 'income', 100000, 'income', 'Thưởng', { id: 'm-1', seq: 1 }),
      entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'm-2', seq: 2 }),
      entry('2027-05-19', 'expense', 5000, 'transport', 'Xe buýt', { id: 'm-3', seq: 3 }),
      entry('2027-05-19', 'income', 900000, 'income', 'Salary', { id: 'm-4', seq: 4 }),
    ];
    for (const language of ['vi', 'en'] as const) {
      await showMonth(rows, { language });
      const vi = language === 'vi';
      expect(headerNames()).toEqual([vi ? '19 tháng 5, 50.000 ₫' : 'May 19, 50,000 ₫']);
      expect(screen.queryByLabelText(/^(18 tháng 5|May 18)/)).toBeNull();
      expect(rowNames()).toHaveLength(2);
      await selectKind(language, 'income');
      expect(headerNames()).toEqual(vi ? ['19 tháng 5, 900.000 ₫', '18 tháng 5, 100.000 ₫'] : ['May 19, 900,000 ₫', 'May 18, 100,000 ₫']);
      expect(rowNames()).toHaveLength(2);
    }
  });

  it('labels days from today, across midnight and for other months', async () => {
    // (1) Today, with its sum.
    await showMonth([entry('2027-05-21', 'expense', 45000, 'food', 'Phở', { id: 't-1', seq: 1 })]);
    expect(headerNames()).toEqual(['Hôm nay, 45.000 ₫']);
    await showMonth([entry('2027-05-21', 'expense', 45000, 'food', 'Phở', { id: 't-1', seq: 1 })], { language: 'en' });
    expect(headerNames()).toEqual(['Today, 45,000 ₫']);

    // (2) Labels follow today at render time, from the same snapshot.
    const rows = [
      entry('2027-05-21', 'expense', 1000, 'food', 'A', { id: 'd-21', seq: 3 }),
      entry('2027-05-20', 'expense', 2000, 'food', 'B', { id: 'd-20', seq: 2 }),
    ];
    const fake = fakePort({ data: () => monthOf(rows) });
    const view = await render(<Ledger port={fake.port} today={day('2027-05-21')} />);
    await screen.findAllByText(/₫/);
    expect(headerNames()).toEqual(['Hôm nay, 1.000 ₫', 'Hôm qua, 2.000 ₫']);
    await view.rerender(<Ledger port={fake.port} today={day('2027-05-22')} />);
    expect(headerNames()).toEqual(['Hôm qua, 1.000 ₫', '20 tháng 5, 2.000 ₫']);
    expect(fake.calls).toEqual(['list 2027-05', 'totals 2027-05']);

    // (3) Across a year boundary.
    const december = [
      entry('2026-12-31', 'expense', 1000, 'food', 'A', { id: 'y-31', seq: 2 }),
      entry('2026-12-30', 'expense', 2000, 'food', 'B', { id: 'y-30', seq: 1 }),
    ];
    await showMonth(december, { month: monthKey('2026-12'), today: day('2027-01-01') });
    expect(headerNames()).toEqual(['Hôm qua, 1.000 ₫', '30 tháng 12, 2.000 ₫']);
    await showMonth(december, { month: monthKey('2026-12'), today: day('2027-01-01'), language: 'en' });
    expect(headerNames()).toEqual(['Yesterday, 1,000 ₫', 'December 30, 2,000 ₫']);

    // (4) The same day two years earlier is not today; the month label carries its year.
    await showMonth([entry('2025-05-21', 'expense', 1000, 'food', 'A', { id: 'old', seq: 1 })], { month: monthKey('2025-05') });
    expect(headerNames()).toEqual(['21 tháng 5, 1.000 ₫']);
    expect(screen.getByText('Tháng 5, 2025')).toBeOnTheScreen();
    await showMonth([entry('2025-05-21', 'expense', 1000, 'food', 'A', { id: 'old', seq: 1 })], { month: monthKey('2025-05'), language: 'en' });
    expect(headerNames()).toEqual(['May 21, 1,000 ₫']);

    // (5) A date after today gets the plain label.
    await showMonth([entry('2027-05-22', 'expense', 1000, 'food', 'A', { id: 'later', seq: 1 })]);
    expect(headerNames()).toEqual(['22 tháng 5, 1.000 ₫']);
  });

  it('has no control but the toggle and the retry', async () => {
    await showMonth(f1());
    expect(controlNodes().map((node) => node.props.accessibilityRole)).toEqual(['radio', 'radio']);
    for (const row of screen.getAllByTestId(/^transaction-row-f1/).filter((node) => !String(node.props.testID).endsWith('-badge'))) {
      expectNoControls({ root: row as unknown as ControlNode });
    }
    for (const name of headerNames()) {
      expectNoControls({ root: dayHeader(name) as unknown as ControlNode });
    }

    const states: readonly [LedgerOpenerState, { list: LedgerMonthList; totals: LedgerMonthTotals } | undefined, string[]][] = [
      [{ status: 'failed', error: new Error('x') }, undefined, ['button']],
      [{ status: 'ready' }, { list: { ok: false, reason: 'storage-error' }, totals: { ok: true, expense: 0, income: 0 } }, ['button']],
      [{ status: 'opening' }, undefined, []],
      [{ status: 'ready' }, undefined, []],
      [{ status: 'too-new', version: 2 }, undefined, []],
      [{ status: 'closed' }, undefined, []],
      [{ status: 'ready' }, { list: { ok: false, reason: 'stored-value-problem', ids: ['e-7'] }, totals: { ok: true, expense: 0, income: 0 } }, []],
    ];
    for (const [state, data, roles] of states) {
      const fake = fakePort({ state, data: data && (() => data) });
      await renderLedger({ port: fake.port });
      await act(async () => {});
      expect(controlNodes().map((node) => node.props.accessibilityRole)).toEqual(roles);
    }
  });

  it("maps every category code to the row's title, caption and name", async () => {
    for (const language of ['vi', 'en'] as const) {
      const copy = entryCopy[language];
      for (const code of CATEGORY_CODES) {
        const kind = code === 'income' ? 'income' : 'expense';
        for (const description of ['Ghi chú', '']) {
          await showMonth([entry('2027-05-19', kind, 45000, code, description, { id: `c-${code}`, seq: 1 })], { language, kind });
          const name = copy.categories[code];
          const row = within(screen.getByTestId(`transaction-row-c-${code}`));
          expect(row.getAllByText(name)).toHaveLength(1);
          if (description !== '') expect(row.getByText(description)).toBeOnTheScreen();
        }
      }
    }

    await showMonth(f1(), { language: 'en' });
    expect(screen.getByText('Điện nước')).toBeOnTheScreen();
    expect(screen.getByText('Household')).toBeOnTheScreen();
    expect(screen.getByTestId('transaction-row-f1-household')).toHaveTextContent('Điện nướcHousehold−125,000 ₫');
    await showMonth(f1());
    expect(screen.getByTestId('transaction-row-f1-household')).toHaveTextContent('Điện nướcSinh hoạt−125.000 ₫');
    await selectKind('vi', 'income');
    expect(screen.getByTestId('transaction-row-f1-income')).toHaveTextContent('LươngThu nhập+900.000 ₫');
    expect(screen.getAllByLabelText('Lương, Thu nhập, Thu 900.000 ₫')).toHaveLength(1);
  });

  it('never truncates an amount and keeps every row reachable', async () => {
    const big = Array.from({ length: 10 }, (_, index) => entry('2027-05-19', 'expense', 9999999999, 'other', `Lớn ${index}`, { id: `b-${index}`, seq: index + 1 }));
    const fake = fakePort({ data: () => ({ list: monthOf(big).list, totals: { ok: true, expense: 99999999990, income: 0 } }) });
    await renderLedger({ port: fake.port });
    expect(await screen.findByText('99.999.999.990 ₫')).toBeOnTheScreen();
    expect(headerNames()).toEqual(['19 tháng 5, 99.999.999.990 ₫']);
    const texts = (screen.root as unknown as ControlNode).queryAll((node) => node.type === 'Text');
    for (const node of texts) {
      expect(node.props.numberOfLines).toBeUndefined();
      expect(node.props.ellipsizeMode).toBeUndefined();
    }

    // 120 rows over 40 days: one vertical SectionList holds the header, the toggle, the total and the rows.
    const many: LedgerEntry[] = [];
    for (let index = 0; index < 120; index += 1) {
      const date = new Array(40).fill(0).map((_, offset) => offset)[Math.floor(index / 3)];
      const dayNumber = 21 - date;
      const localDate = dayNumber >= 1 ? `2027-05-${String(dayNumber).padStart(2, '0')}` : `2027-04-${String(30 + dayNumber).padStart(2, '0')}`;
      many.push(entry(localDate, 'expense', 1000, 'food', `Mục ${index}`, { id: `n-${index}`, seq: 1000 - index }));
    }
    const long = fakePort({ data: () => monthOf(many) });
    await renderLedger({ port: long.port });
    await screen.findAllByText(/₫/);
    const list = screen.getByTestId('ledger-list');
    expect(list.props.horizontal).toBeFalsy();
    expect(list.props.scrollEnabled).not.toBe(false);
    // stickySectionHeadersEnabled={false} reaches the host scroll view as no sticky header.
    expect(list.props.stickyHeaderIndices ?? []).toEqual([]);
    expect(list).toContainElement(screen.getByRole('radio', { name: 'Đã chi' }));
    expect(list).toContainElement(screen.getByText('120.000 ₫'));

    const last = '12 tháng 4, 3.000 ₫';
    // The list renders only the rows near the screen at first.
    expect(screen.queryByLabelText(last)).toBeNull();
    await fireEvent(list, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 800 } } });
    for (let pass = 0; pass < 60 && screen.queryByLabelText(last) === null; pass += 1) {
      await fireEvent(list, 'contentSizeChange', 360, 60 * 200);
      await fireEvent.scroll(list, {
        nativeEvent: {
          contentOffset: { x: 0, y: 60 * 200 },
          contentSize: { width: 360, height: 60 * 200 },
          layoutMeasurement: { width: 360, height: 800 },
        },
      });
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    }
    expect(screen.getByLabelText(last)).toBeOnTheScreen();
  });
});

