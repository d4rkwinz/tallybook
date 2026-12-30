import { act, renderHook } from '@testing-library/react-native';

import type { LocalMonth } from '../../shared/rules/localDate';
import type { LedgerMonthList, LedgerMonthTotals, LedgerOpenerState } from './ports';
import { entry, fakePort, monthKey, monthOf, type FakePort } from './testing/fakePort';
import { useLedgerMonth } from './useLedgerMonth';

const MAY = monthKey('2027-05');
const JUNE = monthKey('2027-06');

type Pair = { list: LedgerMonthList; totals: LedgerMonthTotals };

const EMPTY = monthOf([]);
const SAVED = monthOf([entry('2027-05-19', 'expense', 45000, 'food', 'Phở', { id: 'saved', seq: 1 })]);
const OTHER = monthOf([entry('2027-05-20', 'expense', 7000, 'transport', 'Xe buýt', { id: 'other', seq: 2 })]);
const STORAGE_ERROR = { ok: false, reason: 'storage-error' } as const;
const STORED_VALUE = { ok: false, reason: 'stored-value-problem', ids: ['e-7'] } as const;
const OVERFLOW = { ok: false, reason: 'overflow' } as const;

const PROBLEMS: readonly { name: string; pair: Pair; view: object }[] = [
  { name: 'storage-error', pair: { list: STORAGE_ERROR, totals: EMPTY.totals }, view: { status: 'read-error' } },
  { name: 'stored-value-problem', pair: { list: STORED_VALUE, totals: EMPTY.totals }, view: { status: 'stored-value-problem', ids: ['e-7'] } },
  { name: 'overflow', pair: { list: EMPTY.list, totals: OVERFLOW }, view: { status: 'overflow' } },
];

type Props = { month: LocalMonth; refresh: number };

async function mount(fake: FakePort) {
  return renderHook((props: Props) => useLedgerMonth(fake.port, props.month, props.refresh), {
    initialProps: { month: MAY, refresh: 0 },
  });
}

/** Settles the reads started at `index` (one listMonth and one monthTotals). */
async function settle(fake: FakePort, index: number, pair: Pair): Promise<void> {
  await act(() => {
    fake.lists[index].settle(pair.list);
    fake.totals[index].settle(pair.totals);
  });
}

const flush = () => act(async () => {});

function monthView(pair: Pair) {
  if (!pair.list.ok || !pair.totals.ok) throw new Error('not a month');
  return { status: 'month', entries: pair.list.entries, totals: { expense: pair.totals.expense, income: pair.totals.income } };
}

