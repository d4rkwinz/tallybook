import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, Keyboard, TextInput } from 'react-native';

import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import { EntryForm } from './EntryForm';
import { createDraftStore } from './draftStore';
import type { EntryCommand, EntryOpenerState, EntryPort, EntryResolveResult, EntrySaveResult } from './ports';

// The form's date field and the calendar on a fake port: the date the field shows is the
// date Save sends; a chosen day after today is refused and kept (L6, C3); a shown date after
// today follows record-entry-form rev 4; the calendar after a failed save keeps the stored
// command's day (C6).

const CHOSEN_FUTURE = { vi: 'Ngày này chưa tới. Hãy chọn ngày khác.', en: 'This date has not come yet. Choose another day.' };
const SHOWN_FUTURE = { vi: 'Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay.', en: 'This date has not come yet. Save again to use today.' };

let today: LocalDate;
let creates: { command: EntryCommand; answer: (result: EntrySaveResult) => void }[];
let focused: (string | undefined)[];
let a11y: jest.SpyInstance;

function makePort(): EntryPort {
  const state: EntryOpenerState = { status: 'ready' };
  return {
    getState: () => state,
    subscribe: () => () => undefined,
    retry: async () => undefined,
    repository: {
      createEntry: (command) => new Promise((resolve) => creates.push({ command, answer: resolve })),
      resolveOperation: () => new Promise<EntryResolveResult>(() => undefined),
    },
  };
}

