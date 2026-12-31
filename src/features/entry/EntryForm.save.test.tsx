import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import type { LocalDate } from '../../shared/rules/localDate';
import { EntryForm } from './EntryForm';
import { createDraftStore } from './draftStore';
import type { EntryCommand, EntryOpenerState, EntryPort, EntryResolveResult, EntrySaveResult } from './ports';

const TODAY = '2027-05-21' as LocalDate;
const copy = entryFormCopy.vi;

/** A port whose opener state the test can change with or without telling the form. */
function pressPort() {
  const control = {
    state: { status: 'ready' } as EntryOpenerState,
    listeners: new Set<(state: EntryOpenerState) => void>(),
    log: [] as string[],
    /** When set, retry() opens the opener before it resolves, as a successful reopen does. */
    retryOpens: false,
    creates: [] as { command: EntryCommand; answer: (result: EntrySaveResult) => void }[],
    resolves: [] as { id: string; answer: (result: EntryResolveResult) => void }[],
  };
  const port: EntryPort = {
    getState: () => control.state,
    subscribe: (listener) => {
      control.listeners.add(listener);
      return () => control.listeners.delete(listener);
    },
    retry: async () => {
      control.log.push('retry');
      if (control.retryOpens) {
        control.state = { status: 'ready' };
        for (const listener of control.listeners) listener(control.state);
      }
    },
    repository: {
      createEntry: (command) =>
        new Promise((resolve) => {
          control.log.push('create');
          control.creates.push({ command, answer: resolve });
        }),
      resolveOperation: (id) =>
        new Promise((resolve) => {
          control.log.push('resolve');
          control.resolves.push({ id, answer: resolve });
        }),
    },
  };
  /** Changes what getState() returns; only `notify` lets the form render it. */
  const setState = async (state: EntryOpenerState, notify: boolean) => {
    control.state = state;
    if (notify) {
      await act(async () => {
        for (const listener of control.listeners) listener(state);
      });
    }
  };
  return { port, control, setState };
}

async function renderForm() {
  const { port, control, setState } = pressPort();
  let made = 0;
  const store = createDraftStore({
    port,
    newOperationId: () => `00000000-0000-4000-8000-00000000000${(made += 1)}`,
    readToday: () => TODAY,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  store.open();
  await render(<EntryForm store={store} port={port} language="vi" today={TODAY} onBack={() => undefined} keyboardOffset={0} />);
  return { store, control, setState, made: () => made };
}

type Pressable = { unstable_fiber: unknown };
type Fiber = { memoizedProps?: { onPress?: unknown }; return: Fiber | null } | null;

/** The onPress of the last render, as a tap would reach it before React renders again. */
function renderedOnPress(element: unknown): () => void {
  let fiber = (element as Pressable).unstable_fiber as Fiber;
  while (fiber) {
    const onPress = fiber.memoizedProps?.onPress;
    if (typeof onPress === 'function') return () => (onPress as (event: unknown) => void)({ nativeEvent: {} });
    fiber = fiber.return;
  }
  throw new Error('no onPress');
}

/** Two taps inside one act: React renders only after both. */
async function twoTapsInOneAct(element: unknown) {
  const press = renderedOnPress(element);
  await act(async () => {
    press();
    press();
  });
}

const saveButton = () => screen.getByRole('button', { name: copy.save });
const tryAgainButtons = () => screen.queryAllByRole('button', { name: copy.tryAgain });
const amountField = () => screen.getByLabelText(copy.amountLabel);

async function sendFirst(control: ReturnType<typeof pressPort>['control'], result: EntrySaveResult) {
  await fireEvent.changeText(amountField(), '45000');
  await fireEvent.press(saveButton());
  await act(async () => control.creates[control.creates.length - 1]!.answer(result));
}

describe('EntryForm save', () => {
  it('two taps in one act start one save and the opener state is read at the press', async () => {
    // Save: two taps before any render send one createEntry.
    {
      const { control } = await renderForm();
      await fireEvent.changeText(amountField(), '45000');
      await twoTapsInOneAct(saveButton());
      expect(control.log).toEqual(['create']);
      await screen.unmount();
    }

    // Try again after a storage error: two taps send the stored command once.
    {
      const { control, made } = await renderForm();
      await sendFirst(control, { status: 'not-committed', reason: 'storage-error' });
      expect(tryAgainButtons()).toHaveLength(1);
      await twoTapsInOneAct(tryAgainButtons()[0]);
      expect(control.log).toEqual(['create', 'create']);
      expect(control.creates[1]!.command).toEqual(control.creates[0]!.command);
      expect(made()).toBe(1);
      await screen.unmount();
    }

    // Try again after unknown: two taps send one resolve and no createEntry.
    {
      const { control, made } = await renderForm();
      await sendFirst(control, { status: 'unknown' });
      await twoTapsInOneAct(tryAgainButtons()[0]);
      expect(control.log).toEqual(['create', 'resolve']);
      expect(control.resolves.map((r) => r.id)).toEqual([control.creates[0]!.command.operationId]);
      expect(made()).toBe(1);
      await screen.unmount();
    }

    // Save: the form rendered ready, the opener is failed at the press.
    {
      const { control, setState } = await renderForm();
      await fireEvent.changeText(amountField(), '45000');
      const press = renderedOnPress(saveButton());
      await setState({ status: 'failed', error: new Error('closed') }, false);
      await act(async () => press());
      expect(control.log).toEqual([]);
      expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
      expect(tryAgainButtons()).toHaveLength(1);
      expect(saveButton()).toBeDisabled();
      await screen.unmount();
    }

    // Try again: the form rendered ready, the opener is failed at the press: retry() runs first.
    {
      const { control, setState } = await renderForm();
      await sendFirst(control, { status: 'not-committed', reason: 'storage-error' });
      const press = renderedOnPress(tryAgainButtons()[0]);
      await setState({ status: 'failed', error: new Error('closed') }, false);
      control.retryOpens = true;
      await act(async () => press());
      // The reopen succeeds; the stored command goes only after it.
      expect(control.log).toEqual(['create', 'retry', 'create']);
      expect(control.creates[1]!.command).toEqual(control.creates[0]!.command);
      await screen.unmount();
    }

    // Try again: the form rendered failed, the opener is ready at the press: no retry().
    {
      const { control, setState } = await renderForm();
      await sendFirst(control, { status: 'not-committed', reason: 'storage-error' });
      await setState({ status: 'failed', error: new Error('closed') }, true);
      expect(screen.getByText(ledgerCopy.vi.failed)).toBeOnTheScreen();
      expect(tryAgainButtons()).toHaveLength(1);
      const press = renderedOnPress(tryAgainButtons()[0]);
      await setState({ status: 'ready' }, false);
      await act(async () => press());
      expect(control.log).toEqual(['create', 'create']);
      await screen.unmount();
    }
  });
});
