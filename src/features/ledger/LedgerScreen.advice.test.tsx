import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { EntryKind } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import type { LocalMonth } from '../../shared/rules/localDate';
import { LedgerScreen } from './LedgerScreen';
import type { LedgerMonthList, LedgerMonthTotals, LedgerPort } from './ports';
import { day, entry, fakePort, monthKey, monthOf, type FakePort } from './testing/fakePort';

// The literal words of the proposal's Copy table, not ledgerCopy.
const READ_ERROR: Record<Language, string> = {
  vi: 'Không đọc được tháng này. Nếu vẫn lỗi, hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại.',
  en: 'This month could not be read. If this continues, swipe Tallybook away from recent apps, then open it again.',
};
const STALLED: Record<Language, string> = {
  vi: 'Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại.',
  en: 'Reading has not finished. Swipe Tallybook away from recent apps, then open it again.',
};
const READING: Record<Language, string> = { vi: 'Đang đọc tháng…', en: 'Reading this month…' };
const RETRY: Record<Language, string> = { vi: 'Thử lại', en: 'Try again' };
const SPENT: Record<Language, string> = { vi: 'Đã chi', en: 'Spent' };
const LANGUAGES: readonly Language[] = ['vi', 'en'];

const MAY = monthKey('2027-05');
const JUNE = monthKey('2027-06');

type Pair = { list: LedgerMonthList; totals: LedgerMonthTotals };
const EMPTY = monthOf([]);
const SAVED = monthOf([entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'saved', seq: 1 })]);
const KEPT_PROBLEMS: readonly { name: string; pair: Pair; text: Record<Language, string> }[] = [
  { name: 'read error', pair: { list: { ok: false, reason: 'storage-error' }, totals: EMPTY.totals }, text: READ_ERROR },
  {
    name: 'stored value problem',
    pair: { list: { ok: false, reason: 'stored-value-problem', ids: ['e-7'] }, totals: EMPTY.totals },
    text: { vi: 'e-7', en: 'e-7' },
  },
  {
    name: 'overflow',
    pair: { list: EMPTY.list, totals: { ok: false, reason: 'overflow' } },
    text: { vi: 'Tổng của tháng này quá lớn để hiển thị.', en: "This month's total is too large to show." },
  },
];

type ScreenProps = { port: LedgerPort; month?: LocalMonth; refresh?: number; language?: Language };

function Screen({ port, month = MAY, refresh = 0, language = 'vi' }: ScreenProps) {
  const [kind, setKind] = useState<EntryKind>('expense');
  return (
    <LedgerScreen port={port} month={month} today={day('2027-05-21')} language={language} kind={kind} onKindChange={setKind} refresh={refresh} />
  );
}

/** The rendered text in tree order; the list's header and empty props are skipped. */
function renderedText(): string {
  return JSON.stringify(screen.toJSON(), (key, value) => (key === 'ListHeaderComponent' || key === 'ListEmptyComponent' ? undefined : value));
}

function stallShown(language: Language): boolean {
  return screen.queryByText(STALLED[language]) !== null;
}

/** The stall line comes before `text` in the rendered tree. */
function expectStallAbove(language: Language, text: string): void {
  const tree = renderedText();
  const stall = tree.indexOf(JSON.stringify(STALLED[language]));
  const target = tree.indexOf(JSON.stringify(text).slice(0, -1));
  expect(stall).toBeGreaterThanOrEqual(0);
  expect(target).toBeGreaterThan(stall);
}

function expectStallBelow(language: Language, text: string): void {
  const tree = renderedText();
  const stall = tree.indexOf(JSON.stringify(STALLED[language]));
  const target = tree.indexOf(JSON.stringify(text));
  expect(target).toBeGreaterThanOrEqual(0);
  expect(stall).toBeGreaterThan(target);
}

async function advance(ms: number): Promise<void> {
  await act(() => jest.advanceTimersByTime(ms));
}

