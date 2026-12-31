import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { getCalendars, useLocales, type Locale } from 'expo-localization';

import type { EntryCommand, EntryResolveResult, EntrySaveResult } from '../features/entry/ports';
import { newOperationId } from '../platform/operationId';
import App from './App';

// The whole App on a scriptable opener: reads answer an empty month at once,
// createEntry and resolveOperation wait for the test. The ID source is a mock.
jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), useLocales: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../platform/operationId', () => ({ newOperationId: jest.fn() }));

type Held<T> = { resolve(value: T): void };
const mockOpener = {
  creates: [] as { command: EntryCommand; answer: Held<EntrySaveResult> }[],
  resolves: [] as { id: string; answer: Held<EntryResolveResult> }[],
};
jest.mock('../data/ledgerDatabase', () => {
  const held = <T,>() => {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((res) => {
      resolve = res;
    });
    return { promise, answer: { resolve } };
  };
  const opener = {
    getState: () => ({ status: 'ready' }),
    subscribe: () => () => undefined,
    retry: async () => undefined,
    repository: {
      listMonth: async () => ({ ok: true, entries: [] }),
      monthTotals: async () => ({ ok: true, expense: 0, income: 0 }),
      createEntry: (command: EntryCommand) => {
        const { promise, answer } = held<EntrySaveResult>();
        mockOpener.creates.push({ command, answer });
        return promise;
      },
      resolveOperation: (id: string) => {
        const { promise, answer } = held<EntryResolveResult>();
        mockOpener.resolves.push({ id, answer });
        return promise;
      },
    },
  };
  return { ledgerDatabase: () => opener };
});

const ids = { made: 0, failing: false };

beforeEach(() => {
  globalThis.__tallybookEntryDraft = undefined;
  mockOpener.creates = [];
  mockOpener.resolves = [];
  ids.made = 0;
  ids.failing = false;
  jest.mocked(newOperationId).mockImplementation(() => {
    ids.made += 1;
    if (ids.failing) throw new Error('randomUUID did not return a version 4 UUID');
    return `00000000-0000-4000-8000-00000000000${ids.made}`;
  });
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
  jest.mocked(getCalendars).mockReturnValue([
    { calendar: 'gregory', timeZone: 'Asia/Ho_Chi_Minh', uses24hourClock: true, firstWeekday: 2 },
  ] as unknown as ReturnType<typeof getCalendars>);
});

const draft = () => globalThis.__tallybookEntryDraft!.getState();
const flush = () => act(async () => undefined);
const pressAdd = () => fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
const amountField = () => screen.getByLabelText('Số tiền (₫)');
const pressSave = () => fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));

async function answerCreate(result: EntrySaveResult) {
  await act(async () => mockOpener.creates[mockOpener.creates.length - 1]!.answer.resolve(result));
}

it(
  'makes the operation ID at open and on renewal and survives a failing ID source',
  async () => {
    const view = await render(<App />);
    await flush();
    expect(ids.made).toBe(0);

    // One ID at open; renders, a second Add and a Save make no other.
    await pressAdd();
    expect(ids.made).toBe(1);
    const first = draft().operationId;
    await view.rerender(<App />);
    await view.rerender(<App />);
    await view.rerender(<App />);
    await fireEvent.changeText(amountField(), '45.000');
    await pressAdd();
    await pressAdd();
    expect(amountField().props.value).toBe('45.000');
    expect(draft().operationId).toBe(first);
    await pressSave();
    expect(mockOpener.creates).toHaveLength(1);
    expect(mockOpener.creates[0]!.command.operationId).toBe(first);
    expect(ids.made).toBe(1);

    // While unknown, Add keeps the fields and the ID.
    await answerCreate({ status: 'unknown' });
    await pressAdd();
    expect(draft()).toMatchObject({ phase: 'unknown', operationId: first, fields: { amount: '45.000' } });
    expect(ids.made).toBe(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    expect(mockOpener.resolves.map((r) => r.id)).toEqual([first]);
    await act(async () =>
      mockOpener.resolves[0]!.answer.resolve({ status: 'committed', entry: null, reason: 'deleted' }),
    );
    expect(draft().phase).toBe('none');

    // A renewal after a refusal that throws keeps every field and shows the ID error.
    await pressAdd();
    expect(ids.made).toBe(2);
    await fireEvent.changeText(amountField(), '45.000');
    await pressSave();
    await answerCreate({ status: 'not-committed', reason: 'overflow' });
    ids.failing = true;
    await fireEvent.changeText(amountField(), '46.000');
    expect(ids.made).toBe(3);
    expect(draft()).toMatchObject({ phase: 'idError', fields: { amount: '46.000' } });
    expect(screen.getByText('Không tạo được giao dịch mới.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();

    // Add in the ID error makes one more try; when it throws again the form stays in the error.
    await pressAdd();
    expect(ids.made).toBe(4);
    expect(draft().phase).toBe('idError');
    // When it returns, the form is editable with every field and the next Save sends that ID.
    ids.failing = false;
    await pressAdd();
    expect(ids.made).toBe(5);
    expect(draft()).toMatchObject({ phase: 'editing', fields: { amount: '46.000' } });
    expect(amountField()).not.toBeDisabled();
    await pressSave();
    expect(mockOpener.creates[mockOpener.creates.length - 1]!.command).toMatchObject({
      operationId: draft().operationId,
      amount: 46000,
    });
    expect(draft().operationId).toBe('00000000-0000-4000-8000-000000000005');
    await answerCreate({ status: 'committed', replayed: false, entry: null, reason: 'deleted' });

    // A throw at open: every field kept, Save disabled; back on a typed draft asks, Discard ends it with no write.
    ids.failing = true;
    await pressAdd();
    expect(draft()).toMatchObject({ phase: 'idError', operationId: null });
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeDisabled();
    await fireEvent.changeText(amountField(), '12.000');
    const writes = mockOpener.creates.length;
    await fireEvent.press(screen.getByRole('button', { name: 'Quay lại' }));
    expect(screen.getByText('Bỏ giao dịch đang nhập?')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Bỏ' }));
    expect(draft().phase).toBe('none');
    expect(mockOpener.creates).toHaveLength(writes);
    // The next Add makes a new ID.
    ids.failing = false;
    const before = ids.made;
    await pressAdd();
    expect(ids.made).toBe(before + 1);
    expect(draft()).toMatchObject({ phase: 'editing', fields: { amount: '' } });
  },
  20_000,
);
