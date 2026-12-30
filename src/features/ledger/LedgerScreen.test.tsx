import { render, screen } from '@testing-library/react-native';

import type { Language } from '../../shared/rules/language';
import { strings } from '../../shared/i18n/strings';
import { LedgerScreen } from './LedgerScreen';

const otherLanguage: Record<Language, Language> = { vi: 'en', en: 'vi' };

function renderedText(): string {
  return JSON.stringify(screen.toJSON());
}

describe('LedgerScreen', () => {
  it('shows the Vietnamese empty Ledger', async () => {
    await render(<LedgerScreen strings={strings.vi} monthLabel="Tháng 12, 2026" />);

    expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();
    expect(screen.getByText('Đã chi')).toBeOnTheScreen();
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
  });

  it('shows the English empty Ledger', async () => {
    await render(<LedgerScreen strings={strings.en} monthLabel="December 2026" />);

    expect(screen.getByText('December 2026')).toBeOnTheScreen();
    expect(screen.getByText('Spent')).toBeOnTheScreen();
    expect(screen.getByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('No transactions.')).toBeOnTheScreen();
  });

  it.each<Language>(['vi', 'en'])('shows no %s-foreign text', async (language) => {
    await render(<LedgerScreen strings={strings[language]} monthLabel="12/2026" />);

    const text = renderedText();
    for (const foreign of Object.values(strings[otherLanguage[language]])) {
      expect(text).not.toContain(foreign);
    }
  });

  it('renders no button, link or text input', async () => {
    await render(<LedgerScreen strings={strings.vi} monthLabel="Tháng 12, 2026" />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.root?.queryAll((node) => node.type === 'TextInput') ?? []).toHaveLength(0);
  });

  it('hides the decorative mark from accessibility', async () => {
    await render(<LedgerScreen strings={strings.en} monthLabel="December 2026" />);

    expect(screen.queryByTestId('ledger-mark')).toBeNull();
    const mark = screen.getByTestId('ledger-mark', { includeHiddenElements: true });
    expect(mark.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(mark.props.accessibilityElementsHidden).toBe(true);
  });
});
