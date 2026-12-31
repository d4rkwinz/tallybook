import { useEffect, useRef } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';

import { ledgerCopy, ledgerOldAmountsCopy, ledgerStalledCopy } from '../../shared/i18n/ledgerCopy';
import { monthNavigationCopy } from '../../shared/i18n/monthNavigationCopy';
import { strings } from '../../shared/i18n/strings';
import type { EntryKind } from '../../shared/rules/entry';
import { formatAmountDigits } from '../../shared/rules/formatAmount';
import { formatDayLabel } from '../../shared/rules/formatDayLabel';
import { formatMonth } from '../../shared/rules/formatMonth';
import type { Language } from '../../shared/rules/language';
import type { LocalDate, LocalMonth } from '../../shared/rules/localDate';
import { Button } from '../../shared/ui/Button';
import { KindToggle } from '../../shared/ui/KindToggle';
import { MonthStepper } from '../../shared/ui/MonthStepper';
import { colors, fontSize, fontWeight, radius, spacing } from '../../shared/ui/tokens';
import { TransactionRow } from '../../shared/ui/TransactionRow';
import { groupByDay, type DayGroup } from './dayGroups';
import type { LedgerEntry, LedgerPort } from './ports';
import { useLedgerMonth, type LedgerView } from './useLedgerMonth';

export type LedgerScreenProps = {
  readonly port: LedgerPort;
  readonly month: LocalMonth;
  /** Local today; the day labels are computed from it at each render. */
  readonly today: LocalDate;
  readonly language: Language;
  readonly kind: EntryKind;
  readonly onKindChange: (kind: EntryKind) => void;
  /** A new value reads the shown month again and keeps what it shows until the reads settle. */
  readonly refresh?: number;
  /** The month buttons; without it the screen renders no month control. */
  readonly navigation?: LedgerNavigation;
};

/** What the app decides for the month buttons; the screen passes it through unchanged. */
export type LedgerNavigation = {
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly previousDisabled: boolean;
  readonly nextDisabled: boolean;
};

type Section = { key: string; group: DayGroup; data: readonly LedgerEntry[] };

const UNIT = '₫';

// Each state message, the stall line and the total sit in polite live regions
// of their own, so that TalkBack hears a change without the toggle or a row.
const LIVE = 'polite' as const;

function amountText(value: number, language: Language): string {
  return `${formatAmountDigits(value, language)} ${UNIT}`;
}

function FoldedMark() {
  return (
    <View testID="ledger-mark" style={styles.mark} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={styles.markBack} />
      <View style={styles.markFront} />
    </View>
  );
}

function StateMessage({ view, language }: { view: LedgerView; language: Language }) {
  const copy = ledgerCopy[language];
  switch (view.status) {
    case 'opening':
      return (
        <Text accessibilityLiveRegion={LIVE} style={styles.message}>
          {copy.opening}
        </Text>
      );
    case 'reading':
      return (
        <Text accessibilityLiveRegion={LIVE} style={styles.message}>
          {copy.reading}
        </Text>
      );
    case 'failed':
      return (
        <View style={styles.problem}>
          <Text accessibilityLiveRegion={LIVE} style={styles.error}>
            {copy.failed}
          </Text>
          <Button label={copy.retry} onPress={view.retry} />
        </View>
      );
    case 'read-error':
      return (
        <View style={styles.problem}>
          <Text accessibilityLiveRegion={LIVE} style={styles.error}>
            {copy.readError}
          </Text>
          <Button label={copy.retry} onPress={view.retry} />
        </View>
      );
    case 'too-new':
      return (
        <Text accessibilityLiveRegion={LIVE} style={[styles.error, styles.problem]}>
          {copy.tooNew}
        </Text>
      );
    case 'closed':
      return (
        <Text accessibilityLiveRegion={LIVE} style={[styles.error, styles.problem]}>
          {copy.closed}
        </Text>
      );
    case 'stored-value-problem':
      return (
        <View accessibilityLiveRegion={LIVE} style={styles.problem}>
          <Text style={styles.error}>{copy.storedValueProblem}</Text>
          <Text style={styles.ids}>{view.ids.join(', ')}</Text>
        </View>
      );
    default:
      return null;
  }
}

