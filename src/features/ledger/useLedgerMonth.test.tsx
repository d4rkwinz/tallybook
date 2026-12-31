import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import { strings } from '../../shared/i18n/strings';
import type { Language } from '../../shared/rules/language';
import type { LedgerMonthList, LedgerMonthTotals } from './ports';
import { combineReads } from './useLedgerMonth';
import { entry, f1, fakePort, Ledger, monthKey, monthOf, renderLedger } from './testing/fakePort';

const LANGUAGES: readonly Language[] = ['vi', 'en'];
const APRIL = monthKey('2027-04');
const MAY = monthKey('2027-05');

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function expectNothingOfAMonth(language: Language = 'vi'): void {
  expect(screen.queryByText(/₫/)).toBeNull();
  expect(screen.queryByText(strings[language].emptyHistory)).toBeNull();
  expect(screen.queryAllByTestId(/^transaction-row/)).toHaveLength(0);
}

const flush = () => act(async () => {});

describe('useLedgerMonth', () => {
  it('reads getState again on a change and ignores the argument', async () => {
    const fake = fakePort({ state: { status: 'opening' }, data: () => monthOf(f1()) });
    await renderLedger({ port: fake.port });

    // The argument says ready, getState() says failed: the Ledger shows failed.
    await act(() => fake.setState({ status: 'failed', error: new Error('x') }, { status: 'ready' }));
    expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
    expect(fake.calls).toEqual([]);

    // The argument says failed, getState() says ready: the Ledger reads and shows the month.
    await act(() => fake.setState({ status: 'ready' }, { status: 'failed', error: new Error('x') }));
    expect(await screen.findByText('170.000', { exact: false })).toBeOnTheScreen();
    expect(screen.queryByText(ledgerCopy.vi.failed)).toBeNull();
    expect(fake.calls).toEqual(['list 2027-05', 'totals 2027-05']);
  });

  it('shows reading, not zero and not the old month, until the snapshot of the shown month arrives', async () => {
    const fake = fakePort();
    const view = await render(<Ledger port={fake.port} month={APRIL} />);
    expect(screen.getByText('Đang đọc tháng…')).toBeOnTheScreen();
    expectNothingOfAMonth();

    const april = monthOf([entry('2027-04-10', 'expense', 30000, 'food', 'Bún', { id: 'april-row', seq: 1 })]);
    await act(() => {
      fake.lists[0].settle(april.list);
      fake.totals[0].settle(april.totals);
    });
    expect(screen.getByTestId('transaction-row-april-row')).toBeOnTheScreen();

    await view.rerender(<Ledger port={fake.port} month={MAY} />);
    expect(screen.getByText('Đang đọc tháng…')).toBeOnTheScreen();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expectNothingOfAMonth();
    expect(screen.queryByTestId('transaction-row-april-row')).toBeNull();
    expect(fake.calls).toEqual(['list 2027-04', 'totals 2027-04', 'list 2027-05', 'totals 2027-05']);
  });

  it('reads rows and totals in one tick and publishes them as one snapshot', async () => {
    const fake = fakePort();
    let callsAtFirstTick: string[] = [];
    const listMonth = fake.port.repository.listMonth;
    fake.port.repository.listMonth = (month) => {
      const result = listMonth(month);
      // Taken in a microtask after listMonth: monthTotals must already have been called.
      queueMicrotask(() => {
        callsAtFirstTick = [...fake.calls];
      });
      return result;
    };
    await renderLedger({ port: fake.port });
    expect(callsAtFirstTick).toEqual(['list 2027-05', 'totals 2027-05']);

    const data = monthOf(f1());
    await act(() => fake.lists[0].settle(data.list));
    await flush();
    // Rows have arrived but totals are held: still reading, no row.
    expect(screen.getByText('Đang đọc tháng…')).toBeOnTheScreen();
    expectNothingOfAMonth();

    await act(() => fake.totals[0].settle(data.totals));
    expect(screen.getByText('170.000', { exact: false })).toBeOnTheScreen();
    expect(screen.getByTestId('transaction-row-f1-household')).toBeOnTheScreen();
  });

  it('drops a snapshot for a month that is no longer shown', async () => {
    const fake = fakePort();
    const view = await render(<Ledger port={fake.port} month={APRIL} />);
    await view.rerender(<Ledger port={fake.port} month={MAY} />);

    const april = monthOf([entry('2027-04-10', 'expense', 30000, 'food', 'Bún', { id: 'april-row', seq: 1 })]);
    await act(() => {
      fake.lists[0].settle(april.list);
      fake.totals[0].settle(april.totals);
    });
    await flush();
    expect(screen.getByText('Tháng 5, 2027')).toBeOnTheScreen();
    expect(screen.queryByTestId('transaction-row-april-row')).toBeNull();
    expect(screen.queryByText('30.000', { exact: false })).toBeNull();
    expect(screen.getByText('Đang đọc tháng…')).toBeOnTheScreen();

    const may = monthOf([]);
    await act(() => {
      fake.lists[1].settle(may.list);
      fake.totals[1].settle(may.totals);
    });
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();

    // April settling after May's snapshot does not replace it.
    const late = fakePort();
    const lateView = await render(<Ledger port={late.port} month={APRIL} />);
    await lateView.rerender(<Ledger port={late.port} month={MAY} />);
    await act(() => {
      late.lists[1].settle(may.list);
      late.totals[1].settle(may.totals);
    });
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    await act(() => {
      late.lists[0].settle(april.list);
      late.totals[0].settle(april.totals);
    });
    await flush();
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.queryByText('Đang đọc tháng…')).toBeNull();
    expect(screen.queryByTestId('transaction-row-april-row')).toBeNull();
  });

  it.each(LANGUAGES)('retries a failed month read without a write', async (language) => {
    const copy = ledgerCopy[language];
    const fake = fakePort();
    await renderLedger({ port: fake.port, language });
    await act(() => {
      fake.lists[0].settle({ ok: false, reason: 'storage-error' });
      fake.totals[0].settle({ ok: true, expense: 0, income: 0 });
    });
    expect(screen.getByText(copy.readError)).toBeOnTheScreen();
    expectNothingOfAMonth(language);
    const retry = screen.getByRole('button', { name: copy.retry });
    expect(styleOf(retry).minHeight as number).toBeGreaterThanOrEqual(48);

    await fireEvent.press(retry);
    expect(fake.calls).toEqual(['list 2027-05', 'totals 2027-05', 'list 2027-05', 'totals 2027-05']);
    expect(fake.writes).not.toHaveBeenCalled();
    expect(fake.retry).not.toHaveBeenCalled();
    expect(screen.getByText(copy.reading)).toBeOnTheScreen();
    expect(screen.queryByText(copy.readError)).toBeNull();
  });

  it.each(LANGUAGES)('names the entries of a stored value problem and shows no total', async (language) => {
    const copy = ledgerCopy[language];
    const data = monthOf(f1());
    const orderings: readonly [LedgerMonthList, LedgerMonthTotals][] = [
      [{ ok: false, reason: 'stored-value-problem', ids: ['e-7'] }, data.totals],
      [data.list, { ok: false, reason: 'stored-value-problem', ids: ['e-7'] }],
    ];
    for (const [list, totals] of orderings) {
      const fake = fakePort({ data: () => ({ list, totals }) });
      await renderLedger({ port: fake.port, language });
      expect(await screen.findByText(copy.storedValueProblem)).toBeOnTheScreen();
      expect(screen.getByText('e-7')).toBeOnTheScreen();
      expectNothingOfAMonth(language);
    }

    const fake = fakePort({ data: () => ({ list: data.list, totals: { ok: false, reason: 'overflow', ids: ['a', 'b'] } }) });
    await renderLedger({ port: fake.port, language });
    expect(await screen.findByText(copy.overflow)).toBeOnTheScreen();
    expect(screen.queryByText(/₫/)).toBeNull();
    expect(screen.queryByText(strings[language].emptyHistory)).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: language === 'vi' ? 'Đã thu' : 'Income' }));
    expect(screen.getByText(copy.overflow)).toBeOnTheScreen();
    expect(screen.queryByText(/₫/)).toBeNull();
    expect(screen.queryByText(strings[language].emptyHistory)).toBeNull();
  });

  it('shows only the opener state once the opener leaves ready', async () => {
    for (const next of [
      { status: 'opening' },
      { status: 'failed', error: new Error('x') },
      { status: 'too-new', version: 2 },
      { status: 'closed' },
    ] as const) {
      const fake = fakePort({ data: () => monthOf(f1()) });
      await renderLedger({ port: fake.port });
      expect(await screen.findByText('170.000', { exact: false })).toBeOnTheScreen();

      await act(() => fake.setState(next));
      expectNothingOfAMonth();
      const message = {
        opening: ledgerCopy.vi.opening,
        failed: ledgerCopy.vi.failed,
        'too-new': ledgerCopy.vi.tooNew,
        closed: ledgerCopy.vi.closed,
      }[next.status];
      expect(screen.getByText(message)).toBeOnTheScreen();
      if (next.status === 'failed') {
        expect(screen.getByRole('button', { name: 'Thử lại' })).toBeOnTheScreen();
      }
    }

    // A read that settles after the opener left ready shows neither data nor an error.
    const held = fakePort();
    await renderLedger({ port: held.port });
    await act(() => held.setState({ status: 'failed', error: new Error('x') }));
    await act(() => {
      held.lists[0].settle({ ok: false, reason: 'storage-error' });
      held.totals[0].settle({ ok: true, expense: 0, income: 0 });
    });
    await flush();
    expect(screen.queryByText(ledgerCopy.vi.readError)).toBeNull();
    expectNothingOfAMonth();

    // failed, then ready again, reads the month again and shows it.
    const data = monthOf(f1());
    await act(() => held.setState({ status: 'ready' }));
    expect(screen.getByText(ledgerCopy.vi.reading)).toBeOnTheScreen();
    await act(() => {
      held.lists[1].settle(data.list);
      held.totals[1].settle(data.totals);
    });
    expect(screen.getByText('170.000', { exact: false })).toBeOnTheScreen();

    // A change made inside subscribe(), before it returns, is seen.
    const early = fakePort({ state: { status: 'opening' }, onSubscribe: (port) => port.setState({ status: 'closed' }) });
    await renderLedger({ port: early.port });
    expect(screen.getByText(ledgerCopy.vi.closed)).toBeOnTheScreen();
  });

  it('never shows zero or empty for a result it cannot read', async () => {
    const data = monthOf(f1());
    const unknown = { ok: false, reason: 'a-new-reason' } as unknown as LedgerMonthList;
    for (const result of [
      { list: unknown, totals: data.totals },
      { list: data.list, totals: unknown as unknown as LedgerMonthTotals },
    ]) {
      const fake = fakePort({ data: () => result });
      await renderLedger({ port: fake.port });
      expect(await screen.findByText(ledgerCopy.vi.readError)).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'Thử lại' })).toBeOnTheScreen();
      expectNothingOfAMonth();
    }

    // Extra fields on a problem change nothing.
    const extra = { ok: false, reason: 'stored-value-problem', ids: ['e-7'], date: '2027-05-32', detail: 'x' } as unknown as LedgerMonthList;
    const withExtra = fakePort({ data: () => ({ list: extra, totals: data.totals }) });
    await renderLedger({ port: withExtra.port });
    expect(await screen.findByText(ledgerCopy.vi.storedValueProblem)).toBeOnTheScreen();
    expect(screen.getByText('e-7')).toBeOnTheScreen();
    expect(screen.queryByText(/2027-05-32|detail/)).toBeNull();

    // The failed message shows no text of the opener's error.
    const failed = fakePort({ state: { status: 'failed', error: new Error('SQLITE_CANTOPEN /data/user/0/x') } });
    await renderLedger({ port: failed.port });
    expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
    expect(screen.queryByText(/SQLITE_CANTOPEN|\/data\/user/)).toBeNull();

    // After a read error, the retry with the reads held shows reading, not the error and not 0 ₫.
    const retried = fakePort();
    await renderLedger({ port: retried.port });
    await act(() => {
      retried.lists[0].settle({ ok: false, reason: 'storage-error' });
      retried.totals[0].settle(data.totals);
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    expect(screen.getByText(ledgerCopy.vi.reading)).toBeOnTheScreen();
    expect(screen.queryByText(ledgerCopy.vi.readError)).toBeNull();
    expectNothingOfAMonth();

    // A read that rejects or throws is a read error too.
    const rejecting = fakePort();
    rejecting.port.repository.listMonth = () => Promise.reject(new Error('boom'));
    await renderLedger({ port: rejecting.port });
    await act(() => rejecting.totals[0].settle(data.totals));
    expect(await screen.findByText(ledgerCopy.vi.readError)).toBeOnTheScreen();
  });
  it('combines two read problems in a fixed order', () => {
    const rows: LedgerMonthList = { ok: true, entries: [] };
    const sums: LedgerMonthTotals = { ok: true, expense: 0, income: 0 };
    // A read error comes before an overflow, so its retry stays reachable.
    expect(combineReads({ ok: false, reason: 'storage-error' }, { ok: false, reason: 'overflow', ids: ['o-1'] })).toEqual({
      status: 'read-error',
    });
    expect(combineReads({ ok: false, reason: 'stored-value-problem', ids: ['e-1'] }, { ok: false, reason: 'storage-error' })).toEqual({
      status: 'read-error',
    });
    // A stored value problem comes before an overflow.
    expect(combineReads({ ok: false, reason: 'stored-value-problem', ids: ['e-1'] }, { ok: false, reason: 'overflow', ids: ['o-1'] })).toEqual({
      status: 'stored-value-problem',
      ids: ['e-1'],
    });
    // Two stored value problems name the entries of both, once each.
    expect(
      combineReads({ ok: false, reason: 'stored-value-problem', ids: ['e-1', 'e-2'] }, { ok: false, reason: 'stored-value-problem', ids: ['e-2', 'e-3'] }),
    ).toEqual({ status: 'stored-value-problem', ids: ['e-1', 'e-2', 'e-3'] });
    expect(combineReads(rows, { ok: false, reason: 'overflow', ids: ['o-1'] })).toEqual({ status: 'overflow' });
    expect(combineReads(rows, sums)).toEqual({ status: 'month', entries: [], totals: { expense: 0, income: 0 } });
  });
});
