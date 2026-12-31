import { useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Keyboard, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, type TextInput } from 'react-native';

import { entryCopy } from '../../shared/i18n/entryCopy';
import { adviceNamingMonth, entryDateCopy } from '../../shared/i18n/entryDateCopy';
import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import { parseAmount } from '../../shared/rules/amount';
import { formatAmountDigits } from '../../shared/rules/formatAmount';
import { formatEntryDate } from '../../shared/rules/formatEntryDate';
import { formatMonth } from '../../shared/rules/formatMonth';
import type { Language } from '../../shared/rules/language';
import { monthOf, type LocalDate } from '../../shared/rules/localDate';
import { Button } from '../../shared/ui/Button';
import { CalendarDialog } from '../../shared/ui/CalendarDialog';
import { CategoryPicker } from '../../shared/ui/CategoryPicker';
import { FieldButton } from '../../shared/ui/FieldButton';
import { KindToggle } from '../../shared/ui/KindToggle';
import { LabelledInput } from '../../shared/ui/LabelledInput';
import { colors, focusOutline } from '../../shared/ui/tokens';
import { AMOUNT_MESSAGES, NOTE_MESSAGES, REASON_MESSAGES, isLocked, type DraftState, type Phase } from './draftPhases';
import type { DraftStore } from './draftStore';
import type { EntryOpenerStatus, EntryPort } from './ports';

// The Add form renders the draft store and holds no money rule of its own:
// every press goes to the store, which reads the opener and today at the press.
// The opener's state is read live here only for what is shown (rule 2 of
// DraftStore); a failed opener outside the draft's own Try again is retried
// with the opener's retry() (rule 3).

export type EntryFormProps = {
  readonly store: DraftStore;
  readonly port: EntryPort;
  readonly language: Language;
  /** Local today from useLocalToday; shown until a field is edited. */
  readonly today: LocalDate;
  readonly onBack: () => void;
  /**
   * Distance in dp from the top of the window to the top of the form: the top
   * safe-area inset of the shell. KeyboardAvoidingView measures its frame from
   * its parent, while the keyboard top is given from the top of the window.
   */
  readonly keyboardOffset: number;
};

const LIVE = 'polite' as const;

/** Phases whose form shows the draft's own Try again; it acts only where the store lets it. */
const DRAFT_TRY_AGAIN: readonly Phase[] = ['retryable', 'notSaved', 'reopening', 'unknown', 'resolving', 'idError'];
const DRAFT_TRY_AGAIN_ACTS: readonly Phase[] = ['retryable', 'notSaved', 'unknown', 'idError'];

const OPENER_MESSAGE: Readonly<Record<Exclude<EntryOpenerStatus, 'ready'>, 'opening' | 'failed' | 'tooNew' | 'closed'>> = {
  opening: 'opening',
  failed: 'failed',
  'too-new': 'tooNew',
  closed: 'closed',
};

/** "Ngày: Hôm nay, 21 tháng 5" / "Date: Today, May 21"; another year adds the year. */
export function formDateText(date: LocalDate, today: LocalDate, language: Language): string {
  return `${entryFormCopy[language].datePrefix}: ${formatEntryDate(date, today, language)}`;
}

/** Phases in which a stored command waits or is in flight: the field shows its date. */
const SHOWS_COMMAND: readonly Phase[] = ['retryable', 'notSaved', 'unknown', 'reopening', 'saving', 'resolving', 'reused'];

/**
 * The date the field shows, which is the date the next Save or Try again sends: the stored
 * command's date while that command will be sent again or is in flight, else the chosen day,
 * else the shown date of record-entry-form (local today while the form is untouched).
 */
export function fieldDate(state: DraftState, today: LocalDate): LocalDate {
  if (state.command !== null && SHOWS_COMMAND.includes(state.phase)) return state.command.localDate;
  return state.fields.chosenDate ?? state.shownDate ?? today;
}

/** An advice text that names the month of the stored command when it is not the current month (L7). */
function advice(text: string, state: DraftState, today: LocalDate, language: Language): string {
  const command = state.command;
  if (command === null || monthOf(command.localDate) === monthOf(today)) return text;
  return adviceNamingMonth(text, formatMonth(monthOf(command.localDate), language), language);
}

type Messages = { amount?: string; note?: string; form?: string; date?: string };

