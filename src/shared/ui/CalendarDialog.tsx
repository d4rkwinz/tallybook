import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { entryDateCopy } from '../i18n/entryDateCopy';
import { monthNavigationCopy } from '../i18n/monthNavigationCopy';
import { calendarMonth, weekdayOf } from '../rules/calendar';
import { formatPlainDay } from '../rules/formatDayLabel';
import { formatMonth } from '../rules/formatMonth';
import type { Language } from '../rules/language';
import { compareLocalMonths, monthOf, nextMonth, previousMonth, type LocalDate, type LocalMonth } from '../rules/localDate';
import { Button } from './Button';
import { MonthStepper } from './MonthStepper';
import { textStyles } from './textStyles';
import { colors, disabledOpacity, fontSize, fontWeight, radius, size, spacing } from './tokens';

// The app's own calendar (owner decision; L4, C1, C5): a Modal whose content
// scrolls, with the title, the month buttons around the month, a weekday row
// from Monday hidden from accessibility, the grid of the shown month and
// Cancel. Each day is a cell of one seventh of the grid, 48 dp high, named by
// its full date. Days after `latest` are disabled and dimmed. One tap chooses
// and closes; Cancel and the back event close without a choice. The only state
// is the shown month, so the dialog opens again on its first month.

export type CalendarDialogProps = {
  readonly value: LocalDate;
  readonly latest: LocalDate;
  readonly language: Language;
  readonly onChoose: (date: LocalDate) => void;
  readonly onClose: () => void;
};

const FIRST_MONTH = '0001-01' as LocalMonth;
const CELL_WIDTH = `${100 / 7}%` as const;

/** "Thứ Sáu, 30 tháng 4, 2027" / "Friday, April 30, 2027". */
export function dayCellName(date: LocalDate, language: Language): string {
  return `${entryDateCopy[language].weekdayLong[weekdayOf(date)]}, ${formatPlainDay(date, language)}, ${Number(date.slice(0, 4))}`;
}

function laterMonth(a: LocalMonth, b: LocalMonth): boolean {
  return compareLocalMonths(a, b) > 0;
}

export function CalendarDialog({ value, latest, language, onChoose, onClose }: CalendarDialogProps) {
  const latestMonth = monthOf(latest);
  const valueMonth = monthOf(value);
  const [month, setMonth] = useState<LocalMonth>(laterMonth(valueMonth, latestMonth) ? latestMonth : valueMonth);
  const copy = entryDateCopy[language];
  const names = monthNavigationCopy[language];
  const { days, firstWeekday } = calendarMonth(month);
  const nextDisabled = compareLocalMonths(month, latestMonth) >= 0;
  const previousDisabled = month === FIRST_MONTH;

  const cells = [];
  for (let blank = 0; blank < firstWeekday; blank += 1) {
    cells.push(<View key={`blank-${blank}`} style={styles.cell} testID="calendar-blank" />);
  }
  for (let day = 1; day <= days; day += 1) {
    const date = `${month}-${String(day).padStart(2, '0')}` as LocalDate;
    const disabled = date > latest;
    const selected = date === value;
    cells.push(
      <Pressable
        key={date}
        testID={`calendar-day-${date}`}
        accessibilityRole="button"
        accessibilityLabel={dayCellName(date, language)}
        accessibilityState={{ disabled, selected }}
        disabled={disabled}
        onPress={() => onChoose(date)}
        style={[styles.cell, disabled && styles.dimmed]}
      >
        <View style={[styles.day, selected && styles.selected]}>
          <Text style={[styles.dayText, selected && styles.selectedText]}>{day}</Text>
        </View>
      </Pressable>,
    );
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet} testID="calendar-dialog">
          <ScrollView testID="calendar-scroll" contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={styles.title}>
              {copy.calendarTitle}
            </Text>
            <View style={styles.stepper}>
              <MonthStepper
                previousLabel={names.previous}
                nextLabel={names.next}
                onPrevious={() => setMonth((current) => (current === FIRST_MONTH ? current : previousMonth(current)))}
                onNext={() => setMonth((current) => (compareLocalMonths(current, latestMonth) >= 0 ? current : nextMonth(current)))}
                previousDisabled={previousDisabled}
                nextDisabled={nextDisabled}
              >
                <Text accessibilityLiveRegion="polite" style={styles.month} testID="calendar-month">
                  {formatMonth(month, language)}
                </Text>
              </MonthStepper>
            </View>
            <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="calendar-weekdays">
              {copy.weekdayShort.map((name) => (
                <Text key={name} style={[styles.cellWidth, styles.weekday]}>
                  {name}
                </Text>
              ))}
            </View>
            <View style={styles.row} testID="calendar-grid">
              {cells}
            </View>
            <Button label={copy.calendarCancel} variant="secondary" onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: colors.summary,
  },
  // At most 12 dp of side space for the grid, so a cell is 48 dp wide from 360 dp up.
  sheet: {
    maxHeight: '100%',
    marginHorizontal: 6,
    borderRadius: radius.summary,
    backgroundColor: colors.canvas,
  },
  content: {
    paddingHorizontal: 6,
    paddingVertical: spacing.summaryPaddingTop,
    gap: spacing.rowGap,
  },
  title: {
    paddingHorizontal: spacing.labelGap,
    color: colors.mainText,
    fontSize: fontSize.sectionTitle,
    fontWeight: fontWeight.bold,
  },
  stepper: {
    flexDirection: 'row',
  },
  month: {
    color: colors.mainText,
    fontSize: fontSize.sectionTitle,
    fontWeight: fontWeight.semibold,
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  cellWidth: {
    width: CELL_WIDTH,
  },
  weekday: {
    ...textStyles.fieldLabel,
    textAlign: 'center',
  },
  cell: {
    width: CELL_WIDTH,
    height: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimmed: {
    opacity: disabledOpacity,
  },
  day: {
    minWidth: size.badge,
    height: size.badge,
    borderRadius: size.badge / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selected: {
    backgroundColor: colors.action,
  },
  dayText: {
    color: colors.mainText,
    fontSize: fontSize.field,
  },
  selectedText: {
    color: colors.onAction,
    fontWeight: fontWeight.bold,
  },
});
