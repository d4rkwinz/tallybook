import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { createDraftStore } from '../features/entry/draftStore';
import type { EntryCommand, EntryPort, EntrySaveResult } from '../features/entry/ports';
import type { LedgerMonthList, LedgerMonthTotals, LedgerPort } from '../features/ledger/ports';
import { ledgerStalledCopy } from '../shared/i18n/ledgerCopy';
import type { LocalDate } from '../shared/rules/localDate';
import { AppShell } from './AppShell';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const TODAY = '2027-05-21' as LocalDate;
const SAVING = 'Đang lưu một giao dịch…';
const ADVICE =
  'Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại.';

/** Reads answer an empty month until `holdReads` is set; each createEntry waits for the test. */
function bannerPort() {
  const control = {
    holdReads: false,
    creates: [] as { command: EntryCommand; answer: (result: EntrySaveResult) => void }[],
  };
  const read = <T,>(value: T) => (control.holdReads ? new Promise<T>(() => undefined) : Promise.resolve(value));
  const port: LedgerPort & EntryPort = {
    getState: () => ({ status: 'ready' }),
    subscribe: () => () => undefined,
    retry: async () => undefined,
    repository: {
      listMonth: () => read<LedgerMonthList>({ ok: true, entries: [] }),
      monthTotals: () => read<LedgerMonthTotals>({ ok: true, expense: 0, income: 0 }),
      createEntry: (command) =>
        new Promise<EntrySaveResult>((resolve) => {
          control.creates.push({ command, answer: resolve });
        }),
      resolveOperation: () => new Promise(() => undefined),
    },
  };
  return { port, control };
}

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

async function renderShell() {
  const { port, control } = bannerPort();
  let n = 0;
  const store = createDraftStore({
    port,
    newOperationId: () => `00000000-0000-4000-8000-00000000000${(n += 1)}`,
    readToday: () => TODAY,
  });
  const view = await render(<AppShell port={port} store={store} language="vi" today={TODAY} />);
  await act(async () => undefined);
  return { store, control, view, port };
}

const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

async function saveAmount(amount: string) {
  await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
  await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), amount);
  await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
}

async function commitLast(control: ReturnType<typeof bannerPort>['control']) {
  const last = control.creates[control.creates.length - 1]!;
  await act(async () =>
    last.answer({
      status: 'committed',
      replayed: false,
      entry: { ...last.command, id: 'entry-1' },
    }),
  );
}

describe('AppShell banners', () => {
  it(
    'shows the pending banner, the saved notice and the advice after 15 s, and clears the notice',
    async () => {
      // A save that never settles, left for the Ledger: the pending banner, then the advice at 15 s.
      {
        const { view } = await renderShell();
        await saveAmount('45000');
        await fireEvent.press(screen.getByRole('tab', { name: 'Sổ' }));
        expect(screen.getByText(SAVING)).toBeOnTheScreen();
        await advance(14_900);
        expect(screen.queryByText(ADVICE)).toBeNull();
        await advance(100);
        expect(screen.getByText(ADVICE)).toBeOnTheScreen();
        // The advice is announced like the banner above it.
        expect(screen.getByText(ADVICE).props.accessibilityLiveRegion).toBe('polite');
        await view.unmount();
      }

      // A committed save with the refresh reads held: Đã lưu. at once over the old total,
      // the Ledger's stall line at 15 s and not at 14.9 s, and the notice still there at 60 s.
      {
        const { control, view } = await renderShell();
        await saveAmount('45000');
        control.holdReads = true;
        await commitLast(control);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(screen.getAllByText('0 ₫').length).toBeGreaterThan(0);
        await advance(14_900);
        expect(screen.queryByText(ledgerStalledCopy.vi)).toBeNull();
        await advance(100);
        expect(screen.getByText(ledgerStalledCopy.vi)).toBeOnTheScreen();
        await advance(45_000);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        // Gone after the person opens Add.
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.press(screen.getByRole('tab', { name: 'Sổ' }));
        expect(screen.queryByTestId('shell-notice')).toBeNull();
        await view.unmount();
      }

      // Gone when a second save is left while held, so that Still saving an entry shows.
      {
        const { control, view } = await renderShell();
        await saveAmount('45000');
        await commitLast(control);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        // Opening Add for the second save clears the notice already; the banner then shows alone.
        await saveAmount('12000');
        await fireEvent.press(screen.getByRole('tab', { name: 'Sổ' }));
        expect(screen.getByText(SAVING)).toBeOnTheScreen();
        expect(screen.queryByTestId('shell-notice')).toBeNull();
        await view.unmount();
      }

      // Gone when another save's banner shows while the person stays on the Ledger, with no
      // Add in between: the draft is driven through the store, not through the Add tab, so
      // only the banner can clear the notice.
      {
        const { control, view, store } = await renderShell();
        await saveAmount('45000');
        await commitLast(control);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        expect(screen.getByRole('tab', { name: 'Sổ' })).toBeSelected();
        await act(async () => {
          store.open();
          store.edit({ amount: '12000' });
          store.save('vi');
          store.leave();
        });
        expect(screen.getByRole('tab', { name: 'Sổ' })).toBeSelected();
        expect(control.creates).toHaveLength(2);
        expect(screen.getByText(SAVING)).toBeOnTheScreen();
        expect(screen.queryByTestId('shell-notice')).toBeNull();
        await view.unmount();
      }

      // Gone after the shown month changes (local today moves into June).
      {
        const { control, view, store, port } = await renderShell();
        await saveAmount('45000');
        await commitLast(control);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        await view.rerender(<AppShell port={port} store={store} language="vi" today={'2027-06-01' as LocalDate} />);
        await act(async () => undefined);
        expect(screen.queryByTestId('shell-notice')).toBeNull();
        await view.unmount();
      }
    },
    20_000,
  );
});