function messagesOf(state: DraftState, today: LocalDate, language: Language): Messages {
  const copy = entryFormCopy[language];
  if (state.phase === 'idError') return { form: copy.idError };
  if (state.phase === 'unknown' || state.phase === 'resolving') {
    return { form: state.unknownInARow >= 2 ? advice(copy.unknownAgain, state, today, language) : copy.unknown };
  }
  const notice = state.notice;
  if (notice === null) return {};
  switch (notice.kind) {
    case 'fields':
      return {
        ...(notice.amount ? { amount: copy.messages[AMOUNT_MESSAGES[notice.amount]] } : {}),
        ...(notice.note ? { note: copy.messages[NOTE_MESSAGES[notice.note]] } : {}),
        ...(notice.date ? { date: entryDateCopy[language].dateFutureChosen } : {}),
      };
    case 'refusal': {
      // A chosen day gets its own message: "save again to use today" would not be true for it.
      if (notice.reason === 'future' && state.fields.chosenDate !== undefined) {
        return { date: entryDateCopy[language].dateFutureChosen };
      }
      const { key, target } = REASON_MESSAGES[notice.reason];
      const text = notice.ids && notice.ids.length > 0 ? `${copy.messages[key]} ${notice.ids.join(', ')}` : copy.messages[key];
      return { [target]: text };
    }
    case 'retryable':
      return { form: state.retryableInARow >= 2 ? copy.notSavedAgain : copy.messages.notSaved };
    case 'unknown':
      return { form: copy.unknown };
  }
}

function BackArrow({ label, onPress }: { label: string; onPress: () => void }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      hitSlop={8}
      style={[styles.back, focused ? styles.focused : null]}
    >
      <Text style={styles.backGlyph} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        ←
      </Text>
    </Pressable>
  );
}

