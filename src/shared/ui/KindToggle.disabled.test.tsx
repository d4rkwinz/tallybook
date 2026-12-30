import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { KindToggle } from './KindToggle';
import { disabledOpacity } from './tokens';

type Kind = 'expense' | 'income';

const OPTIONS = [
  { value: 'expense', label: 'Đã chi' },
  { value: 'income', label: 'Đã thu' },
] as const;

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

const spent = () => screen.getByRole('radio', { name: 'Đã chi' });
const income = () => screen.getByRole('radio', { name: 'Đã thu' });

describe('KindToggle disabled', () => {
  it('ignores presses and reports disabled while the selected option stays checked', async () => {
    const onChange = jest.fn<void, [Kind]>();
    const view = await render(<KindToggle<Kind> options={OPTIONS} value="expense" onChange={onChange} surface="light" label="Loại" disabled />);

    await fireEvent.press(income());
    await fireEvent.press(spent());
    expect(onChange).not.toHaveBeenCalled();

    expect(spent().props.accessibilityState).toEqual({ checked: true, disabled: true });
    expect(income().props.accessibilityState).toEqual({ checked: false, disabled: true });
    expect(styleOf(spent()).opacity).toBe(disabledOpacity);
    expect(styleOf(income()).opacity).toBe(disabledOpacity);

    // disabled false: both options work and report disabled false.
    await view.rerender(<KindToggle<Kind> options={OPTIONS} value="expense" onChange={onChange} surface="light" label="Loại" disabled={false} />);
    expect(income().props.accessibilityState).toEqual({ checked: false, disabled: false });
    await fireEvent.press(income());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('income');
    await view.unmount();
  });

  it('works as before without the prop', async () => {
    const onChange = jest.fn<void, [Kind]>();
    await render(<KindToggle<Kind> options={OPTIONS} value="expense" onChange={onChange} surface="navy" label="Loại" />);

    // The state is { checked } alone, with no disabled key, and no disabled look.
    expect(spent().props.accessibilityState).toEqual({ checked: true });
    expect(income().props.accessibilityState).toEqual({ checked: false });
    expect(styleOf(income()).opacity).toBeUndefined();

    await fireEvent.press(income());
    await fireEvent.press(spent());
    expect(onChange.mock.calls).toEqual([['income'], ['expense']]);
  });
});
