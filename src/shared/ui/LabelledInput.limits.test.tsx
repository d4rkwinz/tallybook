import { render, screen } from '@testing-library/react-native';

import { LabelledInput, type LabelledInputProps } from './LabelledInput';

const LABEL = 'Số tiền (₫)';

describe('LabelledInput limits', () => {
  it('refuses maxLength and the font-scale props', async () => {
    const onChangeText = jest.fn();
    // @ts-expect-error allowFontScaling is not a prop of LabelledInput
    await render(<LabelledInput label={LABEL} value="" onChangeText={onChangeText} allowFontScaling={false} />);
    // @ts-expect-error maxFontSizeMultiplier is not a prop of LabelledInput
    await render(<LabelledInput label={LABEL} value="" onChangeText={onChangeText} maxFontSizeMultiplier={1} />);
    // @ts-expect-error maxLength is not a prop of LabelledInput
    await render(<LabelledInput label={LABEL} value="" onChangeText={onChangeText} maxLength={13} />);
  });

  it('drops the refused props that an untyped object brings in at run time', async () => {
    const untyped = { allowFontScaling: false, maxFontSizeMultiplier: 1, maxLength: 13, placeholder: '45000' } as unknown as Partial<LabelledInputProps>;
    await render(<LabelledInput {...untyped} label={LABEL} value="" onChangeText={() => {}} testID="amount" />);

    const field = screen.getByTestId('amount');
    expect(field.props).not.toHaveProperty('allowFontScaling');
    expect(field.props).not.toHaveProperty('maxFontSizeMultiplier');
    expect(field.props).not.toHaveProperty('maxLength');
    // An allowed prop still reaches the field.
    expect(field.props.placeholder).toBe('45000');
  });
});
