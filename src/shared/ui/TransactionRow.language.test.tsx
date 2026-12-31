import { render, screen } from '@testing-library/react-native';

import { TransactionRow, type TransactionEntry } from './TransactionRow';

function entry(description: string): TransactionEntry {
  return Object.freeze({ kind: 'expense', category: 'food', description, amount: 45000 });
}

describe('TransactionRow language', () => {
  it('reads its copy from the language', async () => {
    await render(<TransactionRow entry={entry('Phở')} language="en" />);
    expect(screen.getByText('Phở')).toBeOnTheScreen();
    expect(screen.getByText('Food')).toBeOnTheScreen();
    expect(screen.getByTestId('transaction-row').props.accessibilityLabel).toBe('Phở, Food, Expense 45,000 ₫');

    await render(<TransactionRow entry={entry('Phở')} language="vi" />);
    expect(screen.getByText('Ăn uống')).toBeOnTheScreen();
    expect(screen.getByTestId('transaction-row').props.accessibilityLabel).toBe('Phở, Ăn uống, Chi 45.000 ₫');

    // The row takes no copy prop: the language alone chooses the copy.
    // @ts-expect-error copy is not a prop of TransactionRow
    const withCopy = <TransactionRow entry={entry('Phở')} language="en" copy={{}} />;
    expect(withCopy.props.language).toBe('en');
  });

  it('treats a note of spaces as empty in the title and the name', async () => {
    for (const blank of ['   ', '\t', '\u00a0', '\u3000']) {
      const item = entry(blank);
      await render(<TransactionRow entry={item} language="vi" />);
      expect(screen.getAllByText('Ăn uống')).toHaveLength(1);
      expect(screen.getByTestId('transaction-row').props.accessibilityLabel).toBe('Ăn uống, Chi 45.000 ₫');
      expect(item.description).toBe(blank);

      await render(<TransactionRow entry={item} language="en" />);
      expect(screen.getAllByText('Food')).toHaveLength(1);
      expect(screen.getByTestId('transaction-row').props.accessibilityLabel).toBe('Food, Expense 45,000 ₫');
      expect(item.description).toBe(blank);
    }
  });
});
