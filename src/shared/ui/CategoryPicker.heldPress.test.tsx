import { render, screen } from '@testing-library/react-native';

import { holdPress } from '../../testing/heldPress';
import { CategoryPicker, type ExpenseCategory } from './CategoryPicker';

const transport = () => screen.getByTestId('category-picker-transport');

function picker(onChange: (category: ExpenseCategory) => void, disabled: boolean) {
  return <CategoryPicker language="vi" value="food" onChange={onChange} disabled={disabled} />;
}

describe('CategoryPicker, a press already down when it locks', () => {
  it('calls nothing on release once disabled, and still calls onChange for a press that stays unlocked', async () => {
    const onChange = jest.fn<void, [ExpenseCategory]>();
    const view = await render(picker(onChange, false));

    // The probe works: down and up on an unlocked option calls onChange once.
    const release = await holdPress(transport);
    await release();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith('transport');

    // Down while unlocked, the picker locks (a save starts), then up: nothing is called.
    const lateRelease = await holdPress(transport);
    await view.rerender(picker(onChange, true));
    await lateRelease();
    expect(onChange).toHaveBeenCalledTimes(1);

    // Unlocked again: the next press works.
    await view.rerender(picker(onChange, false));
    const again = await holdPress(transport);
    await again();
    expect(onChange).toHaveBeenCalledTimes(2);
  });
});
