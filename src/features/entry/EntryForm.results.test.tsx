import { act, fireEvent, render, screen } from '@testing-library/react-native';

import { AppShell } from '../../app/AppShell';
import { entryFormCopy, shellCopy } from '../../shared/i18n/entryFormCopy';
import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import type { LedgerPort } from '../ledger/ports';
import { EntryForm } from './EntryForm';
import { createDraftStore, type DraftStore } from './draftStore';
import type { EntryCommand, EntryPort, EntryRecord, EntryResolveResult, EntrySaveResult } from './ports';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const TODAY = '2027-05-21' as LocalDate;

function resultPort() {
  const control = {
    creates: [] as { command: EntryCommand; answer: (result: EntrySaveResult) => void }[],
    resolves: [] as { id: string; answer: (result: EntryResolveResult) => void }[],
    made: 0,
  };
  const port: LedgerPort & EntryPort = {
    getState: () => ({ status: 'ready' }),
    subscribe: () => () => undefined,
    retry: async () => undefined,
    repository: {
      listMonth: async () => ({ ok: true, entries: [] }),
      monthTotals: async () => ({ ok: true, expense: 0, income: 0 }),
      createEntry: (command) => new Promise((resolve) => control.creates.push({ command, answer: resolve })),
      resolveOperation: (id) => new Promise((resolve) => control.resolves.push({ id, answer: resolve })),
    },
  };
  const store = createDraftStore({
    port,
    newOperationId: () => `00000000-0000-4000-8000-00000000000${(control.made += 1)}`,
    readToday: () => TODAY,
  });
  return { port, control, store };
}

type Setup = ReturnType<typeof resultPort>;

async function renderForm(language: Language): Promise<Setup & { show: (language: Language) => Promise<void> }> {
  const setup = resultPort();
  setup.store.open();
  const element = (lang: Language) => (
    <EntryForm store={setup.store} port={setup.port} language={lang} today={TODAY} onBack={() => undefined} keyboardOffset={0} />
  );
  const view = await render(element(language));
  return { ...setup, show: async (lang) => view.rerender(element(lang)) };
}

const amountField = (language: Language) => screen.getByLabelText(entryFormCopy[language].amountLabel);
const noteField = (language: Language) => screen.getByLabelText(entryFormCopy[language].noteLabel);
const saveButton = (language: Language) => screen.getByRole('button', { name: entryFormCopy[language].save });
const tryAgain = (language: Language) => screen.getByRole('button', { name: entryFormCopy[language].tryAgain });
const advance = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

async function answerLast(control: Setup['control'], result: EntrySaveResult) {
  await act(async () => control.creates[control.creates.length - 1]!.answer(result));
}

function textOf(testID: string): string {
  const children = screen.getByTestId(testID).props.children as unknown;
  return Array.isArray(children) ? children.join('') : String(children ?? '');
}

