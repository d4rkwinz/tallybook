import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { BackHandler, Keyboard, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EntryForm } from '../features/entry/EntryForm';
import type { DraftState } from '../features/entry/draftPhases';
import type { DraftStore } from '../features/entry/draftStore';
import type { EntryPort } from '../features/entry/ports';
import { LedgerScreen } from '../features/ledger/LedgerScreen';
import type { LedgerPort } from '../features/ledger/ports';
import { adviceNamingMonth } from '../shared/i18n/entryDateCopy';
import { shellCopy } from '../shared/i18n/entryFormCopy';
import { formatMonth } from '../shared/rules/formatMonth';
import type { Language } from '../shared/rules/language';
import { compareLocalDates, monthOf, type LocalDate } from '../shared/rules/localDate';
import { Button } from '../shared/ui/Button';
import { colors, focusOutline, radius, size } from '../shared/ui/tokens';
import {
  FIRST_MONTH,
  INITIAL_NAVIGATION,
  backToCurrentMonth,
  clearNotice,
  followCurrentMonth,
  pastOrNull,
  setKind,
  showAdd,
  showLedger,
  showNextMonth,
  showOutcome,
  showPreviousMonth,
  shownMonth,
  type Navigation,
} from './navigation';

// The shell routes the two tabs and back through the draft store, shows the
// store's banners above the Ledger, takes its outcome and bumps the Ledger's
// refresh. It holds no money rule: leaving, discarding and every result are
// decided by the store's phase table.

export type AppShellProps = {
  readonly port: LedgerPort & EntryPort;
  readonly store: DraftStore;
  readonly language: Language;
  readonly today: LocalDate;
  /**
   * Local today at this call; the month of a committed outcome is compared with
   * it. Without it the shell uses the rendered today.
   */
  readonly readToday?: () => LocalDate;
};

type Banner = 'saving' | 'unknown' | 'notSaved';

function laterDate(a: LocalDate, b: LocalDate): LocalDate {
  return compareLocalDates(a, b) >= 0 ? a : b;
}

/** The banner above the Ledger for a draft the person has left. */
export function bannerOf(state: DraftState): Banner | null {
  if (!state.left && state.phase !== 'notSaved') return null;
  switch (state.phase) {
    case 'reopening':
    case 'saving':
    case 'resolving':
    case 'reused':
      return 'saving';
    case 'unknown':
      return 'unknown';
    case 'notSaved':
      return 'notSaved';
    default:
      return null;
  }
}

function Tab({
  selected,
  onPress,
  name,
  action = false,
  testID,
  children,
}: {
  selected: boolean;
  onPress: () => void;
  name?: string;
  action?: boolean;
  testID?: string;
  children: ReactNode;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="tab"
      {...(name ? { accessibilityLabel: name } : {})}
      accessibilityState={{ selected }}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      {...(testID ? { testID } : {})}
      style={[styles.tab, action ? styles.action : null, focused ? styles.focused : null]}
    >
      {children}
    </Pressable>
  );
}

