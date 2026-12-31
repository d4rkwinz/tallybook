import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { categoryGroupCopy, entryCopy } from '../i18n/entryCopy';
import type { Language } from '../rules/language';
import { textStyles } from './textStyles';
import {
  categoryColors,
  colors,
  disabledOpacity,
  focusOutline,
  fontSize,
  fontWeight,
  pressedScale,
  radius,
  size,
  spacing,
} from './tokens';

/** The expense categories in the order the picker offers them; income has no option. */
export const EXPENSE_CATEGORIES = ['food', 'shopping', 'transport', 'household', 'entertainment', 'other'] as const;

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

const CHECK_MARK = '\u2713';

export type CategoryPickerProps = {
  readonly language: Language;
  /** The chosen category, or null when none is chosen yet. */
  readonly value: ExpenseCategory | null;
  readonly onChange: (category: ExpenseCategory) => void;
  readonly disabled?: boolean;
  readonly testID?: string;
};

function CategoryOption({
  category,
  label,
  checked,
  disabled,
  onChange,
  testID,
}: {
  category: ExpenseCategory;
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: (category: ExpenseCategory) => void;
  testID: string;
}) {
  const [focused, setFocused] = useState(false);
  const fill = categoryColors[category].fill;

  return (
    <Pressable
      testID={`${testID}-${category}`}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      // React Native checks disabled when a touch starts, not on release: a press that was
      // already down when the picker locked is refused here, with the newest value.
      onPress={() => {
        if (!disabled) onChange(category);
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.option,
        checked && styles.checked,
        pressed && styles.pressed,
        focused && styles.focused,
        disabled && styles.disabled,
      ]}
    >
      <View
        testID={`${testID}-${category}-badge`}
        style={[styles.badge, { backgroundColor: fill }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
      <Text style={[textStyles.rowTitle, styles.label]}>{label}</Text>
      {/* A shape, not only a colour, marks the choice; TalkBack hears "checked" from the radio. */}
      {checked ? (
        <Text
          testID={`${testID}-${category}-check`}
          style={styles.check}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {CHECK_MARK}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** A radio group of the six expense categories, in place of the prototype's select. */
export function CategoryPicker({ language, value, onChange, disabled = false, testID = 'category-picker' }: CategoryPickerProps) {
  const names = entryCopy[language].categories;
  return (
    <View testID={testID} accessibilityRole="radiogroup" accessibilityLabel={categoryGroupCopy[language]} style={styles.group}>
      {EXPENSE_CATEGORIES.map((category) => (
        <CategoryOption
          key={category}
          category={category}
          label={names[category]}
          checked={category === value}
          disabled={disabled}
          onChange={onChange}
          testID={testID}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.fieldGap,
  },
  option: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.fieldGap,
    paddingHorizontal: spacing.fieldGap,
    borderRadius: radius.field,
    borderWidth: size.focusedBorder,
    borderColor: 'transparent',
    backgroundColor: colors.inset,
  },
  checked: {
    borderColor: colors.action,
  },
  badge: {
    width: 20,
    height: 20,
    borderRadius: 6,
  },
  label: {
    flexShrink: 1,
  },
  check: {
    color: colors.action,
    fontSize: fontSize.row,
    fontWeight: fontWeight.bold,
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
  disabled: {
    opacity: disabledOpacity,
  },
});
