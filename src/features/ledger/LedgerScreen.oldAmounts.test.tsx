import { act, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { EntryKind } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import { LedgerScreen } from './LedgerScreen';
import type { LedgerMonthList, LedgerMonthTotals, LedgerOpenerState, LedgerPort } from './ports';
import { day, entry, fakePort, monthKey, monthOf, type FakePort } from './testing/fakePort';

// The literal words of the proposal's Copy table.
const STALLED: Record<Language, string> = {
  vi: 'Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại.',
  en: 'Reading has not finished. Swipe Tallybook away from recent apps, then open it again.',
};
const OLD: Record<Language, string> = { vi: 'Số đang hiện có thể là số cũ.', en: 'The amounts shown may be old.' };
const LANGUAGES: readonly Language[] = ['vi', 'en'];
const OPEN: LedgerOpenerState = { status: 'opening' };
const EMPTY = monthOf([]);
const SAVED = monthOf([entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'saved', seq: 1 })]);
const STORED_PROBLEM = { list: { ok: false, reason: 'stored-value-problem', ids: ['e-7'] } as const, totals: EMPTY.totals };
const OVERFLOW = { list: EMPTY.list, totals: { ok: false, reason: 'overflow' } as const };
const READ_ERROR = { list: { ok: false, reason: 'storage-error' } as const, totals: EMPTY.totals };

type HostNode = {
  readonly props: Record<string, unknown>;
  readonly parent: HostNode | null;
  readonly children: readonly (HostNode | string)[];
};

function Screen({ port, refresh = 0, language = 'vi' }: { port: LedgerPort; refresh?: number; language?: Language }) {
  const [kind, setKind] = useState<EntryKind>('expense');
  return (
    <LedgerScreen port={port} month={monthKey('2027-05')} today={day('2027-05-21')} language={language} kind={kind} onKindChange={setKind} refresh={refresh} />
  );
}

function renderedText(): string {
  return JSON.stringify(screen.toJSON(), (key, value) => (key === 'ListHeaderComponent' || key === 'ListEmptyComponent' ? undefined : value));
}

function textOf(node: HostNode): string {
  return node.children.map((child) => (typeof child === 'string' ? child : textOf(child))).join('');
}

function liveRegion(node: HostNode): HostNode {
  for (let current: HostNode | null = node; current !== null; current = current.parent) {
    if (current.props.accessibilityLiveRegion === 'polite') return current;
  }
  throw new Error('no polite live region above the node');
}

function expectNoOldAmounts(): void {
  expect(screen.queryByTestId('ledger-stalled-old')).toBeNull();
  expect(screen.queryByText(OLD.vi, { exact: false })).toBeNull();
  expect(screen.queryByText(OLD.en, { exact: false })).toBeNull();
}

async function advance(ms: number): Promise<void> {
  await act(() => jest.advanceTimersByTime(ms));
}

async function settle(fake: FakePort, index: number, pair: { list: LedgerMonthList; totals: LedgerMonthTotals }): Promise<void> {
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
});

describe('LedgerScreen old amounts', () => {
  it('adds the old-amount line under a stalled refresh of a kept month', async () => {
    for (const language of LANGUAGES) {
      const fake = fakePort();
      const view = await render(<Screen port={fake.port} language={language} />);
      await settle(fake, 0, EMPTY);
      await view.rerender(<Screen port={fake.port} language={language} refresh={1} />);
      await advance(15_000);
      expect(screen.getByText('0 ₫')).toBeOnTheScreen();

      const stall = screen.getByTestId('ledger-stalled') as unknown as HostNode;
      const old = screen.getByTestId('ledger-stalled-old') as unknown as HostNode;
      expect(textOf(old)).toBe(OLD[language]);
      const stallRegion = liveRegion(stall);
      const oldRegion = liveRegion(old);
      expect(textOf(stallRegion)).toBe(STALLED[language]);
      expect(textOf(oldRegion)).toBe(OLD[language]);
      expect(oldRegion).not.toBe(stallRegion);

      const tree = renderedText();
      const stallAt = tree.indexOf(JSON.stringify(STALLED[language]));
      const oldAt = tree.indexOf(JSON.stringify(OLD[language]));
      expect(stallAt).toBeGreaterThanOrEqual(0);
      expect(oldAt).toBeGreaterThan(stallAt);
      expect(tree.indexOf('"ledger-summary"')).toBeGreaterThan(oldAt);

      await settle(fake, 1, SAVED);
      expect(screen.queryByText(STALLED[language])).toBeNull();
      expectNoOldAmounts();
      await view.unmount();
    }
  });

  it('never adds the old-amount line without kept amounts', async () => {
    for (const language of LANGUAGES) {
      // First reads held.
      const first = fakePort();
      const a = await render(<Screen port={first.port} language={language} />);
      await advance(15_000);
      expect(screen.getByText(STALLED[language])).toBeOnTheScreen();
      expectNoOldAmounts();
      await a.unmount();

      // An opener that stays opening.
      const opening = fakePort({ state: OPEN });
      const b = await render(<Screen port={opening.port} language={language} />);
      await advance(15_000);
      expect(screen.getByText(STALLED[language])).toBeOnTheScreen();
      expectNoOldAmounts();
      await b.unmount();

      // A refresh held over a kept read error.
      const kept = fakePort();
      const c = await render(<Screen port={kept.port} language={language} />);
      await settle(kept, 0, READ_ERROR);
      await c.rerender(<Screen port={kept.port} language={language} refresh={1} />);
      await advance(15_000);
      expect(screen.getByText(STALLED[language])).toBeOnTheScreen();
      expectNoOldAmounts();
      await c.unmount();

      // A refresh held over a kept stored value problem, and over a kept overflow.
      for (const pair of [STORED_PROBLEM, OVERFLOW]) {
        const problem = fakePort();
        const d = await render(<Screen port={problem.port} language={language} />);
        await settle(problem, 0, pair);
        await d.rerender(<Screen port={problem.port} language={language} refresh={1} />);
        await advance(15_000);
        expect(screen.getByText(STALLED[language])).toBeOnTheScreen();
        expectNoOldAmounts();
        await d.unmount();
      }
    }
  });
});
