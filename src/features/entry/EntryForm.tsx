import { useRef, useState, useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, View, type TextInput } from 'react-native';

import { categoryGroupCopy, entryCopy } from '../../shared/i18n/entryCopy';
import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import { parseAmount } from '../../shared/rules/amount';
import { formatAmountDigits } from '../../shared/rules/formatAmount';
import { formatDayLabel } from '../../shared/rules/formatDayLabel';
import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import { Button } from '../../shared/ui/Button';
import { CategoryPicker } from '../../shared/ui/CategoryPicker';
import { KindToggle } from '../../shared/ui/KindToggle';
import { LabelledInput } from '../../shared/ui/LabelledInput';
import { textStyles } from '../../shared/ui/textStyles';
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

const ENGLISH_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function plainDay(date: LocalDate, language: Language): string {
  const month = Number(date.slice(5, 7));
  const day = Number(date.slice(8, 10));
  return language === 'vi' ? `${day} tháng ${month}` : `${ENGLISH_MONTHS[month - 1]} ${day}`;
}

/** "Hôm nay, 21 tháng 5" / "Today, May 21"; a day that is neither today nor yesterday shows the date alone. */
export function formDateText(date: LocalDate, today: LocalDate, language: Language): string {
  const plain = plainDay(date, language);
  const label = formatDayLabel(date, today, language);
  return `${entryFormCopy[language].datePrefix}: ${label === plain ? plain : `${label}, ${plain}`}`;
}

type Messages = { amount?: string; note?: string; form?: string };

function messagesOf(state: DraftState, language: Language): Messages {
  const copy = entryFormCopy[language];
  if (state.phase === 'idError') return { form: copy.idError };
  if (state.phase === 'unknown' || state.phase === 'resolving') {
    return { form: state.unknownInARow >= 2 ? copy.unknownAgain : copy.unknown };
  }
  const notice = state.notice;
  if (notice === null) return {};
  switch (notice.kind) {
    case 'fields':
      return {
        ...(notice.amount ? { amount: copy.messages[AMOUNT_MESSAGES[notice.amount]] } : {}),
        ...(notice.note ? { note: copy.messages[NOTE_MESSAGES[notice.note]] } : {}),
      };
    case 'refusal': {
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
  const messages = messagesOf(state, language);
  const parsed = parseAmount(fields.amount, language);
  const date = state.shownDate ?? today;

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

  function save() {
    // The date on the screen is the date sent: a press that reaches a date this render did not
    // show (a tap before React rendered an earlier refusal that moved the date) does nothing.
    if ((store.getState().shownDate ?? today) !== date) return;
    store.save(language);
    const after = store.getState();
    if (after.phase === 'refused' && after.notice?.kind === 'fields') {
      (after.notice.amount ? amountRef : noteRef).current?.focus();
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
      <ScrollView testID="entry-form-scroll" keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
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
          <View style={styles.category}>
            {/* The prototype's label; the radio group carries the same name, so TalkBack reads it once, there. */}
            <Text style={textStyles.fieldLabel} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              {categoryGroupCopy[language]}
            </Text>
            <CategoryPicker language={language} value={fields.category} onChange={(category) => store.edit({ category })} disabled={locked} />
          </View>
        ) : null}
        <Text testID="entry-date" style={styles.date}>
          {formDateText(date, today, language)}
        </Text>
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
            {copy.stallAdvice}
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
  category: { gap: 8 },
  date: { color: colors.mainText, fontSize: 16 },
  message: { color: colors.error, fontSize: 15 },
  pending: { color: colors.secondaryText, fontSize: 15 },
});
