import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Language } from '../rules/language';
import { CategoryPicker } from './CategoryPicker';

const NAMES: Record<Language, readonly string[]> = {
  vi: ['Ăn uống', 'Mua sắm', 'Di chuyển', 'Sinh hoạt', 'Giải trí', 'Khác'],
  en: ['Food', 'Shopping', 'Transport', 'Household', 'Entertainment', 'Other'],
};
const GROUP: Record<Language, string> = { vi: 'Danh mục', en: 'Category' };
const INCOME: Record<Language, readonly string[]> = { vi: ['Thu nhập', 'Thu'], en: ['Income'] };
const CODES = ['food', 'shopping', 'transport', 'household', 'entertainment', 'other'] as const;

type Node = { props: Record<string, unknown> };

function styleOf(node: Node): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

describe('CategoryPicker', () => {
  it('offers six expense categories in order and checks the chosen one', async () => {
    for (const language of ['vi', 'en'] as const) {
      const onChange = jest.fn();
      const view = await render(<CategoryPicker language={language} value="household" onChange={onChange} />);

      // The group is not one accessible element (that would merge the radios on
      // Android), so it is found by its label and its role is read from it.
      const group = screen.getByLabelText(GROUP[language]);
      expect(group.props.accessibilityRole).toBe('radiogroup');
      expect(group.props.accessible).not.toBe(true);
      const options = screen.getAllByRole('radio');
      expect(options.map((option) => option.props.accessibilityLabel)).toEqual(NAMES[language]);
      for (const name of INCOME[language]) {
        expect(screen.queryByRole('radio', { name })).toBeNull();
      }

      // Only the chosen option is checked.
      options.forEach((option, index) => {
        expect(option.props.accessibilityState).toMatchObject({ checked: CODES[index] === 'household', disabled: false });
        const style = styleOf(option);
        expect(style.minHeight as number).toBeGreaterThanOrEqual(48);
        expect(style.minWidth as number).toBeGreaterThanOrEqual(48);
      });

      // The chosen option looks chosen without TalkBack: a check mark, not only a
      // colour, and a border that the other options do not have.
      for (const code of CODES) {
        const mark = screen.queryByTestId(`category-picker-${code}-check`, { includeHiddenElements: true });
        if (code === 'household') {
          expect(mark).not.toBeNull();
          expect(mark?.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
        } else {
          expect(mark).toBeNull();
        }
      }
      const chosenBorder = styleOf(options[3]).borderColor;
      expect(chosenBorder).not.toBe('transparent');
      expect(chosenBorder).not.toEqual(styleOf(options[0]).borderColor);

      // Each badge fill is hidden from accessibility.
      for (const code of CODES) {
        const badge = screen.getByTestId(`category-picker-${code}-badge`, { includeHiddenElements: true });
        expect(badge.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
        expect(styleOf(badge).backgroundColor).toEqual(expect.any(String));
      }

      // One press calls the handler once with its code.
      await fireEvent.press(screen.getByRole('radio', { name: NAMES[language][1] }));
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange).toHaveBeenCalledWith('shopping');

      // The focused option shows the focus outline, and loses it on blur.
      const food = () => screen.getByRole('radio', { name: NAMES[language][0] });
      expect(styleOf(food()).outlineWidth).toBeUndefined();
      await fireEvent(food(), 'focus');
      expect(styleOf(food())).toMatchObject({ outlineColor: '#244EDB', outlineWidth: 2, outlineOffset: 2, outlineStyle: 'solid' });
      await fireEvent(food(), 'blur');
      expect(styleOf(food()).outlineWidth).toBeUndefined();
      await view.unmount();

      // Disabled: presses are ignored and every option reports disabled.
      const ignored = jest.fn();
      const disabled = await render(<CategoryPicker language={language} value={null} onChange={ignored} disabled />);
      const locked = screen.getAllByRole('radio');
      expect(locked).toHaveLength(6);
      for (const option of locked) {
        expect(option.props.accessibilityState).toMatchObject({ checked: false, disabled: true });
      }
      await fireEvent.press(screen.getByRole('radio', { name: NAMES[language][0] }));
      expect(ignored).not.toHaveBeenCalled();
      await disabled.unmount();
    }
  });
});