async function settle(fake: FakePort, index: number, pair: Pair): Promise<void> {
  await act(() => {
    fake.lists[index].settle(pair.list);
    fake.totals[index].settle(pair.totals);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('LedgerScreen advice', () => {
  it('advises swiping the app away after a read error and a read held for 15 s', async () => {
    for (const language of LANGUAGES) {
      // A read error shows the error with the swipe-away advice and a retry.
      const failing = fakePort({ data: () => ({ list: { ok: false, reason: 'storage-error' }, totals: EMPTY.totals }) });
      const first = await render(<Screen port={failing.port} language={language} />);
      await act(async () => {});
      expect(screen.getByText(READ_ERROR[language])).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: RETRY[language] })).toBeOnTheScreen();
      await first.unmount();

      // First reads held: no line at 14.9 s, the line below the reading message at 15 s, gone after they settle.
      const held = fakePort();
      const view = await render(<Screen port={held.port} language={language} />);
      await advance(14_900);
      expect(stallShown(language)).toBe(false);
      await advance(100);
      expect(screen.getByText(READING[language])).toBeOnTheScreen();
      expectStallBelow(language, READING[language]);
      await settle(held, 0, EMPTY);
      expect(stallShown(language)).toBe(false);
      expect(screen.getByText('0 ₫')).toBeOnTheScreen();

      // A refresh held: the old snapshot stays, the line above it at 15 s, gone after it settles.
      await view.rerender(<Screen port={held.port} language={language} refresh={1} />);
      await advance(14_900);
      expect(stallShown(language)).toBe(false);
      expect(screen.getByText('0 ₫')).toBeOnTheScreen();
      await advance(100);
      expect(screen.getByText('0 ₫')).toBeOnTheScreen();
      expect(screen.queryByText(READING[language])).toBeNull();
      expectStallAbove(language, SPENT[language]);
      await settle(held, 1, SAVED);
      expect(stallShown(language)).toBe(false);
      expect(screen.getByText(language === 'vi' ? '45.000 ₫' : '45,000 ₫')).toBeOnTheScreen();
      await view.unmount();
    }
  });

  it('shows the stall line above every kept problem at 15 s', async () => {
    for (const language of LANGUAGES) {
      for (const problem of KEPT_PROBLEMS) {
        const fake = fakePort();
        const view = await render(<Screen port={fake.port} language={language} />);
        await settle(fake, 0, problem.pair);
        const text = problem.text[language];
        expect(screen.getByText(text, { exact: problem.name !== 'stored value problem' })).toBeOnTheScreen();

        await view.rerender(<Screen port={fake.port} language={language} refresh={1} />);
        await advance(14_900);
        expect(stallShown(language)).toBe(false);
        await advance(100);
        expect(screen.getByText(text, { exact: problem.name !== 'stored value problem' })).toBeOnTheScreen();
        expectStallAbove(language, text);
        await settle(fake, 1, SAVED);
        expect(stallShown(language)).toBe(false);
        await view.unmount();
      }
    }
  });

  it('counts 15 s from the start of the reads', async () => {
    // The opener is opening for 10 s, then ready.
    const opening = fakePort({ state: { status: 'opening' } });
    const first = await render(<Screen port={opening.port} />);
    await advance(10_000);
    await act(() => opening.setState({ status: 'ready' }));
    await advance(14_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expect(stallShown('vi')).toBe(true);
    await first.unmount();

    // Reads started by a retry and held for 15 s.
    const retried = fakePort();
    const second = await render(<Screen port={retried.port} />);
    await settle(retried, 0, KEPT_PROBLEMS[0].pair);
    await fireEvent.press(screen.getByRole('button', { name: RETRY.vi }));
    expect(screen.getByText(READING.vi)).toBeOnTheScreen();
    await advance(14_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expectStallBelow('vi', READING.vi);
    await second.unmount();

    // A refresh that replaces held first reads starts its own 15 s.
    const replaced = fakePort();
    const third = await render(<Screen port={replaced.port} />);
    await advance(10_000);
    await third.rerender(<Screen port={replaced.port} refresh={1} />);
    await advance(5_000);
    expect(stallShown('vi')).toBe(false);
    await advance(9_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expectStallBelow('vi', READING.vi);
    await third.unmount();

    // A refresh held for 10 s, then replaced by a second one.
    const twice = fakePort();
    const fourth = await render(<Screen port={twice.port} />);
    await settle(twice, 0, EMPTY);
    await fourth.rerender(<Screen port={twice.port} refresh={1} />);
    await advance(10_000);
    await fourth.rerender(<Screen port={twice.port} refresh={2} />);
    await advance(5_000);
    expect(stallShown('vi')).toBe(false);
    await advance(9_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expectStallAbove('vi', SPENT.vi);
    await fourth.unmount();
  });

  it('removes the line at once on a month change and starts a new 15 s', async () => {
    const fake = fakePort();
    const view = await render(<Screen port={fake.port} />);
    await advance(15_000);
    expect(stallShown('vi')).toBe(true);
    await view.rerender(<Screen port={fake.port} month={JUNE} />);
    expect(stallShown('vi')).toBe(false);
    await advance(14_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expect(stallShown('vi')).toBe(true);

    // A month change while reads have been held for 10 s.
    await view.rerender(<Screen port={fake.port} month={MAY} />);
    await advance(10_000);
    await view.rerender(<Screen port={fake.port} month={JUNE} />);
    await advance(5_000);
    expect(stallShown('vi')).toBe(false);
    await advance(9_900);
    expect(stallShown('vi')).toBe(false);
    await advance(100);
    expect(stallShown('vi')).toBe(true);
    await view.unmount();
  });

  it('clears the stall timer when the reads settle', async () => {
    // First reads settle at 1 s; a minute later no stall line has come.
    const fake = fakePort();
    const view = await render(<Screen port={fake.port} />);
    await advance(1_000);
    await settle(fake, 0, EMPTY);
    await advance(60_000);
    expect(stallShown('vi')).toBe(false);
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();

    // A refresh settles at 1 s; a minute later no stall line has come either.
    await view.rerender(<Screen port={fake.port} refresh={1} />);
    await advance(1_000);
    await settle(fake, 1, SAVED);
    await advance(60_000);
    expect(stallShown('vi')).toBe(false);
    expect(screen.getByText('45.000 ₫')).toBeOnTheScreen();
    await view.unmount();
  });

  it('removes a stall line that shows when the opener leaves ready', async () => {
    // First reads held: the line shows below the reading message, then the opener closes.
    const first = fakePort();
    const view = await render(<Screen port={first.port} />);
    await advance(15_000);
    expect(stallShown('vi')).toBe(true);
    await act(() => first.setState({ status: 'closed' }));
    expect(stallShown('vi')).toBe(false);
    expect(screen.getByText('Sổ đã đóng. Hãy mở lại ứng dụng.')).toBeOnTheScreen();
    await advance(60_000);
    expect(stallShown('vi')).toBe(false);
    await view.unmount();

    // A held refresh: the line shows above the kept snapshot, then the opener fails.
    const second = fakePort();
    const kept = await render(<Screen port={second.port} />);
    await settle(second, 0, EMPTY);
    await kept.rerender(<Screen port={second.port} refresh={1} />);
    await advance(15_000);
    expect(stallShown('vi')).toBe(true);
    await act(() => second.setState({ status: 'failed', error: new Error('x') }));
    expect(stallShown('vi')).toBe(false);
    expect(screen.getByText('Không mở được sổ.')).toBeOnTheScreen();
    await kept.unmount();
  });

  it('clears the stall timer on unmount and when the opener leaves ready', async () => {
    const errors = jest.spyOn(console, 'error');

    /** Leaves at 5 s and reads the timer count when 14,999 ms have passed since the reads started. */
    async function countAfterLeaving(held: boolean, leave: 'unmount' | 'closed'): Promise<number> {
      const fake = held ? fakePort() : fakePort({ data: () => monthOf([]) });
      const view = await render(<Screen port={fake.port} />);
      await advance(5_000);
      if (leave === 'closed') {
        await act(() => fake.setState({ status: 'closed' }));
      } else {
        await view.unmount();
      }
      await advance(9_999);
      const count = jest.getTimerCount();
      if (leave === 'closed') {
        // However far the clock runs, no stall line comes.
        await advance(60_000);
        expect(stallShown('vi')).toBe(false);
        expect(screen.getByText('Sổ đã đóng. Hãy mở lại ứng dụng.')).toBeOnTheScreen();
        await view.unmount();
      } else {
        await advance(60_000);
      }
      return count;
    }

    for (const leave of ['unmount', 'closed'] as const) {
      const held = await countAfterLeaving(true, leave);
      const answered = await countAfterLeaving(false, leave);
      expect(held).toBeLessThanOrEqual(answered);
    }
    expect(errors).not.toHaveBeenCalled();
  });
});
