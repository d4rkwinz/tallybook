import { act, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { EntryKind } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import { LedgerScreen } from './LedgerScreen';
import type { LedgerMonthList, LedgerMonthTotals, LedgerOpenerState, LedgerPort } from './ports';
import { day, fakePort, monthKey, monthOf, type FakePort } from './testing/fakePort';

// The literal words of the proposal's Copy table.
const STALLED: Record<Language, string> = {
  vi: 'Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại.',
  en: 'Reading has not finished. Swipe Tallybook away from recent apps, then open it again.',
};
const OPENING: Record<Language, string> = { vi: 'Đang mở sổ…', en: 'Opening your ledger…' };
const READING: Record<Language, string> = { vi: 'Đang đọc tháng…', en: 'Reading this month…' };
const LANGUAGES: readonly Language[] = ['vi', 'en'];
const OPEN: LedgerOpenerState = { status: 'opening' };
const EMPTY = monthOf([]);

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

function stallShown(language: Language): boolean {
  return screen.queryByText(STALLED[language]) !== null;
}

/** The stall line, with its testID and its own region, comes after `text` in the tree. */
function expectStallBelow(language: Language, text: string): void {
  const node = screen.getByTestId('ledger-stalled') as unknown as HostNode;
  expect(textOf(node)).toBe(STALLED[language]);
  expect(textOf(liveRegion(node))).toBe(STALLED[language]);
  const tree = renderedText();
  const target = tree.indexOf(JSON.stringify(text));
  expect(target).toBeGreaterThanOrEqual(0);
  expect(tree.indexOf(JSON.stringify(STALLED[language]))).toBeGreaterThan(target);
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
  jest.restoreAllMocks();
});

describe('LedgerScreen while the ledger opens', () => {
  it('advises swiping after 15 s of opening', async () => {
    for (const language of LANGUAGES) {
      const fake = fakePort({ state: OPEN });
      const view = await render(<Screen port={fake.port} language={language} />);
      await advance(14_999);
      expect(stallShown(language)).toBe(false);
      await advance(1);
      expectStallBelow(language, OPENING[language]);
      await view.unmount();
    }
  });

  it('keeps or starts the advice when the connection is replaced', async () => {
    for (const language of LANGUAGES) {
      // (a) A held refresh shows the line above the kept month; the connection is then replaced.
      const kept = fakePort();
      const first = await render(<Screen port={kept.port} language={language} />);
      await settle(kept, 0, EMPTY);
      await first.rerender(<Screen port={kept.port} language={language} refresh={1} />);
      await advance(15_000);
      expect(stallShown(language)).toBe(true);
      expect(screen.getByText('0 ₫')).toBeOnTheScreen();
      await act(() => kept.setState(OPEN));
      expectStallBelow(language, OPENING[language]);
      await advance(60_000);
      expectStallBelow(language, OPENING[language]);
      await first.unmount();

      // (b) An open that stalled, then ready and settled reads; 5 s later the connection is replaced.
      const again = fakePort({ state: OPEN });
      const second = await render(<Screen port={again.port} language={language} />);
      await advance(20_000);
      expect(stallShown(language)).toBe(true);
      await act(() => again.setState({ status: 'ready' }));
      await settle(again, 0, EMPTY);
      await advance(5_000);
      expect(stallShown(language)).toBe(false);
      await act(() => again.setState(OPEN));
      await advance(14_999);
      expect(stallShown(language)).toBe(false);
      await advance(1);
      expectStallBelow(language, OPENING[language]);
      await second.unmount();
    }
  });

  it('removes the advice and its timer when opening ends or the screen unmounts', async () => {
    const errors = jest.spyOn(console, 'error');

    // (a) Ready after 20 s with the reads held: gone at once, back 15 s after the reads started.
    const ready = fakePort({ state: OPEN });
    const first = await render(<Screen port={ready.port} />);
    await advance(20_000);
    expect(stallShown('vi')).toBe(true);
    await act(() => ready.setState({ status: 'ready' }));
    expect(stallShown('vi')).toBe(false);
    await advance(14_999);
    expect(stallShown('vi')).toBe(false);
    await advance(1);
    expectStallBelow('vi', READING.vi);
    await first.unmount();

    // (b) Failed after 20 s: gone at once and for good.
    const failedLate = fakePort({ state: OPEN });
    const second = await render(<Screen port={failedLate.port} />);
    await advance(20_000);
    expect(stallShown('vi')).toBe(true);
    await act(() => failedLate.setState({ status: 'failed', error: new Error('x') }));
    expect(stallShown('vi')).toBe(false);
    await advance(60_000);
    expect(stallShown('vi')).toBe(false);
    await second.unmount();

    // (c) Failed 10 s into opening: no line ever.
    const failedEarly = fakePort({ state: OPEN });
    const third = await render(<Screen port={failedEarly.port} />);
    await advance(10_000);
    await act(() => failedEarly.setState({ status: 'failed', error: new Error('x') }));
    await advance(5_000);
    expect(stallShown('vi')).toBe(false);
    await advance(55_000);
    expect(stallShown('vi')).toBe(false);
    await third.unmount();

    // (d) Unmounted 10 s into opening: no timer left beyond that of a closed opener.
    async function countAfterUnmount(state: LedgerOpenerState): Promise<number> {
      const fake = fakePort({ state });
      const view = await render(<Screen port={fake.port} />);
      await advance(10_000);
      await view.unmount();
      const count = jest.getTimerCount();
      await advance(60_000);
      return count;
    }
    const opening = await countAfterUnmount(OPEN);
    const closed = await countAfterUnmount({ status: 'closed' });
    expect(opening).toBeLessThanOrEqual(closed);
    expect(errors).not.toHaveBeenCalled();
  });
});
