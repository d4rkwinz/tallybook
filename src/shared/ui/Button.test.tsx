import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { Button, type ButtonVariant } from './Button';

type HostLike = { props: Record<string, unknown>; type: unknown; children: readonly unknown[] };

const variants: readonly ButtonVariant[] = ['primary', 'secondary', 'destructive'];

const atRest: Record<ButtonVariant, { background: string; label: string }> = {
  primary: { background: '#244EDB', label: '#FFFFFF' },
  secondary: { background: '#F1F5FB', label: '#162235' },
  destructive: { background: 'transparent', label: '#B42332' },
};

function touchEvent() {
  return {
    nativeEvent: { timestamp: Date.now(), pageX: 0, pageY: 0, locationX: 0, locationY: 0, touches: [], changedTouches: [] },
    persist() {},
    currentTarget: { measure() {} },
  };
}

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function button() {
  return screen.getByRole('button');
}

function hasScale(style: Record<string, unknown>): boolean {
  return JSON.stringify(style.transform ?? []).includes('scale');
}

function hasOutline(style: Record<string, unknown>): boolean {
  return (style.outlineWidth ?? 0) !== 0;
}

async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
}

function labelText(): HostLike {
  return screen.getByText('Lưu') as unknown as HostLike;
}

describe('Button', () => {
  it('reports role, label and state, ignores presses while disabled or busy, and styles each state from the tokens', async () => {
    const user = userEvent.setup();
    const onPress = jest.fn();

    const view = await render(<Button label="Lưu" onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeOnTheScreen();
    await user.press(button());
    expect(onPress).toHaveBeenCalledTimes(1);

    onPress.mockClear();
    await view.rerender(<Button label="Lưu" onPress={onPress} disabled />);
    await user.press(button());
    expect(onPress).not.toHaveBeenCalled();
    expect(button().props.accessibilityState).toMatchObject({ disabled: true });
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeOnTheScreen();
    expect(styleOf(button()).opacity).toBe(0.38);

    await view.rerender(<Button label="Lưu" onPress={onPress} busy />);
    await user.press(button());
    expect(onPress).not.toHaveBeenCalled();
    expect(button().props.accessibilityState).toMatchObject({ busy: true });
    expect(screen.getByRole('button', { name: 'Lưu' })).toBeOnTheScreen();
    expect(styleOf(button()).opacity ?? 1).toBe(1);
    const spinner = screen.getByTestId('button-spinner');
    const parts = (button() as unknown as HostLike).children;
    expect(parts.indexOf(spinner)).toBeGreaterThanOrEqual(0);
    expect(parts.indexOf(spinner)).toBeLessThan(parts.indexOf(labelText()));

    for (const variant of variants) {
      await view.rerender(<Button label="Lưu" onPress={onPress} variant={variant} />);
      const rest = styleOf(button());
      expect(rest.backgroundColor).toBe(atRest[variant].background);
      expect(styleOf(labelText()).color).toBe(atRest[variant].label);
      expect(hasScale(rest)).toBe(false);
      expect(hasOutline(rest)).toBe(false);

      await fireEvent(button(), 'responderGrant', touchEvent());
      expect(styleOf(button()).transform).toEqual([{ scale: 0.966 }]);
      await fireEvent(button(), 'responderRelease', touchEvent());
      await settle();
      expect(hasScale(styleOf(button()))).toBe(false);

      await fireEvent(button(), 'focus');
      expect(styleOf(button())).toMatchObject({ outlineWidth: 2, outlineColor: '#244EDB', outlineOffset: 2 });
      await fireEvent(button(), 'blur');
      expect(hasOutline(styleOf(button()))).toBe(false);
    }
  });
});