export function AppShell({ port, store, language, today, readToday }: AppShellProps) {
  const draft = useSyncExternalStore(store.subscribe, store.getState);
  const insets = useSafeAreaInsets();
  const copy = shellCopy[language];
  const [nav, setNav] = useState<Navigation>(() => {
    // A remounted App shows the draft it finds (rule 1: open() when its form is shown).
    const found = store.getState();
    return found.phase !== 'none' ? showAdd(INITIAL_NAVIGATION) : INITIAL_NAVIGATION;
  });
  const [keyboard, setKeyboard] = useState(false);
  const todayRef = useRef(today);
  todayRef.current = today;
  const readTodayRef = useRef(readToday);
  readTodayRef.current = readToday;

  // On mount and on each store change, take a committed outcome. Its month is
  // compared with the later of local today read now and the rendered today:
  // either may be ahead of the other for up to a minute.
  const outcome = draft.outcome;
  useEffect(() => {
    if (outcome === null) return;
    const outcomeToday = laterDate(readTodayRef.current?.() ?? todayRef.current, todayRef.current);
    setNav((current) => showOutcome(current, outcome, outcomeToday));
    store.takeOutcome(outcome.operationId);
  }, [outcome, store]);

  // Only on mount: later shows of the form call open() where they happen. A draft
  // that ended between the render and this effect is not opened again.
  const mountedOnAdd = useRef(nav.tab === 'add');
  useEffect(() => {
    if (mountedOnAdd.current && store.getState().phase !== 'none') store.open();
  }, [store]);

  // A banner of another save clears "Đã lưu.".
  const banner = nav.tab === 'ledger' ? bannerOf(draft) : null;
  useEffect(() => {
    if (banner !== null) setNav(clearNotice);
  }, [banner]);

  // A change of the shown month clears "Đã lưu.".
  const currentMonth = monthOf(today);
  const firstMonth = useRef(currentMonth);
  useEffect(() => {
    if (firstMonth.current === currentMonth) return;
    firstMonth.current = currentMonth;
    setNav((current) => (current.ledgerMonth === null ? clearNotice(current) : current));
  }, [currentMonth]);

  // Local today moving back before a held month lets go of it.
  useEffect(() => {
    setNav((current) => followCurrentMonth(current, currentMonth));
  }, [nav.ledgerMonth, currentMonth]);
  const shown = shownMonth(nav, currentMonth);
  const heldPast = pastOrNull(nav.ledgerMonth, currentMonth) !== null;
  const slotEmpty = nav.notice === null && !heldPast;

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboard(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboard(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  function openAdd() {
    store.open();
    setNav(showAdd);
  }

  /** Back, the back arrow and the Ledger tab on the form: the store decides whether to ask. */
  function leaveForm() {
    store.leave();
    // Only an ended or a left draft shows the Ledger; a closed question keeps the form.
    const after = store.getState();
    if (after.phase === 'none' || after.left) setNav(showLedger);
  }

  function discard() {
    store.discard();
    if (store.getState().phase === 'none') setNav(showLedger);
  }

  const leaveRef = useRef(leaveForm);
  leaveRef.current = leaveForm;
  useEffect(() => {
    if (nav.tab !== 'add') return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      leaveRef.current();
      return true;
    });
    return () => subscription.remove();
  }, [nav.tab]);

  const onAdd = nav.tab === 'add';
  return (
    <View style={styles.root}>
      <View
        style={[styles.pane, onAdd ? styles.hidden : null]}
        accessibilityElementsHidden={onAdd}
        importantForAccessibility={onAdd ? 'no-hide-descendants' : 'auto'}
        testID="shell-ledger"
      >
        {banner !== null ? (
          <View style={styles.banner} testID="shell-banner">
            <Text accessibilityLiveRegion="polite" style={styles.bannerText}>
              {banner === 'saving' ? copy.bannerSaving : banner === 'unknown' ? copy.bannerUnknown : copy.bannerNotSaved}
            </Text>
            {banner === 'saving' && draft.stall ? (
              <Text accessibilityLiveRegion="polite" style={styles.bannerText}>
                {draft.command !== null && monthOf(draft.command.localDate) !== currentMonth
                  ? adviceNamingMonth(copy.bannerAdvice, formatMonth(monthOf(draft.command.localDate), language), language)
                  : copy.bannerAdvice}
              </Text>
            ) : null}
            {/* Every banner opens the draft again; while it is unsettled that is the same locked form as the Add tab. */}
            <Button label={copy.bannerOpen} variant="secondary" onPress={openAdd} />
          </View>
        ) : null}
        {/* One slot above the Ledger, always there, so that the first ‹ from the
            current month, with or without the notice, leaves the top row in place
            and a second tap there does not land on the link. Each line is at least
            as high as the empty slot and grows with the font scale. */}
        <View
          style={styles.slot}
          testID="shell-slot"
          accessibilityElementsHidden={slotEmpty}
          importantForAccessibility={slotEmpty ? 'no-hide-descendants' : 'auto'}
        >
          {nav.notice !== null ? (
            <View style={styles.slotLine} testID="shell-slot-line">
              <Text accessibilityLiveRegion="polite" style={styles.notice} testID="shell-notice">
                {nav.notice === 'saved' ? copy.saved : copy.earlierVersion}
              </Text>
            </View>
          ) : null}
          {heldPast ? (
            <View style={styles.slotLine} testID="shell-slot-line">
              <Button label={copy.backToCurrentMonth} variant="secondary" onPress={() => setNav(backToCurrentMonth)} />
            </View>
          ) : null}
        </View>
        <LedgerScreen
          port={port}
          month={shown}
          navigation={{
            // Updaters, so that two presses before a render count twice.
            onPrevious: () => setNav((current) => showPreviousMonth(current, currentMonth)),
            onNext: () => setNav((current) => showNextMonth(current, currentMonth)),
            previousDisabled: shown === FIRST_MONTH,
            nextDisabled: pastOrNull(shown, currentMonth) === null,
          }}
          today={today}
          language={language}
          kind={nav.kind}
          onKindChange={(kind) => setNav((current) => setKind(current, kind))}
          refresh={nav.refresh}
        />
      </View>
      {onAdd ? (
        // accessibilityViewIsModal works on iOS only: on Android the form behind the
        // question is taken out of TalkBack and touch here.
        <View
          style={styles.pane}
          testID="shell-form"
          importantForAccessibility={draft.dialog ? 'no-hide-descendants' : 'auto'}
          pointerEvents={draft.dialog ? 'none' : 'auto'}
        >
          {/* The pane starts at the top inset (the SafeAreaView of App) and the hidden Ledger
              takes no room, so the form's top in the window is insets.top. */}
          <EntryForm
            store={store}
            port={port}
            language={language}
            today={today}
            onBack={leaveForm}
            keyboardOffset={insets.top}
          />
        </View>
      ) : null}
      {onAdd && draft.dialog ? (
        <View style={styles.dialog} accessibilityViewIsModal testID="shell-discard">
          <Text accessibilityRole="alert" style={styles.dialogText}>
            {copy.discardQuestion}
          </Text>
          <Button label={copy.discardKeep} variant="secondary" onPress={() => store.keepEditing()} />
          <Button label={copy.discardConfirm} variant="destructive" onPress={discard} />
        </View>
      ) : null}
      {keyboard ? null : (
        <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: insets.bottom + 8 }]} testID="shell-tabs">
          <Tab selected={!onAdd} onPress={onAdd ? leaveForm : () => undefined}>
            <Text style={[styles.tabText, onAdd ? null : styles.tabSelected]}>{copy.ledgerTab}</Text>
          </Tab>
          <Tab selected={onAdd} onPress={openAdd} name={copy.addTabName} action testID="shell-add">
            <Text style={styles.actionText}>{copy.addTab}</Text>
          </Tab>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  pane: { flex: 1 },
  hidden: { display: 'none' },
  banner: { backgroundColor: colors.inset, padding: 12, gap: 8 },
  bannerText: { color: colors.mainText, fontSize: 15 },
  slot: { minHeight: size.touchTarget },
  // minHeight, not height: a line grows with the font scale and is never cut.
  slotLine: { minHeight: size.touchTarget, justifyContent: 'center' },
  notice: { color: colors.income, fontSize: 15, paddingHorizontal: 16 },
  dialog: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: '30%',
    backgroundColor: colors.canvas,
    borderColor: colors.divider,
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  dialogText: { color: colors.mainText, fontSize: 17, fontWeight: '600' },
  bar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: 8, paddingHorizontal: 16, gap: 16 },
  tab: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  tabText: { color: colors.secondaryText, fontSize: 15 },
  tabSelected: { color: colors.action, fontWeight: '700' },
  action: { backgroundColor: colors.action, minHeight: size.centralAction, borderRadius: radius.centralAction },
  actionText: { color: colors.onAction, fontSize: 15, fontWeight: '700' },
  focused: { outlineColor: focusOutline.color, outlineWidth: focusOutline.width, outlineOffset: focusOutline.offset },
});
