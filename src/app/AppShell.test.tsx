import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BackHandler, Keyboard, StyleSheet } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

import { createDraftStore } from '../features/entry/draftStore';
import type { EntryCommand, EntryPort, EntrySaveResult } from '../features/entry/ports';
import type { LedgerPort } from '../features/ledger/ports';
import type { LocalDate } from '../shared/rules/localDate';
import { colors } from '../shared/ui/tokens';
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

async function renderShell(bottom = 0) {
  const { port, creates } = shellPort();
  const store = createDraftStore({
    port,
    newOperationId: () => '00000000-0000-4000-8000-000000000001',
    readToday: () => TODAY,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  await render(
    <SafeAreaInsetsContext.Provider value={{ top: 0, left: 0, right: 0, bottom }}>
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
});
