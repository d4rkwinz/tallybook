import { act, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { ledgerCopy, ledgerStalledCopy } from '../../shared/i18n/ledgerCopy';
import type { EntryKind } from '../../shared/rules/entry';
import { LedgerScreen } from './LedgerScreen';
import type { LedgerMonthList, LedgerMonthTotals, LedgerOpenerState, LedgerPort } from './ports';
import { day, entry, fakePort, monthKey, monthOf, type FakePort } from './testing/fakePort';

type HostNode = {
  readonly type: unknown;
  readonly props: Record<string, unknown>;
  readonly parent: HostNode | null;
  readonly children: readonly (HostNode | string)[];
};

const copy = ledgerCopy.vi;
const STALLED = ledgerStalledCopy.vi;
const EMPTY = monthOf([]);
const SAVED = monthOf([entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'saved', seq: 1 })]);
const STATE_MESSAGES = [copy.opening, copy.reading, copy.failed, copy.tooNew, copy.closed, copy.readError, copy.storedValueProblem, copy.overflow, STALLED];

function Screen({ port, refresh = 0 }: { port: LedgerPort; refresh?: number }) {
  const [kind, setKind] = useState<EntryKind>('expense');
  return <LedgerScreen port={port} month={monthKey('2027-05')} today={day('2027-05-21')} language="vi" kind={kind} onKindChange={setKind} refresh={refresh} />;
}

function nodeOf(text: string): HostNode {
  return screen.getByText(text) as unknown as HostNode;
}

/** The nearest element at or above `node` that is a polite live region. */
function liveRegion(node: HostNode): HostNode {
  for (let current: HostNode | null = node; current !== null; current = current.parent) {
    if (current.props.accessibilityLiveRegion === 'polite') return current;
  }
  throw new Error('no polite live region above the node');
}

function descendants(node: HostNode): HostNode[] {
  return node.children.flatMap((child) => (typeof child === 'string' ? [] : [child, ...descendants(child)]));
}

function textOf(node: HostNode): string {
  return node.children.map((child) => (typeof child === 'string' ? child : textOf(child))).join('');
}

/** The region holds `message` and no other state message, no row and no kind toggle. */
function expectOwnRegion(message: string): HostNode {
  const region = liveRegion(nodeOf(message));
  const text = textOf(region);
  expect(text).toContain(message);
  for (const other of STATE_MESSAGES) {
    if (other !== message) expect(text).not.toContain(other);
  }
  const inside = [region, ...descendants(region)];
  expect(inside.filter((node) => String(node.props.testID ?? '').startsWith('transaction-row'))).toEqual([]);
  expect(inside.filter((node) => node.props.accessibilityRole === 'radio' || node.props.accessibilityRole === 'radiogroup')).toEqual([]);
  return region;
}

/** No element at or above `node` is a live region of any kind. */
function expectOutsideLiveRegions(node: HostNode): void {
  for (let current: HostNode | null = node; current !== null; current = current.parent) {
    const region = current.props.accessibilityLiveRegion;
    expect(region === undefined || region === 'none').toBe(true);
  }
}

function totalRegion(total: string): HostNode {
  const region = liveRegion(nodeOf(total));
  expect(textOf(region)).toBe(total);
  expect(descendants(region).filter((node) => node.props.accessibilityRole === 'radio')).toEqual([]);
  return region;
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

describe('LedgerScreen live regions', () => {
  it('puts every state message and the total in a polite live region', async () => {
    // Opening, then ready: the reading message, then the month and a refresh.
    const fake = fakePort({ state: { status: 'opening' } });
    const view = await render(<Screen port={fake.port} />);
    expectOwnRegion(copy.opening);
    await act(() => fake.setState({ status: 'ready' }));
    expectOwnRegion(copy.reading);

    // Stalled below the reading message: its own region, not the reading message's.
    await act(() => jest.advanceTimersByTime(15_000));
    const readingRegion = expectOwnRegion(copy.reading);
    const stallBelow = expectOwnRegion(STALLED);
    expect(textOf(stallBelow)).toBe(STALLED);
    expect(stallBelow).not.toBe(readingRegion);

    await settle(fake, 0, EMPTY);
    totalRegion('0 ₫');

    // Stalled above a kept snapshot during a held refresh: its own region, not the total's.
    await view.rerender(<Screen port={fake.port} refresh={1} />);
    await act(() => jest.advanceTimersByTime(15_000));
    const stallAbove = expectOwnRegion(STALLED);
    expect(textOf(stallAbove)).toBe(STALLED);
    expect(stallAbove).not.toBe(totalRegion('0 ₫'));

    await settle(fake, 1, SAVED);
    expect(totalRegion('45.000 ₫')).toBeTruthy();

    // The kind toggle, its radios and the rows sit in no live region at all.
    const radios = screen.getAllByRole('radio') as unknown as HostNode[];
    expect(radios).toHaveLength(2);
    for (const radio of radios) expectOutsideLiveRegions(radio);
    expectOutsideLiveRegions(screen.getByTestId('transaction-row-saved') as unknown as HostNode);
    expectOutsideLiveRegions(screen.getByLabelText(/19 tháng 5/) as unknown as HostNode);
    await view.unmount();

    // Failed, too new and closed openers.
    const openers: [LedgerOpenerState, string][] = [
      [{ status: 'failed', error: new Error('x') }, copy.failed],
      [{ status: 'too-new', version: 2 }, copy.tooNew],
      [{ status: 'closed' }, copy.closed],
    ];
    for (const [state, message] of openers) {
      const opener = fakePort({ state });
      const shown = await render(<Screen port={opener.port} />);
      expectOwnRegion(message);
      await shown.unmount();
    }

    // Read error, stored value problem and overflow.
    const reads: [{ list: LedgerMonthList; totals: LedgerMonthTotals }, string][] = [
      [{ list: { ok: false, reason: 'storage-error' }, totals: EMPTY.totals }, copy.readError],
      [{ list: { ok: false, reason: 'stored-value-problem', ids: ['e-7'] }, totals: EMPTY.totals }, copy.storedValueProblem],
      [{ list: EMPTY.list, totals: { ok: false, reason: 'overflow' } }, copy.overflow],
    ];
    for (const [pair, message] of reads) {
      const read = fakePort();
      const shown = await render(<Screen port={read.port} />);
      await settle(read, 0, pair);
      const region = expectOwnRegion(message);
      if (message === copy.storedValueProblem) expect(textOf(region)).toContain('e-7');
      await shown.unmount();
    }
  });
});