describe('EntryForm results', () => {
  afterEach(() => jest.useRealTimers());

  it('a refusal keeps the draft and shows its message inline in both languages', async () => {
    // The IDs of a stored-value problem follow its message: they point to the damaged entries.
    const cases = [
      ['future', 'entry-message', 'dateFuture', []],
      ['too-long', 'entry-note-message', 'noteTooLong', []],
      ['lone-surrogate', 'entry-note-message', 'noteLoneSurrogate', []],
      ['overflow', 'entry-message', 'overflow', []],
      ['stored-value-problem', 'entry-message', 'storedValueProblem', ['e-7', 'e-9']],
    ] as const;
    for (const language of ['vi', 'en'] as const) {
      for (const [reason, where, key, ids] of cases) {
        const { control, store } = await renderForm(language);
        await fireEvent.changeText(amountField(language), '45000');
        await fireEvent.changeText(noteField(language), 'Phở');
        await fireEvent.press(saveButton(language));
        expect(saveButton(language)).toBeDisabled();
        await answerLast(control, ids.length > 0 ? { status: 'not-committed', reason, ids } : { status: 'not-committed', reason });
        const message = entryFormCopy[language].messages[key];
        expect({ reason, language, text: textOf(where) }).toEqual({
          reason,
          language,
          text: ids.length > 0 ? `${message} e-7, e-9` : message,
        });
        // The draft stays and unlocks.
        expect(amountField(language).props.value).toBe('45000');
        expect(noteField(language).props.value).toBe('Phở');
        expect(amountField(language).props.editable).toBe(true);
        expect(saveButton(language)).toBeEnabled();
        expect(store.getState().outcome).toBeNull();
        expect(screen.queryByText(shellCopy[language].saved)).toBeNull();
        await screen.unmount();
      }
    }
  });

  it('a storage or device error retries with the stored command and a repeat gives advice', async () => {
    for (const [language, typed, other] of [
      ['vi', '45.000', 'en'],
      ['en', '45,000', 'vi'],
    ] as const) {
      for (const reason of ['storage-error', 'device-error'] as const) {
        const { control, show } = await renderForm(language);
        await fireEvent.changeText(amountField(language), typed);
        await fireEvent.press(saveButton(language));
        const id = control.creates[0]!.command.operationId;
        await answerLast(control, { status: 'not-committed', reason });
        expect(textOf('entry-message')).toBe(entryFormCopy[language].messages.notSaved);
        expect(amountField(language).props.value).toBe(typed);

        // The device language changes before Try again: the stored command goes unchanged.
        await show(other);
        await fireEvent.press(tryAgain(other));
        expect(control.creates).toHaveLength(2);
        expect(control.creates[1]!.command).toEqual(control.creates[0]!.command);
        expect(control.creates[1]!.command).toMatchObject({ amount: 45000, operationId: id });

        await answerLast(control, { status: 'not-committed', reason });
        expect(textOf('entry-message')).toBe(entryFormCopy[other].notSavedAgain);
        expect(control.made).toBe(1);
        await screen.unmount();
      }
    }
    // The repeat message carries the swipe-away advice in both languages.
    expect(entryFormCopy.vi.notSavedAgain).toMatch(/vuốt Sổ Kỳ/);
    expect(entryFormCopy.en.notSavedAgain).toMatch(/[Ss]wipe Tallybook/);
  });

  it('a save that never settles advises a restart and never makes a new ID', async () => {
    jest.useFakeTimers();
    for (const language of ['vi', 'en'] as const) {
      const copy = entryFormCopy[language];
      const { control } = await renderForm(language);
      await fireEvent.changeText(amountField(language), '45000');
      await fireEvent.press(saveButton(language));
      await advance(1_999);
      expect(screen.queryByText(copy.stillSaving)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stillSaving)).toBeOnTheScreen();
      await advance(12_999);
      expect(screen.queryByText(copy.stallAdvice)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stallAdvice)).toBeOnTheScreen();
      expect(amountField(language).props.editable).toBe(false);
      expect(noteField(language).props.editable).toBe(false);
      expect(saveButton(language)).toBeDisabled();
      // Every radio of the form, the two kinds and the six categories, is locked too.
      const radios = screen.getAllByRole('radio');
      expect(radios).toHaveLength(8);
      for (const radio of radios) expect(radio).toBeDisabled();
      await fireEvent.changeText(amountField(language), '99');
      await fireEvent.press(saveButton(language));
      await advance(45_000);
      expect(control.creates).toHaveLength(1);
      expect(control.resolves).toHaveLength(0);
      expect(control.made).toBe(1);
      expect(amountField(language).props.value).toBe('45000');
      await screen.unmount();
    }
  });

  it('a resolve ends with Saved only when the stored entry equals the stored command', async () => {
    const differing: [string, (entry: EntryRecord) => EntryRecord, string, string][] = [
      ['amount', (e) => ({ ...e, amount: 46000 }), 'Tháng 5, 2027', 'Đã chi'],
      ['kind', (e) => ({ ...e, kind: 'income', categoryCode: 'income' }), 'Tháng 5, 2027', 'Đã thu'],
      ['category', (e) => ({ ...e, categoryCode: 'shopping' }), 'Tháng 5, 2027', 'Đã chi'],
      ['date', (e) => ({ ...e, localDate: '2027-04-30' as LocalDate }), 'Tháng 4, 2027', 'Đã chi'],
      ['note', (e) => ({ ...e, description: 'Bún' }), 'Tháng 5, 2027', 'Đã chi'],
    ];
    const run = async (stored: (entry: EntryRecord) => EntryRecord, note = 'Phở') => {
      const { port, control, store } = resultPort();
      const view = await render(<AppShell port={port} store={store as DraftStore} language="vi" today={TODAY} />);
      await act(async () => undefined);
      await fireEvent.press(screen.getByRole('tab', { name: shellCopy.vi.addTabName }));
      await fireEvent.changeText(amountField('vi'), '45000');
      await fireEvent.changeText(noteField('vi'), note);
      await fireEvent.press(saveButton('vi'));
      await answerLast(control, { status: 'unknown' });
      await fireEvent.press(tryAgain('vi'));
      const command = control.creates[0]!.command;
      const entry: EntryRecord = {
        id: 'entry-other',
        kind: command.kind,
        amount: command.amount,
        categoryCode: command.categoryCode,
        localDate: command.localDate,
        description: command.description,
      };
      await act(async () => control.resolves[0]!.answer({ status: 'committed', entry: stored(entry) }));
      await act(async () => undefined);
      return { view, control };
    };

    for (const [field, change, month, kind] of differing) {
      const { view } = await run(change);
      expect({ field, notice: textOf('shell-notice') }).toEqual({ field, notice: shellCopy.vi.earlierVersion });
      expect(screen.queryByText(shellCopy.vi.saved)).toBeNull();
      expect(screen.getByText(month)).toBeOnTheScreen();
      expect(screen.getByRole('radio', { name: kind })).toBeChecked();
      expect(screen.getByRole('tab', { name: shellCopy.vi.ledgerTab })).toBeSelected();
      await view.unmount();
    }

    // Equal in the five fields, with another entry ID and another createdAt: Saved.
    {
      const { view } = await run((e) => ({ ...e, id: 'entry-9', createdAt: '2027-05-21T08:00:00Z' }) as EntryRecord);
      expect(textOf('shell-notice')).toBe(shellCopy.vi.saved);
      expect(screen.getByRole('radio', { name: 'Đã chi' })).toBeChecked();
      await view.unmount();
    }

    // A note that differs only by NFC against NFD form counts as equal.
    {
      const { view } = await run((e) => ({ ...e, description: e.description.normalize('NFD') }), 'Phở'.normalize('NFC'));
      expect(textOf('shell-notice')).toBe(shellCopy.vi.saved);
      await view.unmount();
    }
  });

  it('a resolve that never settles advises a restart and a settled save shows no advice', async () => {
    jest.useFakeTimers();
    const copy = entryFormCopy.vi;

    // A resolve that never settles.
    {
      const { control } = await renderForm('vi');
      await fireEvent.changeText(amountField('vi'), '45000');
      await fireEvent.press(saveButton('vi'));
      await answerLast(control, { status: 'unknown' });
      await fireEvent.press(tryAgain('vi'));
      expect(control.resolves).toHaveLength(1);
      await advance(1_999);
      expect(screen.queryByText(copy.stillSaving)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stillSaving)).toBeOnTheScreen();
      await advance(12_999);
      expect(screen.queryByText(copy.stallAdvice)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stallAdvice)).toBeOnTheScreen();
      expect(amountField('vi').props.editable).toBe(false);
      expect(tryAgain('vi')).toBeDisabled();
      await fireEvent.press(tryAgain('vi'));
      await advance(45_000);
      expect(control.resolves).toHaveLength(1);
      expect(control.creates).toHaveLength(1);
      expect(control.made).toBe(1);
      await screen.unmount();
    }

    // A save that settles as storage-error at 5 s: no advice at 15 s; Try again counts from its own press.
    {
      const { control } = await renderForm('vi');
      await fireEvent.changeText(amountField('vi'), '45000');
      await fireEvent.press(saveButton('vi'));
      await advance(5_000);
      await answerLast(control, { status: 'not-committed', reason: 'storage-error' });
      expect(screen.queryByText(copy.stillSaving)).toBeNull();
      await advance(10_000);
      expect(screen.queryByText(copy.stallAdvice)).toBeNull();
      await advance(3_000);
      await fireEvent.press(tryAgain('vi'));
      expect(control.creates).toHaveLength(2);
      await advance(1_999);
      expect(screen.queryByText(copy.stillSaving)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stillSaving)).toBeOnTheScreen();
      await advance(12_999);
      expect(screen.queryByText(copy.stallAdvice)).toBeNull();
      await advance(1);
      expect(screen.getByText(copy.stallAdvice)).toBeOnTheScreen();
      await screen.unmount();
    }
  });
});
