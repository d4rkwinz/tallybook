import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { LabelledInput } from './LabelledInput';

const LABEL = 'Số tiền (₫)';
const ERROR = 'Chỉ nhập số tiền bằng đồng.';

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function field() {
  return screen.getByLabelText(LABEL);
}

describe('LabelledInput', () => {
  it('labels the field and shows its focused, error and disabled states', async () => {
    const view = await render(<LabelledInput label={LABEL} value="" onChangeText={() => {}} error={ERROR} testID="amount" />);

    expect(field()).toBeOnTheScreen();
    expect(screen.getByText(LABEL)).toBeOnTheScreen();
    expect(styleOf(field())).toMatchObject({ backgroundColor: '#F1F5FB', borderRadius: 15, padding: 14, fontSize: 16 });
    expect(styleOf(screen.getByText(ERROR)).color).toBe('#B42332');
    expect(field().props.accessibilityHint).toBe(ERROR);

    await view.rerender(<LabelledInput label={LABEL} value="" onChangeText={() => {}} testID="amount" />);
    expect(screen.queryByText(ERROR)).toBeNull();
    expect(screen.getByTestId('amount-message').props.children).toBe('');
    expect(field().props.accessibilityHint).toBeUndefined();

    expect(styleOf(field()).borderColor).not.toBe('#244EDB');
    await fireEvent(field(), 'focus');
    expect(styleOf(field()).borderColor).toBe('#244EDB');
    expect(styleOf(field()).borderWidth).toBe(2);
    await fireEvent(field(), 'blur');
    expect(styleOf(field()).borderColor).not.toBe('#244EDB');

    await view.rerender(<LabelledInput label={LABEL} value="" onChangeText={() => {}} testID="amount" disabled />);
    expect(field().props.editable).toBe(false);
    expect(field().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('keeps the live region mounted and changes only its message', async () => {
    const view = await render(<LabelledInput label={LABEL} value="" onChangeText={() => {}} testID="amount" />);
    const before = screen.getByTestId('amount-message');
    expect(before.props.accessibilityLiveRegion).toBe('polite');
    expect(before.props.children).toBe('');

    await view.rerender(<LabelledInput label={LABEL} value="" onChangeText={() => {}} error={ERROR} testID="amount" />);
    const after = screen.getByTestId('amount-message');
    expect(after).toBe(before);
    expect(after.props.accessibilityLiveRegion).toBe('polite');
    expect(after.props.children).toBe(ERROR);
  });
});
