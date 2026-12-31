import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { TextInput } from 'react-native';

import { entryCopy } from '../../shared/i18n/entryCopy';
import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import { EntryForm } from './EntryForm';
import { createDraftStore } from './draftStore';
import type { EntryCommand, EntryOpenerState, EntryPort, EntryResolveResult, EntrySaveResult } from './ports';

const TODAY = '2027-05-21' as LocalDate;

function formPort() {
  const control = {
    state: { status: 'ready' } as EntryOpenerState,
    listeners: new Set<(state: EntryOpenerState) => void>(),
    creates: [] as { command: EntryCommand; answer: (result: EntrySaveResult) => void }[],
    resolves: [] as { id: string; answer: (result: EntryResolveResult) => void }[],
    retries: 0,
    retryRejects: false,
  };
  const port: EntryPort = {
    getState: () => control.state,
    subscribe: (listener) => {
      control.listeners.add(listener);
      return () => control.listeners.delete(listener);
    },
    retry: async () => {
      control.retries += 1;
      if (control.retryRejects) throw new Error('reopen failed');
    },
    repository: {
      createEntry: (command) => new Promise((resolve) => control.creates.push({ command, answer: resolve })),
      resolveOperation: (id) => new Promise((resolve) => control.resolves.push({ id, answer: resolve })),
    },
  };
  const setState = (state: EntryOpenerState) =>
    act(async () => {
      control.state = state;
      for (const listener of control.listeners) listener(state);
    });
  return { port, control, setState };
}

const ids = { made: 0, failing: false };

