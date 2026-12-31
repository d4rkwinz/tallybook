import { screen } from '@testing-library/react-native';

import type { Language } from '../../shared/rules/language';
import { strings } from '../../shared/i18n/strings';
import { day, fakePort, monthKey, monthOf, renderLedger } from './testing/fakePort';

const otherLanguage: Record<Language, Language> = { vi: 'en', en: 'vi' };

// The empty Ledger of December 2026 on a ready port, after its snapshot.
async function renderEmptyLedger(language: Language) {
  const fake = fakePort({ data: () => monthOf([]) });
  await renderLedger({ port: fake.port, language, month: monthKey('2026-12'), today: day('2026-12-15') });
  await screen.findByText('0 ₫');
}

function renderedText(): string {
  // The list's host node carries its header and empty elements as props; the
  // rendered children hold the same text, so those props are skipped.
  return JSON.stringify(screen.toJSON(), (key, value) =>
    key === 'ListHeaderComponent' || key === 'ListEmptyComponent' ? undefined : value,
  );
}

describe('LedgerScreen', () => {
  it.each<Language>(['vi', 'en'])('shows no %s-foreign text', async (language) => {
    await renderEmptyLedger(language);

    const text = renderedText();
    for (const foreign of Object.values(strings[otherLanguage[language]])) {
      expect(text).not.toContain(foreign);
    }
  });

  it('hides the decorative mark from accessibility', async () => {
    await renderEmptyLedger('en');

    expect(screen.queryByTestId('ledger-mark')).toBeNull();
    const mark = screen.getByTestId('ledger-mark', { includeHiddenElements: true });
    expect(mark.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(mark.props.accessibilityElementsHidden).toBe(true);
  });
});