describe('useLedgerMonth refresh', () => {
  it('reads again on refresh and keeps the old snapshot until the new one', async () => {
    const fake = fakePort();
    const hook = await mount(fake);
    await settle(fake, 0, EMPTY);
    expect(hook.result.current.view).toEqual(monthView(EMPTY));

    // A refresh calls both reads again in one tick and keeps the old snapshot meanwhile.
    await hook.rerender({ month: MAY, refresh: 1 });
    expect(fake.calls).toEqual(['list 2027-05', 'totals 2027-05', 'list 2027-05', 'totals 2027-05']);
    expect(hook.result.current.view).toEqual(monthView(EMPTY));
    await flush();
    expect(hook.result.current.view.status).not.toBe('reading');
    await settle(fake, 1, SAVED);
    expect(hook.result.current.view).toEqual(monthView(SAVED));

    // One read settled, the other held: the old snapshot stays whole.
    await hook.rerender({ month: MAY, refresh: 2 });
    await act(() => fake.lists[2].settle(OTHER.list));
    await flush();
    expect(hook.result.current.view).toEqual(monthView(SAVED));
    await act(() => fake.totals[2].settle(OTHER.totals));
    expect(hook.result.current.view).toEqual(monthView(OTHER));

    // Two refreshes, the first settling last: only the second snapshot shows.
    await hook.rerender({ month: MAY, refresh: 3 });
    await hook.rerender({ month: MAY, refresh: 4 });
    expect(fake.lists).toHaveLength(5);
    await settle(fake, 4, SAVED);
    expect(hook.result.current.view).toEqual(monthView(SAVED));
    await settle(fake, 3, EMPTY);
    await flush();
    expect(hook.result.current.view).toEqual(monthView(SAVED));

    // The month and refresh change together: reading, never May's snapshot.
    await hook.rerender({ month: JUNE, refresh: 5 });
    expect(hook.result.current.view).toEqual({ status: 'reading' });
    expect(fake.calls.slice(-2)).toEqual(['list 2027-06', 'totals 2027-06']);
    await hook.unmount();
  });

  it('replaces the old snapshot with the problem a refresh ends with', async () => {
    for (const problem of PROBLEMS) {
      const fake = fakePort();
      const hook = await mount(fake);
      await settle(fake, 0, SAVED);
      await hook.rerender({ month: MAY, refresh: 1 });
      await settle(fake, 1, problem.pair);
      expect(hook.result.current.view).toMatchObject(problem.view);
      expect(hook.result.current.view).not.toHaveProperty('entries');
      expect(hook.result.current.view).not.toHaveProperty('totals');
      await hook.unmount();
    }

    // A read that rejects counts as a storage-error.
    const fake = fakePort();
    const hook = await mount(fake);
    await settle(fake, 0, SAVED);
    await hook.rerender({ month: MAY, refresh: 1 });
    await act(() => {
      fake.lists[1].fail(new Error('disk I/O error'));
      fake.totals[1].settle(SAVED.totals);
    });
    expect(hook.result.current.view).toMatchObject({ status: 'read-error' });
    expect(hook.result.current.view).not.toHaveProperty('totals');
    await hook.unmount();
  });

  it('keeps a problem during a refresh until the new reads settle', async () => {
    for (const problem of PROBLEMS) {
      const fake = fakePort();
      const hook = await mount(fake);
      await settle(fake, 0, problem.pair);
      expect(hook.result.current.view).toMatchObject(problem.view);

      await hook.rerender({ month: MAY, refresh: 1 });
      expect(hook.result.current.view).toMatchObject(problem.view);
      await flush();
      expect(hook.result.current.view).toMatchObject(problem.view);
      await settle(fake, 1, SAVED);
      expect(hook.result.current.view).toEqual(monthView(SAVED));
      await hook.unmount();
    }
  });

  it('reads a month shown before again when it comes back with a new refresh', async () => {
    // May shows, June is held, then May and refresh 1 come together: reading, not May's old total.
    const fake = fakePort();
    const hook = await mount(fake);
    await settle(fake, 0, SAVED);
    expect(hook.result.current.view).toEqual(monthView(SAVED));

    await hook.rerender({ month: JUNE, refresh: 0 });
    expect(hook.result.current.view).toEqual({ status: 'reading' });
    await hook.rerender({ month: MAY, refresh: 1 });
    expect(hook.result.current.view).toEqual({ status: 'reading' });
    await flush();
    expect(hook.result.current.view).toEqual({ status: 'reading' });

    // The late June read is dropped; May's new read shows.
    await settle(fake, 1, EMPTY);
    expect(hook.result.current.view).toEqual({ status: 'reading' });
    await settle(fake, 2, OTHER);
    expect(hook.result.current.view).toEqual(monthView(OTHER));
    await hook.unmount();
  });

  it('drops a held refresh when the opener leaves ready', async () => {
    const states: LedgerOpenerState[] = [
      { status: 'failed', error: new Error('x') },
      { status: 'too-new', version: 2 },
      { status: 'closed' },
    ];
    for (const state of states) {
      const fake = fakePort();
      const hook = await mount(fake);
      await settle(fake, 0, SAVED);
      await hook.rerender({ month: MAY, refresh: 1 });

      await act(() => fake.setState(state));
      expect(hook.result.current.view.status).toBe(state.status);

      await act(() => fake.setState({ status: 'ready' }));
      expect(hook.result.current.view).toEqual({ status: 'reading' });
      expect(fake.lists).toHaveLength(3);

      // The held refresh settles late: dropped; the Ledger still reads.
      await settle(fake, 1, OTHER);
      await flush();
      expect(hook.result.current.view).toEqual({ status: 'reading' });

      await settle(fake, 2, EMPTY);
      expect(hook.result.current.view).toEqual(monthView(EMPTY));
      await hook.unmount();
    }
  });
});
