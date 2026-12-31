import { fireEvent, render, screen } from '@testing-library/react-native';

import { entryFormCopy } from '../../shared/i18n/entryFormCopy';
import type { LocalDate } from '../../shared/rules/localDate';
import { holdPress } from '../../testing/heldPress';
import { EntryForm } from './EntryForm';
import { createDraftStore } from './draftStore';
import type { EntryCommand, EntryPort } from './ports';

const TODAY = '2027-05-21' as LocalDate;
const copy = entryFormCopy.vi;

/**
 * Button checks `disabled` only when a touch starts (Pressability), so a finger that
 * was already down on Save when the form locked still reaches onPress on release.
 * The store's phase table refuses that save; this test proves it through the form.
 */
describe('EntryForm, a press already down on Save when the form locks', () => {
  it('starts no second save on release while the first one runs, and the kind toggle keeps its value', async () => {
    const creates: EntryCommand[] = [];
    const port: EntryPort = {
      getState: () => ({ status: 'ready' }),
      subscribe: () => () => undefined,
      retry: async () => undefined,
      repository: {
        createEntry: (command) => {
          creates.push(command);
          return new Promise(() => undefined);
        },
        resolveOperation: () => new Promise(() => undefined),
      },
    };
    const store = createDraftStore({
      port,
      newOperationId: () => '00000000-0000-4000-8000-000000000001',
      readToday: () => TODAY,
      timers: { setTimeout: () => ({}), clearTimeout: () => undefined },
    });
    store.open();
    await render(<EntryForm store={store} port={port} language="vi" today={TODAY} onBack={() => undefined} keyboardOffset={0} />);
    await fireEvent.changeText(screen.getByLabelText(copy.amountLabel), '45000');

    const save = () => screen.getByRole('button', { name: copy.save });
    const income = () => screen.getByRole('radio', { name: 'Thu' });
    const saveRelease = await holdPress(save);
    const kindRelease = await holdPress(income);

    // Another press saves first (a second finger, or the same tap seen twice): the form locks.
    await fireEvent.press(save());
    expect(creates).toHaveLength(1);
    expect(store.getState().phase).toBe('saving');
    expect(save()).toBeDisabled();

    // The fingers that were down lift now: nothing more is sent and the draft keeps its kind.
    await saveRelease();
    await kindRelease();
    expect(creates).toHaveLength(1);
    expect(store.getState().phase).toBe('saving');
    expect(store.getState().fields.kind).toBe('expense');
    await screen.unmount();
  });
});
