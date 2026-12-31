import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { useLayoutEffect } from 'react';
import { BackHandler, DeviceEventEmitter, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { createDraftStore } from '../features/entry/draftStore';
import type { EntryCommand, EntryPort, EntrySaveResult } from '../features/entry/ports';
import type { LedgerPort } from '../features/ledger/ports';
import type { LocalDate } from '../shared/rules/localDate';
import { colors, radius, size } from '../shared/ui/tokens';
import { AppShell } from './AppShell';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const TODAY = '2027-05-21' as LocalDate;

function shellPort() {
  const creates: EntryCommand[] = [];
  const port: LedgerPort & EntryPort = {
    getState: () => ({ status: 'ready' }),
    subscribe: () => () => undefined,
    retry: async () => undefined,
    repository: {
      listMonth: async () => ({ ok: true, entries: [] }),
      monthTotals: async () => ({ ok: true, expense: 0, income: 0 }),
      createEntry: (command) => {
        creates.push(command);
        return new Promise<EntrySaveResult>(() => undefined);
      },
      resolveOperation: () => new Promise(() => undefined),
    },
  };
  return { port, creates };
}

type BackListener = Parameters<typeof BackHandler.addEventListener>[1];
let backHandlers: BackListener[];
let keyboardListeners: Map<string, () => void>;

beforeEach(() => {
  backHandlers = [];
  keyboardListeners = new Map();
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_type, handler) => {
    backHandlers.push(handler);
    return {
      remove: () => {
        backHandlers = backHandlers.filter((h) => h !== handler);
      },
    };
  });
  jest.spyOn(Keyboard, 'addListener').mockImplementation((type, listener) => {
    keyboardListeners.set(type, listener as () => void);
    return { remove: () => keyboardListeners.delete(type) } as unknown as ReturnType<typeof Keyboard.addListener>;
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

async function renderShell(bottom = 0, top = 0) {
  const { port, creates } = shellPort();
  const store = createDraftStore({
    port,
    newOperationId: () => '00000000-0000-4000-8000-000000000001',
    readToday: () => TODAY,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  await render(
    <SafeAreaInsetsContext.Provider value={{ top, left: 0, right: 0, bottom }}>
      <AppShell port={port} store={store} language="vi" today={TODAY} />
    </SafeAreaInsetsContext.Provider>,
  );
  await act(async () => undefined);
  return { store, creates };
}

describe('AppShell', () => {
  it(
    'shows two tabs and the form header, keeps the Ledger mounted and saves with one tap over the keyboard',
    async () => {
      const { creates } = await renderShell(24);

      // The tablist: Ledger then Add, the selected one reported, 48 dp targets and the action look on Add.
      const tablist = screen.getByTestId('shell-tabs');
      expect(tablist.props.accessibilityRole).toBe('tablist');
      const tabs = screen.getAllByRole('tab');
      expect(tabs.map((tab) => tab.props.accessibilityLabel ?? null)).toEqual([null, 'Ghi giao dịch']);
      const ledgerTab = screen.getByRole('tab', { name: 'Sổ' });
      const addTab = screen.getByRole('tab', { name: 'Ghi giao dịch' });
      expect(tabs[0]).toBe(ledgerTab);
      expect(ledgerTab).toBeSelected();
      expect(addTab).not.toBeSelected();
      for (const tab of [ledgerTab, addTab]) {
        expect(StyleSheet.flatten(tab.props.style).minHeight).toBeGreaterThanOrEqual(48);
      }
      expect(StyleSheet.flatten(addTab.props.style).backgroundColor).toBe(colors.action);
      // The central action look: 52 dp high with 18 dp corners.
      expect(StyleSheet.flatten(addTab.props.style).minHeight).toBe(size.centralAction);
      expect(StyleSheet.flatten(addTab.props.style).borderRadius).toBe(radius.centralAction);
      // The bottom safe-area inset is added to the bar's padding.
      expect(StyleSheet.flatten(tablist.props.style).paddingBottom).toBeGreaterThanOrEqual(24);

      // Hardware back on the Ledger is not handled by the shell.
      expect(backHandlers.every((handler) => handler({} as never) !== true)).toBe(true);

      // Add shows the form header; the Ledger stays mounted and hidden from accessibility.
      await fireEvent.press(addTab);
      expect(screen.getByRole('tab', { name: 'Ghi giao dịch' })).toBeSelected();
      expect(screen.getByRole('button', { name: 'Quay lại' })).toBeOnTheScreen();
      expect(screen.getByRole('header', { name: 'Ghi nhanh' })).toBeOnTheScreen();
      const ledgerPane = screen.getByTestId('shell-ledger', { includeHiddenElements: true });
      expect(ledgerPane.props.importantForAccessibility).toBe('no-hide-descendants');
      expect(StyleSheet.flatten(ledgerPane.props.style).display).toBe('none');
      expect(screen.getByTestId('ledger-summary', { includeHiddenElements: true })).toBeTruthy();

      // The form's scroll view keeps taps with the keyboard open, inside keyboard avoidance.
      const scroll = screen.getByTestId('entry-form-scroll');
      expect(scroll.props.keyboardShouldPersistTaps).toBe('handled');
      // KeyboardAvoidingView measures its view: its host view carries the onLayout it installs.
      expect(typeof screen.getByTestId('entry-form').props.onLayout).toBe('function');

      // With the keyboard shown the tab bar hides, and one press on Save saves.
      await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
      await act(async () => keyboardListeners.get('keyboardDidShow')?.());
      expect(screen.queryByTestId('shell-tabs')).toBeNull();
      await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
      expect(creates).toHaveLength(1);
      expect(creates[0]).toMatchObject({ amount: 45000, localDate: TODAY });
      await act(async () => keyboardListeners.get('keyboardDidHide')?.());
      expect(screen.getByTestId('shell-tabs')).toBeOnTheScreen();

      // On the form, hardware back is handled: it leaves the locked draft and shows the Ledger.
      let handled = false;
      await act(async () => {
        handled = backHandlers.some((handler) => handler({} as never) === true);
      });
      expect(handled).toBe(true);
      expect(screen.getByRole('tab', { name: 'Sổ' })).toBeSelected();
    },
    20_000,
  );

  it(
    'keeps the form behind an open question, and shows a remounted draft on Add (second review)',
    async () => {
      // A port whose createEntry waits for the test.
      const answers: ((result: EntrySaveResult) => void)[] = [];
      let made = 0;
      const port: LedgerPort & EntryPort = {
        getState: () => ({ status: 'ready' }),
        subscribe: () => () => undefined,
        retry: async () => undefined,
        repository: {
          listMonth: async () => ({ ok: true, entries: [] }),
          monthTotals: async () => ({ ok: true, expense: 0, income: 0 }),
          createEntry: () => new Promise<EntrySaveResult>((resolve) => answers.push(resolve)),
          resolveOperation: () => new Promise(() => undefined),
        },
      };
      const newStore = () =>
        createDraftStore({
          port,
          newOperationId: () => `00000000-0000-4000-8000-00000000000${(made += 1)}`,
          readToday: () => TODAY,
          timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
        });
      const shell = (store: ReturnType<typeof newStore>) => <AppShell port={port} store={store} language="vi" today={TODAY} />;
      const back = () =>
        act(async () => {
          backHandlers.some((handler) => handler({} as never) === true);
        });
      const formShown = () => screen.queryByRole('header', { name: 'Ghi nhanh' }) !== null;
      const question = () => screen.queryByText('Bỏ giao dịch đang nhập?');

      // Finding 1: back, the back arrow or the Ledger tab with the question open closes it and keeps the form.
      const ways: [string, () => Promise<void>][] = [
        ['back', back],
        ['back arrow', () => fireEvent.press(screen.getByRole('button', { name: 'Quay lại' }))],
        ['Ledger tab', () => fireEvent.press(screen.getByRole('tab', { name: 'Sổ' }))],
      ];
      for (const [way, press] of ways) {
        const store = newStore();
        const view = await render(shell(store));
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
        await press();
        expect({ way, question: question() !== null }).toEqual({ way, question: true });
        // Finding 5: the form behind the question takes no touch and no TalkBack focus.
        const wrapper = screen.getByTestId('shell-form', { includeHiddenElements: true });
        expect(wrapper.props.importantForAccessibility).toBe('no-hide-descendants');
        expect(wrapper.props.pointerEvents).toBe('none');
        await back();
        expect({ way, question: question() !== null, form: formShown() }).toEqual({ way, question: false, form: true });
        expect(screen.getByTestId('shell-form').props.pointerEvents).toBe('auto');
        expect(store.getState()).toMatchObject({ phase: 'editing', fields: { amount: '45000' } });
        await view.unmount();
      }

      // Finding 1: the same for a retryable draft that was never saved.
      {
        const store = newStore();
        const view = await render(shell(store));
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
        await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
        await act(async () => answers[answers.length - 1]!({ status: 'not-committed', reason: 'storage-error' }));
        await back();
        expect(question()).not.toBeNull();
        await back();
        expect(question()).toBeNull();
        expect(formShown()).toBe(true);
        expect(store.getState().phase).toBe('retryable');
        await view.unmount();
      }

      // Finding 10: a held save left on the Ledger, then a remount: the form opens the draft,
      // so a storage error shows on the form as retryable, not as notSaved.
      {
        const store = newStore();
        let view = await render(shell(store));
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
        await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
        await back();
        expect(store.getState().left).toBe(true);
        await view.unmount();
        view = await render(shell(store));
        expect(formShown()).toBe(true);
        await act(async () => answers[answers.length - 1]!({ status: 'not-committed', reason: 'storage-error' }));
        expect(store.getState().phase).toBe('retryable');
        await view.unmount();
      }

      // Finding 8: a remounted App shows a notSaved draft on Add, as retryable.
      {
        const store = newStore();
        let view = await render(shell(store));
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
        await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
        await back();
        await act(async () => answers[answers.length - 1]!({ status: 'not-committed', reason: 'storage-error' }));
        expect(store.getState().phase).toBe('notSaved');
        await view.unmount();
        view = await render(shell(store));
        expect(screen.getByRole('tab', { name: 'Ghi giao dịch' })).toBeSelected();
        expect(formShown()).toBe(true);
        expect(store.getState().phase).toBe('retryable');
        await view.unmount();
      }

      // Finding 7: a save that commits between the render of a remounted shell and its effects
      // leaves no empty draft behind.
      {
        const store = newStore();
        let view = await render(shell(store));
        await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
        await fireEvent.changeText(screen.getByLabelText('Số tiền (₫)'), '45000');
        await fireEvent.press(screen.getByRole('button', { name: 'Lưu' }));
        const operationId = store.getState().operationId!;
        await view.unmount();
        const before = made;
        const Late = () => {
          useLayoutEffect(() => {
            store.deliver({ call: 'create', operationId, result: { status: 'committed', replayed: false, entry: null, reason: 'deleted' } });
          }, []);
          return null;
        };
        view = await render(
          <>
            {shell(store)}
            <Late />
          </>,
        );
        await act(async () => undefined);
        expect(store.getState().phase).toBe('none');
        expect(made).toBe(before);
        expect(screen.getByTestId('shell-notice')).toHaveTextContent('Đã lưu.');
        await view.unmount();
      }
    },
    20_000,
  );

  // The emulator of the rehearsal in dp (1080 x 2424 px at 2.625): window 923 high, tab bar 93,
  // numeric keyboard top at 631 (1657 px), text keyboard top at 587 (1541 px). Top insets: 54 is
  // that emulator (142 px), 24 a phone without a cutout, 40 another cutout.
  it.each([54, 24, 40])(
    'ends the form at the keyboard top for a top inset of %i dp, so Save at the end of the scroll is above the keyboard',
    async (top) => {
      // The real Keyboard module and the real KeyboardAvoidingView: no spy on the listeners here.
      jest.mocked(Keyboard.addListener).mockRestore();
      const WINDOW = 923;
      const BAR = 93;
      const keyboard = (shown: boolean, screenY = 0) =>
        act(async () => {
          const event = { duration: 0, easing: 'keyboard', endCoordinates: { screenX: 0, screenY, width: 411, height: WINDOW - screenY } };
          // iOS sends the will-event first; Android sends only the did-event. The view listens to one of them.
          DeviceEventEmitter.emit(shown ? 'keyboardWillShow' : 'keyboardWillHide', event);
          DeviceEventEmitter.emit(shown ? 'keyboardDidShow' : 'keyboardDidHide', event);
        });
      const layout = (height: number) =>
        fireEvent(screen.getByTestId('entry-form'), 'layout', {
          persist: () => undefined,
          nativeEvent: { layout: { x: 0, y: 0, width: 411, height } },
        });
      const formHeight = () => StyleSheet.flatten(screen.getByTestId('entry-form').props.style).height;

      await renderShell(24, top);
      await fireEvent.press(screen.getByRole('tab', { name: 'Ghi giao dịch' }));
      // Save stays the last control inside the scroll view, not pinned to the keyboard.
      const scroll = screen.getByTestId('entry-form-scroll');
      expect(within(scroll).getByRole('button', { name: 'Lưu' })).toBeOnTheScreen();

      // First frame: the pane under the top inset, above the tab bar.
      await layout(WINDOW - top - BAR);
      expect(formHeight()).toBeUndefined();

      // Numeric keyboard: the bar hides, the form's bottom (top inset + height) is the keyboard top.
      await keyboard(true, 631);
      expect(screen.queryByTestId('shell-tabs')).toBeNull();
      expect(top + formHeight()).toBe(631);
      // The view's own new frame does not move it again, though the pane grew by the bar.
      await layout(631 - top);
      expect(top + formHeight()).toBe(631);

      // The note brings the taller text keyboard: the form follows it.
      await keyboard(true, 587);
      expect(top + formHeight()).toBe(587);
      await layout(587 - top);
      expect(top + formHeight()).toBe(587);

      // The keyboard hides: the form fills the pane again and the bar returns, with no stale height.
      await keyboard(false);
      expect(formHeight()).toBeUndefined();
      expect(screen.getByTestId('shell-tabs')).toBeOnTheScreen();
      await layout(WINDOW - top - BAR);
      expect(formHeight()).toBeUndefined();

      // Shown again after the bar returned: the same end.
      await keyboard(true, 631);
      expect(top + formHeight()).toBe(631);
      await keyboard(false);
      await screen.unmount();
    },
    20_000,
  );
});
