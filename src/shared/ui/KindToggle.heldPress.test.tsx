import { render, screen } from '@testing-library/react-native';

import { holdPress } from '../../testing/heldPress';
import { KindToggle } from './KindToggle';

type Kind = 'expense' | 'income';

const OPTIONS = [
  { value: 'expense', label: 'Đã chi' },
  { value: 'income', label: 'Đã thu' },
] as const;

const income = () => screen.getByRole('radio', { name: 'Đã thu' });

function toggle(onChange: (kind: Kind) => void, disabled: boolean) {
  return <KindToggle<Kind> options={OPTIONS} value="expense" onChange={onChange} surface="light" label="Loại" disabled={disabled} />;
}

describe('KindToggle, a press already down when it locks', () => {
  it('calls nothing on release once disabled, and still calls onChange for a press that stays unlocked', async () => {
    const onChange = jest.fn<void, [Kind]>();
    const view = await render(toggle(onChange, false));

    // The probe works: down and up on an unlocked option calls onChange once.
    const release = await holdPress(income);
    await release();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('income');

    // Down while unlocked, the toggle locks (a save starts), then up: nothing is called.
    const lateRelease = await holdPress(income);
    await view.rerender(toggle(onChange, true));
    await lateRelease();
    expect(onChange).toHaveBeenCalledTimes(1);

    // Unlocked again: the next press works.
    await view.rerender(toggle(onChange, false));
    const again = await holdPress(income);
    await again();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
