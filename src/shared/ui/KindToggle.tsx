import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, focusOutline, focusOutlineOnNavy, fontSize, fontWeight, pressedScale, size } from './tokens';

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
}: {
  option: KindToggleOption<T>;
  selected: boolean;
  surface: KindToggleSurface;
  onChange: (value: T) => void;
}) {
  const [focused, setFocused] = useState(false);
  const palette = surfaceColours[surface];

  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={option.label}
      accessibilityState={{ checked: selected }}
      onPress={() => onChange(option.value)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.option,
        pressed && styles.pressed,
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

export function KindToggle<T extends string>({ options, value, onChange, surface, label }: KindToggleProps<T>) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={styles.group}>
      {options.map((option) => (
        <ToggleOption key={option.value} option={option} selected={option.value === value} surface={surface} onChange={onChange} />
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
});