async function renderForm(language: Language = 'vi') {
  const { port, control, setState } = formPort();
  ids.made = 0;
  ids.failing = false;
  const store = createDraftStore({
    port,
    newOperationId: () => {
      ids.made += 1;
      if (ids.failing) throw new Error('no ID');
      return `00000000-0000-4000-8000-00000000000${ids.made}`;
    },
    readToday: () => TODAY,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  store.open();
  await render(<EntryForm store={store} port={port} language={language} today={TODAY} onBack={() => undefined} keyboardOffset={0} />);
  return { store, control, setState };
}

let focused: (string | undefined)[];
beforeEach(() => {
  focused = [];
  jest
    .spyOn((TextInput as unknown as { prototype: { focus: () => void } }).prototype, 'focus')
    .mockImplementation(function (this: { props: { accessibilityLabel?: string } }) {
      focused.push(this.props.accessibilityLabel);
    });
});
afterEach(() => jest.restoreAllMocks());

const amount = (language: Language) => screen.getByLabelText(entryFormCopy[language].amountLabel);
const note = (language: Language) => screen.getByLabelText(entryFormCopy[language].noteLabel);
const saveButton = (language: Language) => screen.getByRole('button', { name: entryFormCopy[language].save });
const tryAgainButtons = (language: Language) => screen.queryAllByRole('button', { name: entryFormCopy[language].tryAgain });

describe('EntryForm validation', () => {
  it('shows the opener state and disables Save outside ready', async () => {
    for (const language of ['vi', 'en'] as const) {
      const copy = ledgerCopy[language];
      const cases: [EntryOpenerState, string, number][] = [
        [{ status: 'opening' }, copy.opening, 0],
        [{ status: 'failed', error: new Error('x') }, copy.failed, 1],
        [{ status: 'too-new', version: 9 }, copy.tooNew, 0],
        [{ status: 'closed' }, copy.closed, 0],
      ];
      // In each phase the form can show: editing, refused, retryable, saving, unknown and idError.
      const phases: ((s: Awaited<ReturnType<typeof renderForm>>) => Promise<void>)[] = [
        async () => undefined,
        async () => {
          await fireEvent.press(saveButton(language));
        },
        async ({ control }) => {
          await fireEvent.changeText(amount(language), '45000');
          await fireEvent.press(saveButton(language));
          await act(async () => control.creates[0]!.answer({ status: 'not-committed', reason: 'storage-error' }));
        },
        async () => {
          await fireEvent.changeText(amount(language), '45000');
          await fireEvent.press(saveButton(language));
        },
        async ({ control }) => {
          await fireEvent.changeText(amount(language), '45000');
          await fireEvent.press(saveButton(language));
          await act(async () => control.creates[0]!.answer({ status: 'unknown' }));
        },
        async ({ control }) => {
          await fireEvent.changeText(amount(language), '45000');
          await fireEvent.press(saveButton(language));
          await act(async () => control.creates[0]!.answer({ status: 'not-committed', reason: 'overflow' }));
          ids.failing = true;
          await fireEvent.changeText(amount(language), '46000');
        },
      ];
      const reached: string[] = [];
      for (const reach of phases) {
        for (const [state, message, tries] of cases) {
          const rendered = await renderForm(language);
          await reach(rendered);
          await rendered.setState(state);
          const phase = rendered.store.getState().phase;
          if (!reached.includes(phase)) reached.push(phase);
          expect(screen.getByText(message)).toBeOnTheScreen();
          expect(saveButton(language)).toBeDisabled();
          // One Try again for a failed opener; a phase with its own Try again shows that one alone.
          const ownTryAgain = ['retryable', 'unknown', 'idError'].includes(phase) ? 1 : 0;
          expect({ phase, status: state.status, tries: tryAgainButtons(language).length }).toEqual({
            phase,
            status: state.status,
            tries: Math.max(tries, ownTryAgain),
          });
          await screen.unmount();
        }
      }
      expect(reached).toEqual(['editing', 'refused', 'retryable', 'saving', 'unknown', 'idError']);
    }
  });

  it('shows each amount reason inline in both languages and accepts the maximum', async () => {
    const reasons: [string, Language, keyof (typeof entryFormCopy)['vi']['messages']][] = [
      ['', 'vi', 'amountEmpty'],
      ['0', 'vi', 'amountZero'],
      ['-5', 'vi', 'amountSign'],
      ['45.000,5', 'vi', 'amountFraction'],
      ['45,0000', 'en', 'amountMalformed'],
      ['1e5', 'vi', 'amountExponent'],
      ['10.000.000.000', 'vi', 'amountTooLarge'],
      ['', 'en', 'amountEmpty'],
      ['0', 'en', 'amountZero'],
      ['-5', 'en', 'amountSign'],
      ['1e5', 'en', 'amountExponent'],
      ['10,000,000,000', 'en', 'amountTooLarge'],
    ];
    for (const [text, language, key] of reasons) {
      const { control } = await renderForm(language);
      await fireEvent.changeText(amount(language), text);
      focused = [];
      await fireEvent.press(saveButton(language));
      expect({ text, language, message: screen.getByTestId('entry-amount-message').props.children }).toEqual({
        text,
        language,
        message: entryFormCopy[language].messages[key],
      });
      expect(focused).toEqual([entryFormCopy[language].amountLabel]);
      expect(control.creates).toHaveLength(0);
      await screen.unmount();
    }
    for (const [text, language] of [
      ['9.999.999.999', 'vi'],
      ['9,999,999,999', 'en'],
    ] as const) {
      const { control } = await renderForm(language);
      await fireEvent.changeText(amount(language), text);
      await fireEvent.press(saveButton(language));
      expect(control.creates.map((c) => c.command.amount)).toEqual([9_999_999_999]);
      await screen.unmount();
    }
  });

  it('shows the parsed amount and keeps a paste whole', async () => {
    const { control } = await renderForm('vi');
    await fireEvent.changeText(amount('vi'), '450000');
    expect(amount('vi').props.value).toBe('450000');
    expect(screen.getByTestId('entry-amount-parsed')).toHaveTextContent('450.000 ₫');
    expect(amount('vi').props.keyboardType).toBe('numeric');
    // No field of the form sets maxLength.
    for (const label of [entryFormCopy.vi.amountLabel, entryFormCopy.vi.noteLabel]) {
      expect(screen.getByLabelText(label).props.maxLength).toBeUndefined();
    }
    // A 12-digit paste is kept whole and refused on Save.
    await fireEvent.changeText(amount('vi'), '123456789012');
    expect(amount('vi').props.value).toBe('123456789012');
    await fireEvent.press(saveButton('vi'));
    expect(screen.getByTestId('entry-amount-message')).toHaveTextContent(entryFormCopy.vi.messages.amountTooLarge);
    // A 101-character note is kept whole and refused on Save.
    const long = 'a'.repeat(101);
    await fireEvent.changeText(amount('vi'), '45000');
    await fireEvent.changeText(note('vi'), long);
    expect(note('vi').props.value).toBe(long);
    await fireEvent.press(saveButton('vi'));
    expect(screen.getByTestId('entry-note-message')).toHaveTextContent(entryFormCopy.vi.messages.noteTooLong);
    expect(control.creates).toHaveLength(0);
  });

  it('offers categories by kind and focuses the first error', async () => {
    for (const language of ['vi', 'en'] as const) {
      const names = entryCopy[language].categories;
      const { control } = await renderForm(language);
      const radios = screen.getAllByRole('radio');
      const expenseNames = [names.food, names.shopping, names.transport, names.household, names.entertainment, names.other];
      for (const name of expenseNames) {
        expect(screen.getByRole('radio', { name })).toBeOnTheScreen();
      }
      expect(screen.getByRole('radio', { name: names.food })).toBeChecked();
      expect(radios.filter((radio) => expenseNames.includes(radio.props.accessibilityLabel))).toHaveLength(6);

      // Income offers no category and sends income / income.
      await fireEvent.press(screen.getByRole('radio', { name: entryCopy[language].income }));
      for (const name of expenseNames) {
        expect(screen.queryByRole('radio', { name })).toBeNull();
      }
      await fireEvent.changeText(amount(language), '900000');
      // 100 characters after NFC (200 code units in NFD) are accepted.
      await fireEvent.changeText(note(language), 'é'.normalize('NFD').repeat(100));
      await fireEvent.press(saveButton(language));
      expect(control.creates[0]!.command).toMatchObject({ kind: 'income', categoryCode: 'income', amount: 900000 });
      await screen.unmount();

      // Focus goes to the first field with an error.
      await renderForm(language);
      await fireEvent.changeText(note(language), 'b'.repeat(101));
      focused = [];
      await fireEvent.press(saveButton(language));
      expect(focused).toEqual([entryFormCopy[language].amountLabel]);
      await fireEvent.changeText(amount(language), '45000');
      focused = [];
      await fireEvent.press(saveButton(language));
      expect(focused).toEqual([entryFormCopy[language].noteLabel]);
      await screen.unmount();
    }
  });

  it('acts with each Try again only where it can do something (second review, findings 3, 4 and 10)', async () => {
    const failed: EntryOpenerState = { status: 'failed', error: new Error('closed') };
    const toRetryable = async (control: ReturnType<typeof formPort>['control']) => {
      await fireEvent.changeText(amount('vi'), '45000');
      await fireEvent.press(saveButton('vi'));
      await act(async () => control.creates[0]!.answer({ status: 'not-committed', reason: 'storage-error' }));
    };

    // Finding 3: in retryable, Try again is disabled while the opener is opening, too new or closed.
    for (const [state, enabled] of [
      [{ status: 'opening' }, false],
      [{ status: 'too-new', version: 9 }, false],
      [{ status: 'closed' }, false],
      [{ status: 'ready' }, true],
      [failed, true],
    ] as const) {
      const { control, setState } = await renderForm('vi');
      await toRetryable(control);
      await setState(state);
      const buttons = tryAgainButtons('vi');
      expect({ status: state.status, count: buttons.length, enabled: !buttons[0]!.props.accessibilityState?.disabled }).toEqual({
        status: state.status,
        count: 1,
        enabled,
      });
      await screen.unmount();
    }

    // Finding 4: in idError with a failed opener, one press retries the opener and makes the ID.
    {
      const { control, setState, store } = await renderForm('vi');
      ids.failing = true;
      await toRetryable(control);
      await fireEvent.changeText(amount('vi'), '46000');
      expect(store.getState().phase).toBe('idError');
      await setState(failed);
      expect(tryAgainButtons('vi')).toHaveLength(1);
      ids.failing = false;
      const made = ids.made;
      await fireEvent.press(tryAgainButtons('vi')[0]!);
      expect(control.retries).toBe(1);
      expect(ids.made).toBe(made + 1);
      expect(store.getState().phase).toBe('editing');
      await screen.unmount();
    }

    // Finding 10: the opener's own Try again in editing calls retry(), also when it rejects.
    {
      const { control, setState, store } = await renderForm('vi');
      await setState(failed);
      control.retryRejects = true;
      await fireEvent.press(tryAgainButtons('vi')[0]!);
      await act(async () => undefined);
      expect(control.retries).toBe(1);
      expect(store.getState().phase).toBe('editing');
      await screen.unmount();
    }

    // Finding 10: the parsed line follows the display language.
    {
      await renderForm('en');
      await fireEvent.changeText(amount('en'), '450,000');
      expect(screen.getByTestId('entry-amount-parsed')).toHaveTextContent('450,000 ₫');
      await screen.unmount();
    }
  });
});
