import { useState, type Ref } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { textStyles } from './textStyles';
import { colors, disabledOpacity, radius, size, spacing } from './tokens';

/**
 * The TextInput props a caller may set: an allow-list, not a list of refused
 * props. A prop is accepted only when it is named here, so a prop that would
 * replace the label, the disabled state, the focus handling or the colours,
 * change how the text scales with the system font size, or cut a pasted text is
 * refused without being named, and so is any prop React Native adds later. The
 * same list filters the props at run time, so an untyped object cannot bring in
 * another prop either. `editable`, `onFocus` and `onBlur` stay out: `disabled`
 * and the field's own focus state set them.
 */
const FORWARDED_PROPS = [
  'value',
  'onChangeText',
  'placeholder',
  'keyboardType',
  'inputMode',
  'autoCapitalize',
  'autoComplete',
  'autoCorrect',
  'autoFocus',
  'multiline',
  'returnKeyType',
  'enterKeyHint',
  'onSubmitEditing',
  'onEndEditing',
  'selectTextOnFocus',
  'textContentType',
] as const satisfies readonly (keyof TextInputProps)[];

type ForwardedProp = (typeof FORWARDED_PROPS)[number];

export type LabelledInputProps = Pick<TextInputProps, ForwardedProp> & {
  readonly ref?: Ref<TextInput>;
  readonly label: string;
  readonly value: string;
  readonly onChangeText: (text: string) => void;
  readonly error?: string;
  readonly disabled?: boolean;
  readonly emphasis?: 'amount';
  readonly testID?: string;
};

/** Only the allowed props, whatever the caller's object holds at run time. */
function forwardedProps(props: Readonly<Record<string, unknown>>): Pick<TextInputProps, ForwardedProp> {
  const picked: Record<string, unknown> = {};
  for (const key of FORWARDED_PROPS) {
    if (Object.prototype.hasOwnProperty.call(props, key)) picked[key] = props[key];
  }
  return picked as Pick<TextInputProps, ForwardedProp>;
}

export function LabelledInput({
  ref,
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
        {...forwardedProps(inputProps)}
        ref={ref}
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
