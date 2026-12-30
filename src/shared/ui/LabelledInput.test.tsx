import { createRef } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type TextInput } from 'react-native';

import { LabelledInput, type LabelledInputProps } from './LabelledInput';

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
    expect(styleOf(field()).opacity).toBe(0.38);

    await view.rerender(<LabelledInput label={LABEL} value="" onChangeText={() => {}} testID="amount" emphasis="amount" />);
    expect(styleOf(field()).opacity).toBeUndefined();
    expect(styleOf(field()).fontSize).toBe(32);
  });

  it('shows its value and reports each change of the text', async () => {
    const onChangeText = jest.fn();
    await render(<LabelledInput label={LABEL} value="45000" onChangeText={onChangeText} testID="amount" />);
    expect(field().props.value).toBe('45000');

    await fireEvent.changeText(field(), '46000');
    expect(onChangeText).toHaveBeenCalledTimes(1);
    expect(onChangeText).toHaveBeenCalledWith('46000');
  });

  it('keeps its own name and disabled state over props it does not accept', async () => {
    const refused = {
      readOnly: false,
      'aria-label': 'Other',
      'aria-disabled': false,
      accessibilityState: { disabled: false },
    } as unknown as Partial<LabelledInputProps>;
    await render(<LabelledInput {...refused} label={LABEL} value="" onChangeText={() => {}} testID="amount" disabled />);

    expect(field().props.editable).toBe(false);
    expect(field().props.readOnly).not.toBe(false);
    expect(field().props['aria-label']).not.toBe('Other');
    expect(field().props['aria-disabled']).not.toBe(false);
    expect(field().props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('gives its ref to the field so a form can focus it', async () => {
    const ref = createRef<TextInput>();
    await render(<LabelledInput ref={ref} label={LABEL} value="" onChangeText={() => {}} testID="amount" />);

    const input = ref.current as unknown as { props: Record<string, unknown>; focus: jest.Mock };
    expect(input.props.testID).toBe('amount');
    expect(input.props.accessibilityLabel).toBe(LABEL);
    await act(() => {
      input.focus();
    });
    expect(input.focus).toHaveBeenCalledTimes(1);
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

export function refusedPropsDoNotTypeCheck(): readonly unknown[] {
  const base = { label: LABEL, value: '', onChangeText: () => {} };
  return [
    // @ts-expect-error readOnly would make a disabled field editable
    <LabelledInput {...base} readOnly={false} />,
    // @ts-expect-error aria-label would replace the visible label as the name
    { ...base, 'aria-label': 'Other' } satisfies LabelledInputProps,
    // @ts-expect-error aria-disabled would replace the disabled state
    { ...base, 'aria-disabled': false } satisfies LabelledInputProps,
    // @ts-expect-error accessibilityState is set from disabled
    <LabelledInput {...base} accessibilityState={{ disabled: false }} />,
    // @ts-expect-error placeholderTextColor comes from the tokens
    <LabelledInput {...base} placeholderTextColor="#000000" />,
  ];
}