export function EntryForm({ store, port, language, today, onBack, keyboardOffset }: EntryFormProps) {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const opener = useSyncExternalStore(port.subscribe, () => port.getState().status);
  const amountRef = useRef<TextInput>(null);
  const noteRef = useRef<TextInput>(null);
  const copy = entryFormCopy[language];
  const kinds = entryCopy[language];
  const locked = isLocked(state.phase);
  const fields = state.fields;
  const messages = messagesOf(state, today, language);
  const parsed = parseAmount(fields.amount, language);
  const date = fieldDate(state, today);
  const dateRef = useRef<Text>(null);
  const scrollRef = useRef<ScrollView>(null);
  const dateY = useRef(0);
  // The calendar's latest day while it is open. It lives in this component, so a remount of
  // the App closes it; a draft that locks closes it too (C4).
  const [calendarLatest, setCalendarLatest] = useState<LocalDate | null>(null);
  if (locked && calendarLatest !== null) setCalendarLatest(null);

  const draftTryAgain = DRAFT_TRY_AGAIN.includes(state.phase);
  const openerTryAgain = !draftTryAgain && opener === 'failed';
  const saveDisabled = locked || state.phase === 'idError' || opener !== 'ready';
  // A stored command waits for an opener that is ready or can be retried; opening,
  // too new and closed give the press nothing to do.
  const waitsForOpener = (state.phase === 'retryable' || state.phase === 'notSaved') && opener !== 'ready' && opener !== 'failed';
  const draftTryAgainDisabled = !DRAFT_TRY_AGAIN_ACTS.includes(state.phase) || waitsForOpener;

  function retryOpener() {
    port.retry().catch(() => undefined);
  }

  /** In idError with a failed opener, one press retries the opener and makes the ID (rule 3). */
  function draftTryAgainPress() {
    if (store.getState().phase === 'idError' && port.getState().status === 'failed') retryOpener();
    store.tryAgain();
  }

  /** The date field: the keyboard closes first (C2); a locked draft opens nothing. */
  function openCalendar() {
    Keyboard.dismiss();
    if (isLocked(store.getState().phase)) return;
    setCalendarLatest(store.showToday());
  }

  /** `focus()` does nothing on a field that is not a TextInput: an accessibility focus event and a scroll. */
  function focusDate() {
    const node = dateRef.current;
    if (node !== null) AccessibilityInfo.sendAccessibilityEvent(node, 'focus');
    scrollRef.current?.scrollTo({ y: dateY.current, animated: true });
  }

  function save() {
    // The date on the screen is the date sent: a press that reaches a date this render did not
    // show (a tap before React rendered an earlier refusal that moved the date) does nothing.
    if (fieldDate(store.getState(), today) !== date) return;
    store.save(language);
    const after = store.getState();
    if (after.phase === 'refused' && after.notice?.kind === 'fields') {
      // The first field with an error, in the order amount, date, note.
      if (after.notice.amount) amountRef.current?.focus();
      else if (after.notice.date) focusDate();
      else noteRef.current?.focus();
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior="height"
      keyboardVerticalOffset={keyboardOffset}
      testID="entry-form"
    >
      <View style={styles.header}>
        <BackArrow label={copy.back} onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          {copy.title}
        </Text>
      </View>
      <ScrollView ref={scrollRef} testID="entry-form-scroll" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <KindToggle
          options={[
            { value: 'expense', label: kinds.expense },
            { value: 'income', label: kinds.income },
          ]}
          value={fields.kind}
          onChange={(kind) => store.edit({ kind })}
          surface="light"
          label={ledgerCopy[language].kindGroup}
          disabled={locked}
        />
        <LabelledInput
          ref={amountRef}
          label={copy.amountLabel}
          value={fields.amount}
          onChangeText={(amount) => store.edit({ amount })}
          keyboardType="numeric"
          emphasis="amount"
          disabled={locked}
          testID="entry-amount"
          {...(messages.amount ? { error: messages.amount } : {})}
        />
        {parsed.ok ? (
          <Text testID="entry-amount-parsed" style={styles.parsed}>
            {formatAmountDigits(parsed.value, language)} ₫
          </Text>
        ) : null}
        {fields.kind === 'expense' ? (
          <CategoryPicker language={language} value={fields.category} onChange={(category) => store.edit({ category })} disabled={locked} />
        ) : null}
        <View onLayout={(event) => (dateY.current = event.nativeEvent.layout.y)}>
          <FieldButton
            ref={dateRef}
            testID="entry-date"
            text={formDateText(date, today, language)}
            onPress={openCalendar}
            disabled={locked}
            {...(messages.date ? { error: messages.date } : {})}
          />
        </View>
        {calendarLatest !== null && !locked ? (
          <CalendarDialog
            value={date}
            latest={calendarLatest}
            language={language}
            onChoose={(chosenDate) => {
              store.edit({ chosenDate });
              setCalendarLatest(null);
            }}
            onClose={() => setCalendarLatest(null)}
          />
        ) : null}
        <LabelledInput
          ref={noteRef}
          label={copy.noteLabel}
          value={fields.note}
          onChangeText={(note) => store.edit({ note })}
          placeholder={copy.notePlaceholder}
          disabled={locked}
          testID="entry-note"
          {...(messages.note ? { error: messages.note } : {})}
        />
        {opener !== 'ready' ? (
          <Text accessibilityLiveRegion={LIVE} style={styles.message}>
            {ledgerCopy[language][OPENER_MESSAGE[opener]]}
          </Text>
        ) : null}
        {messages.form ? (
          <Text accessibilityLiveRegion={LIVE} style={styles.message} testID="entry-message">
            {messages.form}
          </Text>
        ) : null}
        {state.slow ? (
          <Text accessibilityLiveRegion={LIVE} style={styles.pending}>
            {copy.stillSaving}
          </Text>
        ) : null}
        {state.stall ? (
          <Text accessibilityLiveRegion={LIVE} style={styles.message}>
            {advice(copy.stallAdvice, state, today, language)}
          </Text>
        ) : null}
        {draftTryAgain ? (
          <Button label={copy.tryAgain} variant="secondary" onPress={draftTryAgainPress} disabled={draftTryAgainDisabled} />
        ) : null}
        {openerTryAgain ? <Button label={copy.tryAgain} variant="secondary" onPress={retryOpener} /> : null}
        <Button label={copy.save} onPress={save} disabled={saveDisabled} busy={state.phase === 'saving'} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.canvas },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, minHeight: 56 },
  back: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  focused: { outlineColor: focusOutline.color, outlineWidth: focusOutline.width, outlineOffset: focusOutline.offset },
  backGlyph: { fontSize: 22, color: colors.mainText },
  title: { fontSize: 20, fontWeight: '700', color: colors.mainText, marginLeft: 8 },
  content: { padding: 16, gap: 16 },
  parsed: { color: colors.secondaryText, fontSize: 15 },
  message: { color: colors.error, fontSize: 15 },
  pending: { color: colors.secondaryText, fontSize: 15 },
});