async function mount(language: Language = 'vi') {
  const port = makePort();
  let made = 0;
  const store = createDraftStore({
    port,
    newOperationId: () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, '0')}`,
    readToday: () => today,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  store.open();
  const element = () => <EntryForm store={store} port={port} language={language} today={today} onBack={() => undefined} keyboardOffset={0} />;
  const view = await render(element());
  const rerender = async () => {
    await act(async () => view.rerender(element()));
  };
  return { store, rerender };
}

const copyOf = (language: Language) => entryFormCopy[language];
const amount = (language: Language = 'vi') => screen.getByLabelText(copyOf(language).amountLabel);
const save = (language: Language = 'vi') => screen.getByRole('button', { name: copyOf(language).save });
const tryAgain = () => screen.getByRole('button', { name: copyOf('vi').tryAgain });
const dateField = () => screen.getByTestId('entry-date');
const dateText = () => String(dateField().props.children);
const calendar = () => screen.queryByTestId('calendar-dialog');
const day = (date: string) => screen.getByTestId(`calendar-day-${date}`);
const previousMonth = () => within(screen.getByTestId('calendar-dialog')).getByRole('button', { name: 'Tháng trước' });
const cancel = () => within(screen.getByTestId('calendar-dialog')).getByRole('button', { name: 'Hủy' });
const calendarMonth = () => String(screen.getByTestId('calendar-month').props.children);
const sent = () => creates.map(({ command }) => command.localDate);

async function choose(date: string) {
  await fireEvent.press(dateField());
  for (let i = 0; i < 12 && screen.queryByTestId(`calendar-day-${date}`) === null; i += 1) await fireEvent.press(previousMonth());
  await fireEvent.press(day(date));
}

async function backEvent() {
  const modal = screen.getByTestId('calendar-dialog').parent!.parent!;
  await act(async () => modal.props.onRequestClose());
}

beforeEach(() => {
  today = '2027-05-21' as LocalDate;
  creates = [];
  focused = [];
  jest
    .spyOn((TextInput as unknown as { prototype: { focus: () => void } }).prototype, 'focus')
    .mockImplementation(function (this: { props: { accessibilityLabel?: string } }) {
      focused.push(this.props.accessibilityLabel);
    });
  a11y = jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

describe('EntryForm date', () => {
  it('shows the accepted date text in the field', async () => {
    for (const [language, text] of [
      ['vi', 'Ngày: Hôm nay, 21 tháng 5'],
      ['en', 'Date: Today, May 21'],
    ] as const) {
      await mount(language);
      expect(screen.getAllByText(text)).toHaveLength(1);
      expect(screen.getByText(text)).toBe(dateField());
      expect(screen.getByRole('button', { name: text })).toBe(dateField());
      await cleanup();
    }
  });

  it('sends the chosen day', async () => {
    const { store, rerender } = await mount();
    await fireEvent.changeText(amount(), '45000');
    await fireEvent.press(dateField());
    await fireEvent.press(previousMonth());
    expect(calendarMonth()).toBe('Tháng 4, 2027');
    await fireEvent.press(day('2027-04-30'));
    expect(calendar()).toBeNull();
    expect(dateText()).toBe('Ngày: 30 tháng 4');
    // Back and Hủy leave the draft unchanged.
    const before = store.getState();
    await fireEvent.press(dateField());
    await backEvent();
    expect(calendar()).toBeNull();
    await fireEvent.press(dateField());
    await fireEvent.press(cancel());
    expect(calendar()).toBeNull();
    expect(store.getState()).toBe(before);
    expect(dateText()).toBe('Ngày: 30 tháng 4');
    await fireEvent.press(save());
    expect(sent()).toEqual(['2027-04-30']);
    await cleanup();

    // A day chosen at 23:59 is sent unchanged after midnight.
    creates = [];
    today = '2027-05-21' as LocalDate;
    const second = await mount();
    await fireEvent.changeText(amount(), '45000');
    await choose('2027-05-21');
    today = '2027-05-22' as LocalDate;
    await second.rerender();
    expect(dateText()).toBe('Ngày: Hôm qua, 21 tháng 5');
    await fireEvent.press(save());
    expect(sent()).toEqual(['2027-05-21']);
    void rerender;
  });

  it('closes the keyboard before the calendar opens', async () => {
    await mount();
    await fireEvent(amount(), 'focus');
    const calendarAtDismiss: boolean[] = [];
    const dismiss = jest.spyOn(Keyboard, 'dismiss').mockImplementation(() => {
      calendarAtDismiss.push(calendar() !== null);
    });
    await fireEvent.press(dateField());
    expect(dismiss).toHaveBeenCalledTimes(1);
    expect(calendarAtDismiss).toEqual([false]);
    expect(calendar()).not.toBeNull();
    expect(screen.getByText('Chọn ngày')).toBeTruthy();
  });

  it('opens on today when no day is chosen', async () => {
    today = '2027-05-31' as LocalDate;
    const first = await mount();
    await fireEvent.changeText(amount(), '45000');
    today = '2027-06-01' as LocalDate;
    await first.rerender();
    await fireEvent.press(dateField());
    expect(calendarMonth()).toBe('Tháng 6, 2027');
    expect(day('2027-06-01').props.accessibilityState.selected).toBe(true);
    expect(dateText()).toBe('Ngày: Hôm nay, 1 tháng 6');
    await fireEvent.press(previousMonth());
    expect(day('2027-05-31').props.accessibilityState.selected).toBe(false);
    await fireEvent.press(day('2027-05-31'));
    await fireEvent.press(save());
    expect(sent()).toEqual(['2027-05-31']);
    await cleanup();

    // No day chosen and no calendar: the shown date of record-entry-form rev 4.
    creates = [];
    today = '2027-05-31' as LocalDate;
    const second = await mount();
    await fireEvent.changeText(amount(), '45000');
    today = '2027-06-01' as LocalDate;
    await second.rerender();
    expect(dateText()).toBe('Ngày: Hôm qua, 31 tháng 5');
    await fireEvent.press(save());
    expect(sent()).toEqual(['2027-05-31']);
  });

  it('refuses a chosen day after today and focuses the first error', async () => {
    for (const language of ['vi', 'en'] as const) {
      creates = [];
      focused = [];
      a11y.mockClear();
      today = '2027-05-21' as LocalDate;
      const { rerender } = await mount(language);
      await fireEvent.changeText(amount(language), '45000');
      await fireEvent.press(dateField());
      await fireEvent.press(day('2027-05-21'));
      today = '2027-05-20' as LocalDate;
      await rerender();
      await fireEvent.press(save(language));
      expect(screen.getByTestId('entry-date-message')).toHaveTextContent(CHOSEN_FUTURE[language]);
      expect(a11y).toHaveBeenCalledTimes(1);
      expect(a11y.mock.calls[0]![1]).toBe('focus');
      // The node the event names is the date field (testID entry-date, the role button).
      const node = a11y.mock.calls[0]![0] as { props?: { testID?: string; accessibilityRole?: string } };
      expect({ testID: node.props?.testID, role: node.props?.accessibilityRole }).toEqual({ testID: 'entry-date', role: 'button' });
      expect(focused).toEqual([]);
      expect(creates).toHaveLength(0);
      expect(dateText()).toBe(language === 'vi' ? 'Ngày: 21 tháng 5' : 'Date: May 21');
      await fireEvent.press(save(language));
      expect(creates).toHaveLength(0);
      expect(screen.getByTestId('entry-date-message')).toHaveTextContent(CHOSEN_FUTURE[language]);

      // With an empty amount as well, the amount takes the focus and the date keeps its message.
      await fireEvent.changeText(amount(language), '');
      a11y.mockClear();
      focused = [];
      await fireEvent.press(save(language));
      expect(focused).toEqual([copyOf(language).amountLabel]);
      expect(a11y).not.toHaveBeenCalled();
      expect(screen.getByTestId('entry-date-message')).toHaveTextContent(CHOSEN_FUTURE[language]);

      // With the amount typed again, another day is sent and the message goes.
      await fireEvent.changeText(amount(language), '45000');
      await fireEvent.press(dateField());
      await fireEvent.press(day('2027-05-20'));
      await fireEvent.press(save(language));
      expect(sent()).toEqual(['2027-05-20']);
      expect(screen.queryByText(CHOSEN_FUTURE[language])).toBeNull();
      await cleanup();
    }
  });

  it('refuses a future shown date as record-entry-form does and moves it to today', async () => {
    for (const language of ['vi', 'en'] as const) {
      creates = [];
      today = '2027-05-21' as LocalDate;
      const { rerender } = await mount(language);
      await fireEvent.changeText(amount(language), '45000');
      today = '2027-05-20' as LocalDate;
      await rerender();
      await fireEvent.press(save(language));
      expect(creates).toHaveLength(0);
      expect(screen.getByText(SHOWN_FUTURE[language])).toBeTruthy();
      expect(screen.queryByText(CHOSEN_FUTURE[language])).toBeNull();
      expect(dateText()).toBe(language === 'vi' ? 'Ngày: Hôm nay, 20 tháng 5' : 'Date: Today, May 20');
      await fireEvent.press(save(language));
      expect(sent()).toEqual(['2027-05-20']);
      await cleanup();
    }

    // A future answer of the storage to a retry of a pinned date moves the form to today too.
    creates = [];
    today = '2027-05-21' as LocalDate;
    const { rerender } = await mount();
    await fireEvent.changeText(amount(), '45000');
    await fireEvent.press(save());
    const first = creates[0]!;
    await act(async () => first.answer({ status: 'not-committed', reason: 'storage-error' }));
    today = '2027-05-20' as LocalDate;
    await rerender();
    await fireEvent.press(tryAgain());
    expect(creates[1]!.command).toEqual(first.command);
    await act(async () => creates[1]!.answer({ status: 'not-committed', reason: 'future' }));
    expect(screen.getByText(SHOWN_FUTURE.vi)).toBeTruthy();
    expect(screen.queryByText(CHOSEN_FUTURE.vi)).toBeNull();
    expect(dateText()).toBe('Ngày: Hôm nay, 20 tháng 5');
    await fireEvent.press(save());
    expect(creates[2]!.command.localDate).toBe('2027-05-20');
    expect(creates[2]!.command.operationId).not.toBe(first.command.operationId);
  });

  it('shows the chosen-day message for a future answer after a retry', async () => {
    const { rerender } = await mount();
    await fireEvent.changeText(amount(), '45000');
    await choose('2027-05-21');
    await fireEvent.press(save());
    await act(async () => creates[0]!.answer({ status: 'not-committed', reason: 'storage-error' }));
    today = '2027-05-20' as LocalDate;
    await rerender();
    await fireEvent.press(tryAgain());
    await act(async () => creates[1]!.answer({ status: 'not-committed', reason: 'future' }));
    expect(screen.getByTestId('entry-date-message')).toHaveTextContent(CHOSEN_FUTURE.vi);
    expect(dateText()).toBe('Ngày: 21 tháng 5');
    expect(screen.queryByText(SHOWN_FUTURE.vi)).toBeNull();
  });

  it('keeps a locked draft and renews the ID after a refusal', async () => {
    const { store } = await mount();
    await fireEvent.changeText(amount(), '45000');
    await choose('2027-05-18');
    // An open calendar closes when a Save through the store locks the draft.
    await fireEvent.press(dateField());
    expect(calendar()).not.toBeNull();
    await act(async () => store.save('vi'));
    expect(store.getState().phase).toBe('saving');
    expect(calendar()).toBeNull();
    const command = store.getState().command;
    expect(command?.localDate).toBe('2027-05-18');
    for (const phase of ['saving', 'unknown'] as const) {
      if (phase === 'unknown') await act(async () => creates[0]!.answer({ status: 'unknown' }));
      expect(store.getState().phase).toBe(phase);
      expect(dateField().props.accessibilityState).toEqual({ disabled: true });
      await fireEvent.press(dateField());
      expect(calendar()).toBeNull();
      await act(async () => store.edit({ chosenDate: '2027-05-01' as LocalDate }));
      expect(store.getState().fields.chosenDate).toBe('2027-05-18');
      expect(store.getState().command).toEqual(command);
      expect(dateText()).toBe('Ngày: 18 tháng 5');
    }
    await cleanup();

    // A day chosen after a refusal sends a command with a new operation ID.
    creates = [];
    await mount();
    await fireEvent.changeText(amount(), '45000');
    await fireEvent.press(save());
    await act(async () => creates[0]!.answer({ status: 'not-committed', reason: 'storage-error' }));
    await choose('2027-05-18');
    await fireEvent.press(save());
    expect(sent()).toEqual(['2027-05-21', '2027-05-18']);
    expect(creates[1]!.command.operationId).not.toBe(creates[0]!.command.operationId);
  });

  it("keeps the stored command's day in the calendar after midnight", async () => {
    for (const run of ['cancel', 'choose', 'notSaved'] as const) {
      creates = [];
      today = '2027-05-31' as LocalDate;
      const { store, rerender } = await mount();
      await fireEvent.changeText(amount(), '45000');
      await fireEvent.press(save());
      if (run === 'notSaved') await act(async () => store.leave());
      await act(async () => creates[0]!.answer({ status: 'not-committed', reason: 'storage-error' }));
      if (run === 'notSaved') {
        expect(store.getState().phase).toBe('notSaved');
        await act(async () => store.open());
      }
      expect(store.getState().phase).toBe('retryable');
      const firstId = creates[0]!.command.operationId;
      today = '2027-06-01' as LocalDate;
      await rerender();
      expect(dateText()).toBe('Ngày: Hôm qua, 31 tháng 5');
      await fireEvent.press(dateField());
      expect(calendarMonth()).toBe('Tháng 5, 2027');
      expect(day('2027-05-31').props.accessibilityState.selected).toBe(true);
      expect(screen.queryByTestId('calendar-day-2027-06-01')).toBeNull();
      await fireEvent.press(within(screen.getByTestId('calendar-dialog')).getByRole('button', { name: 'Tháng sau' }));
      expect(day('2027-06-01').props.accessibilityState.selected).toBe(false);
      if (run === 'choose') {
        await fireEvent.press(previousMonth());
        await fireEvent.press(day('2027-05-30'));
        await fireEvent.press(save());
        expect(sent()).toEqual(['2027-05-31', '2027-05-30']);
        expect(creates[1]!.command.operationId).not.toBe(firstId);
      } else {
        const before = store.getState();
        await fireEvent.press(cancel());
        expect(store.getState()).toBe(before);
        expect(dateText()).toBe('Ngày: Hôm qua, 31 tháng 5');
        await fireEvent.press(save());
        expect(sent()).toEqual(['2027-05-31', '2027-05-31']);
      }
      await cleanup();
    }
  });
});
