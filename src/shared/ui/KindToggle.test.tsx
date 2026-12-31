import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { KindToggle, type KindToggleSurface } from './KindToggle';

type Kind = 'expense' | 'income';

const OPTIONS = [
  { value: 'expense', label: 'Đã chi' },
  { value: 'income', label: 'Đã thu' },
] as const;

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function touchEvent() {
  return {
    nativeEvent: { timestamp: Date.now(), pageX: 0, pageY: 0, locationX: 0, locationY: 0, touches: [], changedTouches: [] },
    persist() {},
    currentTarget: { measure() {} },
  };
}

function Harness({ onChange, surface }: { onChange: (value: Kind) => void; surface: KindToggleSurface }) {
  const [value, setValue] = useState<Kind>('expense');
  return (
    <KindToggle
      options={OPTIONS}
      value={value}
      surface={surface}
      label="Loại"
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
}

describe('KindToggle', () => {
  it('announces the selected kind and draws the outline of its surface', async () => {
    const onChange = jest.fn();
    await render(<Harness onChange={onChange} surface="navy" />);

    // The group is not one accessible element (that would merge the radios on
    // Android), so it is found by its label and its role is read from it.
    const group = screen.getByLabelText('Loại');
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessible).not.toBe(true);
    const spent = screen.getByRole('radio', { name: 'Đã chi' });
    const income = screen.getByRole('radio', { name: 'Đã thu' });
    expect(spent).toBeChecked();
    expect(income).not.toBeChecked();
    for (const option of [spent, income]) {
      expect(styleOf(option).minHeight as number).toBeGreaterThanOrEqual(48);
      expect(styleOf(option).minWidth as number).toBeGreaterThanOrEqual(48);
    }

    await fireEvent.press(income);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('income');
    expect(screen.getByRole('radio', { name: 'Đã thu' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Đã chi' })).not.toBeChecked();

    const held = screen.getByRole('radio', { name: 'Đã chi' });
    await fireEvent(held, 'responderGrant', touchEvent());
    expect(styleOf(screen.getByRole('radio', { name: 'Đã chi' })).transform).toEqual([{ scale: 0.966 }]);
    await fireEvent(screen.getByRole('radio', { name: 'Đã chi' }), 'responderRelease', touchEvent());

    const outlines: readonly [KindToggleSurface, string][] = [
      ['navy', '#8993EB'],
      ['light', '#244EDB'],
    ];
    for (const [surface, colour] of outlines) {
      await render(<Harness onChange={() => {}} surface={surface} />);
      const option = screen.getByRole('radio', { name: 'Đã chi' });
      expect(styleOf(option).outlineWidth).toBeUndefined();
      await fireEvent(option, 'focus');
      expect(styleOf(screen.getByRole('radio', { name: 'Đã chi' }))).toMatchObject({
        outlineColor: colour,
        outlineWidth: 2,
        outlineOffset: 2,
      });
      await fireEvent(screen.getByRole('radio', { name: 'Đã chi' }), 'blur');
      expect(styleOf(screen.getByRole('radio', { name: 'Đã chi' })).outlineWidth).toBeUndefined();
    }
  });
});
