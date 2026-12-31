import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, disabledOpacity, focusOutline, size } from './tokens';

// Two glyph buttons around a slot for the month title. Each button's name is
// only its accessibilityLabel; the glyph is hidden from accessibility, so
// TalkBack reads the name and no text node holds it.

export type MonthStepperProps = {
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly previousDisabled: boolean;
  readonly nextDisabled: boolean;
  /** The month title, placed between the two buttons. */
  readonly children: ReactNode;
};

function StepButton({ label, glyph, onPress, disabled }: { label: string; glyph: string; onPress: () => void; disabled: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[styles.button, focused && styles.focused, disabled && styles.disabled]}
    >
      <Text importantForAccessibility="no" accessibilityElementsHidden style={styles.glyph}>
        {glyph}
      </Text>
    </Pressable>
  );
}

export function MonthStepper({ previousLabel, nextLabel, onPrevious, onNext, previousDisabled, nextDisabled, children }: MonthStepperProps) {
  return (
    <View style={styles.row}>
      <StepButton label={previousLabel} glyph="‹" onPress={onPrevious} disabled={previousDisabled} />
      <View style={styles.title}>{children}</View>
      <StepButton label={nextLabel} glyph="›" onPress={onNext} disabled={nextDisabled} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  title: {
    flexShrink: 1,
  },
  button: {
    minWidth: size.touchTarget,
    minHeight: size.touchTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: size.touchTarget / 2,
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
  glyph: {
    color: colors.mainText,
    fontSize: 26,
    fontWeight: '700',
    lineHeight: 30,
  },
});