function Summary({
  view,
  language,
  kind,
  onKindChange,
}: {
  view: Extract<LedgerView, { status: 'month' | 'overflow' }>;
  language: Language;
  kind: EntryKind;
  onKindChange: (kind: EntryKind) => void;
}) {
  const copy = ledgerCopy[language];
  return (
    <View testID="ledger-summary" style={styles.summary}>
      <View style={styles.summaryGlow} />
      <KindToggle
        options={[
          { value: 'expense', label: strings[language].spent },
          { value: 'income', label: copy.income },
        ]}
        value={kind}
        onChange={onKindChange}
        surface="navy"
        label={copy.kindGroup}
      />
      {view.status === 'month' ? (
        <Text accessibilityLiveRegion={LIVE} style={styles.amount}>
          {formatAmountDigits(kind === 'income' ? view.totals.income : view.totals.expense, language)}
          <Text style={styles.unit}> {UNIT}</Text>
        </Text>
      ) : (
        <Text accessibilityLiveRegion={LIVE} style={styles.overflow}>
          {copy.overflow}
        </Text>
      )}
    </View>
  );
}

function DayHeader({ group, today, language }: { group: DayGroup; today: LocalDate; language: Language }) {
  const label = formatDayLabel(group.date, today, language);
  const sum = group.sum === null ? null : amountText(group.sum, language);
  return (
    <View style={styles.dayHeader} accessible accessibilityLabel={sum === null ? label : `${label}, ${sum}`}>
      <View style={styles.dayHeaderText} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text style={styles.dayLabel}>{label}</Text>
        {sum === null ? null : <Text style={styles.daySum}>{sum}</Text>}
      </View>
    </View>
  );
}

function StalledLine({ language }: { language: Language }) {
  return (
    <Text testID="ledger-stalled" accessibilityLiveRegion={LIVE} style={styles.stalled}>
      {ledgerStalledCopy[language]}
    </Text>
  );
}

