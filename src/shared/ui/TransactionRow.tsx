import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { entryCopy } from '../i18n/entryCopy';
import type { CategoryCode, EntryKind } from '../rules/entry';
import { formatAmountDigits } from '../rules/formatAmount';
import type { Language } from '../rules/language';
import { textStyles } from './textStyles';
import { categoryColors, colors, focusOutline, pressedScale, radius, size, spacing } from './tokens';

export const STACKING_FONT_SCALE = 1.3;

const MINUS_SIGN = '\u2212';
const UNIT = '₫';

export type TransactionEntry = {
  readonly kind: EntryKind;
  readonly category: CategoryCode;
  readonly description: string;
  readonly amount: number;
};

export type TransactionRowProps = {
  readonly entry: TransactionEntry;
  readonly language: Language;
  readonly onPress?: () => void;
  readonly testID?: string;
};

/** A description that is empty or only white space counts as no description. */
function noteOf(entry: TransactionEntry): string {
  return entry.description.trim() === '' ? '' : entry.description;
}

export function accessibleRowName(entry: TransactionEntry, language: Language): string {
  const copy = entryCopy[language];
  const description = noteOf(entry);
  const categoryName = copy.categories[entry.category];
  const kindWord = entry.kind === 'income' ? copy.income : copy.expense;
  const parts = [
    description === kindWord ? '' : description,
    categoryName === description || categoryName === kindWord ? '' : categoryName,
    `${kindWord} ${formatAmountDigits(entry.amount, language)} ${UNIT}`,
  ];
  return parts.filter((part) => part !== '').join(', ');
}

export function TransactionRow({ entry, language, onPress, testID = 'transaction-row' }: TransactionRowProps) {
  const { fontScale } = useWindowDimensions();
  const [focused, setFocused] = useState(false);
  const stacked = Math.round(fontScale * 100) / 100 >= STACKING_FONT_SCALE;
  const categoryName = entryCopy[language].categories[entry.category];
  const description = noteOf(entry);
  const title = description === '' ? categoryName : description;
  const isIncome = entry.kind === 'income';
  const digits = formatAmountDigits(entry.amount, language);
  const name = accessibleRowName(entry, language);
  const layout = [styles.row, stacked ? styles.stacked : styles.beside];

  const content = (
    <>
      <View
        testID={`${testID}-badge`}
        style={[styles.badge, { backgroundColor: categoryColors[entry.category].fill }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <View style={stacked ? styles.textStacked : styles.textBeside}>
        <Text style={[textStyles.rowTitle, styles.shrinks]}>{title}</Text>
        {title === categoryName ? null : <Text style={textStyles.rowCaption}>{categoryName}</Text>}
      </View>
      <Text style={[textStyles.rowAmount, styles.keepsSize, { color: isIncome ? colors.income : colors.mainText }]}>
        {isIncome ? '+' : MINUS_SIGN}
        {digits}
        <Text style={textStyles.rowUnit}> {UNIT}</Text>
      </Text>
    </>
  );

  if (onPress === undefined) {
    return (
      <View testID={testID} accessible accessibilityLabel={name} style={layout}>
        {content}
      </View>
    );
  }

  return (
    <Pressable
      testID={testID}
      accessible
      accessibilityRole="button"
      accessibilityLabel={name}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [...layout, pressed && styles.pressed, focused && styles.focused]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: size.rowMinHeight,
    gap: spacing.rowGap,
    paddingVertical: spacing.rowPaddingVertical,
  },
  beside: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
  },
  badge: {
    width: size.badge,
    height: size.badge,
    borderRadius: radius.badge,
  },
  textBeside: {
    flex: 1,
    flexShrink: 1,
  },
  textStacked: {
    alignSelf: 'stretch',
  },
  shrinks: {
    flexShrink: 1,
  },
  keepsSize: {
    flexShrink: 0,
  },
  pressed: {
    transform: [{ scale: pressedScale }],
  },
  focused: {
    outlineColor: focusOutline.color,
    outlineOffset: focusOutline.offset,
    outlineStyle: 'solid',
    outlineWidth: focusOutline.width,
  },
});
