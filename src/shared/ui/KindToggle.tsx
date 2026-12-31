import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, disabledOpacity, focusOutline, focusOutlineOnNavy, fontSize, fontWeight, pressedScale, size } from './tokens';

export type KindToggleSurface = 'navy' | 'light';

export type KindToggleOption<T extends string> = { readonly value: T; readonly label: string };

export type KindToggleProps<T extends string> = {
  /** Exactly two options; the labels come from the caller. */
  readonly options: readonly [KindToggleOption<T>, KindToggleOption<T>];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly surface: KindToggleSurface;
  /** The name of the radio group. */
  readonly label: string;
  /** While true (as while a form saves), a press changes nothing and each option reports disabled. */
  readonly disabled?: boolean;
};

const surfaceColours = {
  navy: { idle: colors.toggleOnNavy, selected: colors.summaryAmount, mark: colors.accentOnNavy, outline: focusOutlineOnNavy },
  light: { idle: colors.secondaryText, selected: colors.mainText, mark: colors.action, outline: focusOutline },
} as const;

function ToggleOption<T extends string>({
  option,
  selected,
  surface,
  onChange,
  disabled,
}: {
  option: KindToggleOption<T>;
  selected: boolean;
  surface: KindToggleSurface;
  onChange: (value: T) => void;
  disabled: boolean | undefined;
}) {
  const [focused, setFocused] = useState(false);
  const palette = surfaceColours[surface];

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      // Without the prop the state is { checked } alone, as before.
      accessibilityState={disabled === undefined ? { checked: selected } : { checked: selected, disabled }}
      disabled={disabled}
      // React Native checks disabled when a touch starts, not on release: a press that was
      // already down when the toggle locked is refused here, with the newest value.
      onPress={() => {
        if (disabled !== true) onChange(option.value);
      }}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.option,
        pressed && styles.pressed,
        disabled === true && styles.disabled,
        focused && {
          outlineColor: palette.outline.color,
          outlineOffset: palette.outline.offset,
          outlineStyle: 'solid' as const,
          outlineWidth: palette.outline.width,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          { color: selected ? palette.selected : palette.idle, borderBottomColor: selected ? palette.mark : 'transparent' },
        ]}
      >
        {option.label}
      </Text>
    </Pressable>
  );
}

export function KindToggle<T extends string>({ options, value, onChange, surface, label, disabled }: KindToggleProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map((option) => (
        <ToggleOption
          key={option.value}
          option={option}
          selected={option.value === value}
          surface={surface}
          onChange={onChange}
          disabled={disabled}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  group: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 13,
  },
  option: {
    minHeight: size.touchTarget,
    minWidth: size.touchTarget,
    justifyContent: 'center',
    alignItems: 'center',
  },
  label: {
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
    paddingBottom: 3,
    borderBottomWidth: 2,
  },
  pressed: {
    transform: [{ scale: pressedScale }],
  },
  disabled: {
    opacity: disabledOpacity,
  },
});
