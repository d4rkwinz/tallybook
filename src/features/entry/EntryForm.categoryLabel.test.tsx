import { fireEvent, render, screen } from '@testing-library/react-native';

import { categoryGroupCopy, entryCopy } from '../../shared/i18n/entryCopy';
import type { Language } from '../../shared/rules/language';
import type { LocalDate } from '../../shared/rules/localDate';
import { EntryForm } from './EntryForm';
import { createDraftStore } from './draftStore';
import type { EntryPort } from './ports';

// The prototype and the approved proposal show the label "Danh mục" / "Category"
// above the category choice (critique M1 of PR 15). The radio group keeps the same
// text as its accessibility name, so TalkBack reads it once, with the group: the
// visible label is hidden from accessibility.

const TODAY = '2027-05-21' as LocalDate;

const port: EntryPort = {
  getState: () => ({ status: 'ready' }),
  subscribe: () => () => undefined,
  retry: async () => undefined,
  repository: {
    createEntry: () => new Promise(() => undefined),
    resolveOperation: () => new Promise(() => undefined),
  },
};

async function renderForm(language: Language) {
  const store = createDraftStore({
    port,
    newOperationId: () => '00000000-0000-4000-8000-000000000001',
    readToday: () => TODAY,
    timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
  });
  store.open();
  await render(<EntryForm store={store} port={port} language={language} today={TODAY} onBack={() => undefined} keyboardOffset={0} />);
}

describe('EntryForm category label', () => {
  it.each(['vi', 'en'] as const)('shows the category label above the choice for an expense and not for an income (%s)', async (language) => {
    await renderForm(language);
    const label = categoryGroupCopy[language];

    // Expense: the label is on the screen, above the radio group that carries the same name.
    const shown = screen.getByText(label, { includeHiddenElements: true });
    expect(shown).toBeOnTheScreen();
    // The group is not one accessible element (CategoryPicker.test.tsx), so it is found by its label.
    expect(screen.getByLabelText(label).props.accessibilityRole).toBe('radiogroup');
    // TalkBack gets the name once, from the group: the visible label is not an element of its own.
    expect(screen.queryByText(label)).toBeNull();
    expect(shown.props.importantForAccessibility).toBe('no-hide-descendants');

    // Income: no category choice and no label.
    await fireEvent.press(screen.getByRole('radio', { name: entryCopy[language].income }));
    expect(screen.queryByText(label, { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByLabelText(label)).toBeNull();
    await screen.unmount();
  });
});
