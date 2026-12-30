import { useState, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { textStyles } from './textStyles';
import { colors, disabledOpacity, radius, size, spacing } from './tokens';

export type LabelledInputProps = Omit<
  TextInputProps,
  | 'accessibilityLabel'
  | 'accessibilityHint'
  | 'accessibilityState'
  | 'aria-label'
  | 'aria-disabled'
  | 'readOnly'
  | 'editable'
  | 'placeholderTextColor'
  | 'style'
  | 'onFocus'
  | 'onBlur'
> & {
  readonly ref?: Ref<TextInput>;
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly emphasis?: 'amount';
  readonly testID?: string;
};

export function LabelledInput({
  label,
  error,
  disabled = false,
  emphasis,
  testID = 'labelled-input',
  ...inputProps
}: LabelledInputProps) {
  const [focused, setFocused] = useState(false);
  const message = error ?? '';

  return (
    <View style={styles.container}>
      <Text style={textStyles.fieldLabel}>{label}</Text>
      <TextInput
        {...inputProps}
        testID={testID}
        accessibilityLabel={label}
        accessibilityHint={message === '' ? undefined : message}
        accessibilityState={{ disabled }}
        aria-label={label}
        aria-disabled={disabled}
        readOnly={disabled}
        editable={!disabled}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholderTextColor={colors.secondaryText}
        style={[
          textStyles.fieldText,
          styles.field,
          emphasis === 'amount' && textStyles.amountInput,
          focused && styles.focused,
          disabled && styles.disabled,
        ]}
      />
      <Text testID={`${testID}-message`} accessibilityLiveRegion="polite" style={textStyles.errorMessage}>
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.labelGap,
  },
  field: {
    marginTop: spacing.fieldGap,
    minHeight: size.fieldMinHeight,
    padding: spacing.fieldPadding,
    borderRadius: radius.field,
    borderWidth: size.focusedBorder,
    borderColor: 'transparent',
    backgroundColor: colors.inset,
  },
  focused: {
    borderColor: colors.action,
  },
  disabled: {
    opacity: disabledOpacity,
  },
});
