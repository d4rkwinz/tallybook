import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';

import { textStyles } from './textStyles';
import { colors, disabledOpacity, focusOutline, pressedScale, radius, size, spacing } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'destructive';

export type ButtonProps = {
  readonly label: string;
  readonly onPress: () => void;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  readonly busy?: boolean;
  readonly testID?: string;
};

const variantLabelColour: Record<ButtonVariant, string> = {
  primary: colors.onAction,
  secondary: colors.mainText,
  destructive: colors.error,
};

export function Button({ label, onPress, variant = 'primary', disabled = false, busy = false, testID }: ButtonProps) {
  const [focused, setFocused] = useState(false);
  const labelColour = variantLabelColour[variant];

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled || busy}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.base,
        styles[variant],
        pressed && styles.pressed,
        focused && styles.focused,
        disabled && styles.disabled,
      ]}
    >
      {busy ? <ActivityIndicator testID="button-spinner" color={labelColour} /> : null}
      <Text style={[textStyles.buttonLabel, { color: labelColour }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.spinnerGap,
    paddingHorizontal: spacing.buttonPaddingHorizontal,
    borderRadius: radius.button,
  },
  primary: {
    backgroundColor: colors.action,
  },
  secondary: {
    backgroundColor: colors.inset,
  },
  destructive: {
    backgroundColor: 'transparent',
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
