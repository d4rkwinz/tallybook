import type { Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { textStyles } from './textStyles';
import { colors, disabledOpacity, radius, size, spacing } from './tokens';

// A field that shows one text and opens something when pressed, such as the
// form's date. The one text is also its accessible name. The field is a single
// Text node with the role button: the text node, the pressable node and the node
// the ref reaches are the same, so a test or an accessibility focus event that
// finds one finds all three. Its error stays in a polite live region that is
// always mounted, as in LabelledInput.

export type FieldButtonProps = {
  readonly ref?: Ref<Text>;
  readonly text: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
  readonly error?: string;
  readonly testID?: string;
};

export function FieldButton({ ref, text, onPress, disabled = false, error, testID = 'field-button' }: FieldButtonProps) {
  return (
    <View style={styles.container}>
      <Text
        ref={ref}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={text}
        accessibilityHint={error === undefined || error === '' ? undefined : error}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          if (!disabled) onPress();
        }}
        suppressHighlighting
        style={[textStyles.fieldText, styles.field, disabled && styles.disabled]}
      >
        {text}
      </Text>
      <Text testID={`${testID}-message`} accessibilityLiveRegion="polite" style={textStyles.errorMessage}>
        {error ?? ''}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: spacing.labelGap,
  },
  // The inset look of LabelledInput's field.
  field: {
    minHeight: size.touchTarget,
    padding: spacing.fieldPadding,
    borderRadius: radius.field,
    overflow: 'hidden',
    backgroundColor: colors.inset,
    textAlignVertical: 'center',
  },
  disabled: {
    opacity: disabledOpacity,
  },
});
