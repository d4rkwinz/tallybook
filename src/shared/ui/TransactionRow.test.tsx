import { act, fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { expectNoControls } from '../../testing/controls';
import { entryCopy } from '../i18n/entryCopy';
import type { Language } from '../rules/language';
import { TransactionRow, type TransactionEntry } from './TransactionRow';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const windowDimensions = jest.requireMock<{ default: jest.Mock }>(
  'react-native/Libraries/Utilities/useWindowDimensions',
).default;

function setFontScale(fontScale: number): void {
  windowDimensions.mockReturnValue({ width: 360, height: 800, scale: 2, fontScale });
}

beforeEach(() => {
  setFontScale(1);
});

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

function entry(kind: TransactionEntry['kind'], category: TransactionEntry['category'], description: string, amount: number) {
  return Object.freeze({ kind, category, description, amount });
}

async function renderRow(item: TransactionEntry, language: Language, onPress?: () => void) {
  return render(<TransactionRow entry={item} language={language} copy={entryCopy[language]} onPress={onPress} />);
}

function row() {
  return screen.getByTestId('transaction-row');
}

describe('TransactionRow', () => {
  it('shows the category name once in place of an empty description and leaves the entry empty', async () => {
    const lunch = entry('expense', 'food', '', 45000);
    await renderRow(lunch, 'vi');
    expect(screen.getAllByText('Ăn uống')).toHaveLength(1);
    expect(lunch.description).toBe('');

    await renderRow(lunch, 'en');
    expect(screen.getAllByText('Food')).toHaveLength(1);
    expect(lunch.description).toBe('');

    await renderRow(entry('expense', 'food', 'Phở', 45000), 'vi');
    expect(screen.getByText('Phở')).toBeOnTheScreen();
    expect(screen.getByText('Ăn uống')).toBeOnTheScreen();
  });

  it('formats signed amounts in each language up to 9,999,999,999', async () => {
    await renderRow(entry('expense', 'food', 'Phở', 45000), 'vi');
    const expense = screen.getByText('\u221245.000 ₫');
    expect(styleOf(expense).color).not.toBe('#12684F');
    expect(styleOf(expense).color).toBe('#162235');
    const unit = screen.getByText('₫');
    expect(styleOf(unit).fontSize as number).toBeLessThan(styleOf(expense).fontSize as number);

    await renderRow(entry('income', 'income', 'Salary', 900000), 'en');
    expect(styleOf(screen.getByText('+900,000 ₫')).color).toBe('#12684F');

    await renderRow(entry('expense', 'shopping', 'Áo', 9999999999), 'vi');
    expect(screen.getByText('\u22129.999.999.999 ₫')).toBeOnTheScreen();
    await renderRow(entry('expense', 'shopping', 'Coat', 9999999999), 'en');
    expect(screen.getByText('\u22129,999,999,999 ₫')).toBeOnTheScreen();

    await expect(renderRow(entry('expense', 'food', 'x', -1), 'vi')).rejects.toThrow(RangeError);
  });

  it('keeps the full amount visible with a long description and stacks it from font scale 1.3', async () => {
    const longText = 'Bữa tối cùng gia đình ở nhà hàng ven sông, có thêm bánh sinh nhật và hoa cho mẹ, tổng cộng hai mươi'.padEnd(100, '!').slice(0, 100);
    expect([...longText.normalize('NFC')]).toHaveLength(100);
    const item = entry('expense', 'food', longText, 9999999999);

    for (const [fontScale, direction] of [
      [1, 'row'],
      [1.15, 'row'],
      [1.29, 'row'],
      [1.3, 'column'],
      [Math.fround(1.3), 'column'],
      [2, 'column'],
    ] as const) {
      setFontScale(fontScale);
      await renderRow(item, 'vi');
      expect(styleOf(row()).flexDirection).toBe(direction);

      const title = screen.getByText(longText);
      expect(title.props.numberOfLines).toBeUndefined();
      expect(styleOf(title).flexShrink).toBe(1);
      if (direction === 'row') {
        expect(styleOf(title.parent as { props: Record<string, unknown> })).toMatchObject({ flex: 1, flexShrink: 1 });
      }
      const amount = screen.getByText('\u22129.999.999.999 ₫');
      expect(amount.props.numberOfLines).toBeUndefined();
      expect(styleOf(amount).flexShrink).toBe(0);

      for (const text of screen.root?.queryAll((node) => node.type === 'Text') ?? []) {
        expect(text.props.numberOfLines).toBeUndefined();
        expect(text.props.adjustsFontSizeToFit).toBeUndefined();
        expect(text.props.ellipsizeMode).toBeUndefined();
      }
    }
  });

  it('is read as one item without repeats and is a button with pressed and focused looks only when it has an action', async () => {
    const names: readonly (readonly [TransactionEntry, Language, string])[] = [
      [entry('expense', 'food', 'Phở', 45000), 'vi', 'Phở, Ăn uống, Chi 45.000 ₫'],
      [entry('expense', 'food', '', 45000), 'vi', 'Ăn uống, Chi 45.000 ₫'],
      [entry('income', 'income', 'Salary', 900000), 'en', 'Salary, Income 900,000 ₫'],
      [entry('income', 'income', '', 900000), 'en', 'Income 900,000 ₫'],
      [entry('expense', 'food', 'Lunch', 45000), 'en', 'Lunch, Food, Expense 45,000 ₫'],
      [entry('income', 'income', 'Lương', 900000), 'vi', 'Lương, Thu nhập, Thu 900.000 ₫'],
      [entry('income', 'income', '', 900000), 'vi', 'Thu nhập, Thu 900.000 ₫'],
      [entry('income', 'income', 'Income', 900000), 'en', 'Income 900,000 ₫'],
      [entry('expense', 'food', 'Expense', 45000), 'en', 'Food, Expense 45,000 ₫'],
      [entry('income', 'income', 'Thu', 900000), 'vi', 'Thu nhập, Thu 900.000 ₫'],
      [entry('expense', 'food', 'Food', 45000), 'en', 'Food, Expense 45,000 ₫'],
    ];
    for (const [item, language, name] of names) {
      await renderRow(item, language);
      expect(row().props.accessibilityLabel).toBe(name);
      expect(row().props.accessible).toBe(true);
    }
    expect(screen.getAllByText('Food')).toHaveLength(1);

    const pho = entry('expense', 'food', 'Phở', 45000);
    await renderRow(pho, 'vi');
    expect(row().props.accessibilityRole).toBeUndefined();
    expect(row().props.role).toBeUndefined();
    expect(row().props.onClick).toBeUndefined();
    expect(screen.queryByRole('button')).toBeNull();
    expectNoControls(screen);
    expect(screen.getByTestId('transaction-row-badge', { includeHiddenElements: true }).props).toMatchObject({
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });

    const onPress = jest.fn();
    await renderRow(pho, 'vi', onPress);
    expect(screen.getByRole('button', { name: 'Phở, Ăn uống, Chi 45.000 ₫' })).toBe(row());
    await userEvent.setup().press(row());
    expect(onPress).toHaveBeenCalledTimes(1);

    expect(JSON.stringify(styleOf(row()).transform ?? [])).not.toContain('scale');
    await fireEvent(row(), 'responderGrant', touchEvent());
    expect(styleOf(row()).transform).toEqual([{ scale: 0.966 }]);
    await fireEvent(row(), 'responderRelease', touchEvent());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 200));
    });
    expect(JSON.stringify(styleOf(row()).transform ?? [])).not.toContain('scale');

    await fireEvent(row(), 'focus');
    expect(styleOf(row())).toMatchObject({ outlineWidth: 2, outlineColor: '#244EDB', outlineOffset: 2 });
    await fireEvent(row(), 'blur');
    expect(styleOf(row()).outlineWidth ?? 0).toBe(0);
  });
});
