import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet, type Text } from 'react-native';

import { FieldButton } from './FieldButton';

const TEXT = 'Ngày: Hôm nay, 21 tháng 5';
const MESSAGE = 'Ngày này chưa tới. Hãy chọn ngày khác.';

describe('FieldButton', () => {
  it('shows one text that is also its name', async () => {
    const onPress = jest.fn();
    await render(<FieldButton text={TEXT} onPress={onPress} testID="entry-date" />);
    expect(screen.getAllByText(TEXT)).toHaveLength(1);
    const button = screen.getByRole('button', { name: TEXT });
    expect(button).toBe(screen.getByText(TEXT));
    expect(button.props.accessibilityLabel).toBe(TEXT);
    expect(StyleSheet.flatten(button.props.style).minHeight).toBeGreaterThanOrEqual(48);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('ignores presses when disabled', async () => {
    const onPress = jest.fn();
    await render(<FieldButton text={TEXT} onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: TEXT });
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(button).toBeDisabled();
    expect(button.props.accessibilityState).toEqual({ disabled: true });
  });

  it('keeps its error region mounted', async () => {
    const view = await render(<FieldButton text={TEXT} onPress={() => undefined} testID="entry-date" />);
    const region = screen.getByTestId('entry-date-message');
    expect(region.props.accessibilityLiveRegion).toBe('polite');
    expect(region).toHaveTextContent('');
    await view.rerender(<FieldButton text={TEXT} onPress={() => undefined} testID="entry-date" error={MESSAGE} />);
    expect(screen.getByTestId('entry-date-message')).toBe(region);
    expect(region).toHaveTextContent(MESSAGE);
  });

  it('forwards its ref to the pressable node', async () => {
    const ref = createRef<Text>();
    await render(<FieldButton ref={ref} text={TEXT} onPress={() => undefined} testID="entry-date" />);
    expect(ref.current).not.toBeNull();
    const node = ref.current as unknown as { props: { accessibilityRole?: string; testID?: string } };
    expect(node.props.accessibilityRole).toBe('button');
    expect(node.props.testID).toBe('entry-date');
  });
});