export function LedgerScreen({ port, month, today, language, kind, onKindChange, refresh = 0, navigation }: LedgerScreenProps) {
  const { view, stalled } = useLedgerMonth(port, month, refresh);
  const list = useRef<SectionList<LedgerEntry, Section>>(null);
  // A month change takes the list to its top; scrollToLocation is not used,
  // because an empty month has no section to scroll to.
  const shownMonth = useRef(month);
  useEffect(() => {
    if (shownMonth.current === month) return;
    shownMonth.current = month;
    list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
  }, [month]);
  // Below the reading or opening message, or above what a refresh keeps (a snapshot or a problem).
  const stallBelow = stalled && (view.status === 'reading' || view.status === 'opening');
  const stallAbove = stalled && !stallBelow;
  // Only above a kept month view, whose totals and rows come from an earlier read.
  const oldAmounts = stallAbove && view.status === 'month';
  const showsMonth = view.status === 'month';
  const sections = showsMonth
    ? groupByDay(view.entries, kind).map((group) => ({ key: group.date, group, data: group.rows }))
    : [];

  const header = (
    <View>
      <View style={styles.top}>
        <FoldedMark />
        {navigation ? (
          <>
            <MonthStepper
              previousLabel={monthNavigationCopy[language].previous}
              nextLabel={monthNavigationCopy[language].next}
              onPrevious={navigation.onPrevious}
              onNext={navigation.onNext}
              previousDisabled={navigation.previousDisabled}
              nextDisabled={navigation.nextDisabled}
            >
              {/* Live, so that TalkBack reads the new month; it wraps and is never cut. */}
              <Text style={styles.month} accessibilityRole="header" accessibilityLiveRegion={LIVE}>
                {formatMonth(month, language)}
              </Text>
            </MonthStepper>
            {/* The space the prototype gives to search, which is not built. */}
            <View style={styles.searchSpace} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          </>
        ) : (
          <Text style={styles.month} accessibilityRole="header">
            {formatMonth(month, language)}
          </Text>
        )}
      </View>
      {stallAbove ? <StalledLine language={language} /> : null}
      {oldAmounts ? (
        // A line of its own, so that the stall line's region keeps exactly the stall line.
        <Text testID="ledger-stalled-old" accessibilityLiveRegion={LIVE} style={styles.stalled}>
          {ledgerOldAmountsCopy[language]}
        </Text>
      ) : null}
      {view.status === 'month' || view.status === 'overflow' ? (
        <Summary view={view} language={language} kind={kind} onKindChange={onKindChange} />
      ) : (
        <StateMessage view={view} language={language} />
      )}
      {stallBelow ? <StalledLine language={language} /> : null}
    </View>
  );

  return (
    <SectionList<LedgerEntry, Section>
      ref={list}
      testID="ledger-list"
      style={styles.screen}
      contentContainerStyle={styles.content}
      sections={sections}
      keyExtractor={(entry) => entry.id}
      stickySectionHeadersEnabled={false}
      // About two screens of headers and rows before the first layout.
      initialNumToRender={24}
      ListHeaderComponent={header}
      ListEmptyComponent={showsMonth ? <Text style={styles.empty}>{strings[language].emptyHistory}</Text> : null}
      renderSectionHeader={({ section }) => <DayHeader group={section.group} today={today} language={language} />}
      renderItem={({ item }) => (
        <TransactionRow
          testID={`transaction-row-${item.id}`}
          entry={{ kind: item.kind, category: item.categoryCode, description: item.description, amount: item.amount }}
          language={language}
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.canvas,
  },
  content: {
    paddingHorizontal: spacing.screenSide,
    paddingTop: 12,
    paddingBottom: 24,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 48,
  },
  mark: {
    width: 22,
    height: 22,
  },
  markBack: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 16,
    height: 16,
    borderRadius: 4,
    backgroundColor: colors.action,
    opacity: 0.35,
  },
  markFront: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 16,
    height: 16,
    borderRadius: 4,
    borderTopLeftRadius: 0,
    backgroundColor: colors.action,
  },
  searchSpace: {
    width: 42,
  },
  month: {
    flexShrink: 1,
    color: colors.mainText,
    fontSize: 17,
    fontWeight: '700',
  },
  summary: {
    marginTop: 16,
    paddingTop: spacing.summaryPaddingTop,
    paddingHorizontal: spacing.summaryPaddingHorizontal,
    paddingBottom: spacing.summaryPaddingBottom,
    borderRadius: radius.summary,
    overflow: 'hidden',
    backgroundColor: colors.summary,
  },
  summaryGlow: {
    position: 'absolute',
    top: -60,
    right: -60,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: colors.summaryGlow,
    opacity: 0.6,
  },
  amount: {
    marginTop: 6,
    color: colors.summaryAmount,
    fontSize: 34,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  unit: {
    fontSize: 20,
    fontWeight: '700',
  },
  overflow: {
    marginTop: 6,
    color: colors.overOnNavy,
    fontSize: fontSize.row,
    fontWeight: fontWeight.semibold,
  },
  message: {
    marginTop: 28,
    color: colors.secondaryText,
    fontSize: 15,
    textAlign: 'center',
  },
  problem: {
    marginTop: 28,
    gap: 12,
  },
  error: {
    color: colors.error,
    fontSize: fontSize.row,
  },
  ids: {
    color: colors.mainText,
    fontSize: fontSize.body,
  },
  stalled: {
    marginTop: 12,
    color: colors.warning,
    fontSize: fontSize.body,
    textAlign: 'center',
  },
  dayHeader: {
    marginTop: 18,
    minHeight: 43,
    justifyContent: 'center',
  },
  dayHeaderText: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  dayLabel: {
    color: colors.mainText,
    fontSize: fontSize.sectionTitle,
    fontWeight: fontWeight.bold,
  },
  daySum: {
    color: colors.secondaryText,
    fontSize: fontSize.label,
    fontVariant: ['tabular-nums'],
  },
  empty: {
    marginTop: 28,
    color: colors.secondaryText,
    fontSize: 15,
    textAlign: 'center',
  },
});
