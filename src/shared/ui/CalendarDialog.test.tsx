import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, fireEvent, render, screen, within } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import type { Language } from '../rules/language';
import type { LocalDate } from '../rules/localDate';
import { CalendarDialog } from './CalendarDialog';
import { disabledOpacity } from './tokens';

const d = (value: string) => value as LocalDate;

async function show(value: string, latest: string, language: Language = 'vi', onChoose = jest.fn(), onClose = jest.fn()) {
  const view = await render(<CalendarDialog value={d(value)} latest={d(latest)} language={language} onChoose={onChoose} onClose={onClose} />);
  return { view, onChoose, onClose };
}

const gridCells = () => screen.getByTestId('calendar-grid').children as unknown as { props: { testID?: string } }[];
const column = (date: string) => gridCells().findIndex((cell) => cell.props.testID === `calendar-day-${date}`) % 7;
const dayCells = () => screen.queryAllByTestId(/^calendar-day-/);
const cell = (date: string) => screen.getByTestId(`calendar-day-${date}`);
const opacity = (date: string) => StyleSheet.flatten(cell(date).props.style)?.opacity ?? 1;
const month = () => screen.getByTestId('calendar-month');
const next = (language: Language = 'vi') => screen.getByRole('button', { name: language === 'vi' ? 'Tháng sau' : 'Next month' });
const previous = () => screen.getByRole('button', { name: 'Tháng trước' });

describe('CalendarDialog', () => {
  it('places the days of a month in a week grid', async () => {
    await show('2027-05-19', '2027-05-21');
    const row = screen.getByTestId('calendar-weekdays', { includeHiddenElements: true });
    expect(row.props.importantForAccessibility).toBe('no-hide-descendants');
    const weekdays = within(row);
    expect(weekdays.getAllByText(/^(T\d|CN)$/, { includeHiddenElements: true }).map((n) => n.props.children)).toEqual(['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']);
    expect(column('2027-05-01')).toBe(5);
    expect(dayCells()).toHaveLength(31);
    for (const node of dayCells()) {
      expect(node.props.accessibilityRole).toBe('button');
      const style = StyleSheet.flatten(node.props.style);
      expect(style.height).toBe(48);
      expect(style.width).toBe(`${100 / 7}%`);
    }
    // April 2027: 1 April under T5, 30 cells.
    await fireEvent.press(previous());
    expect(month()).toHaveTextContent('Tháng 4, 2027');
    expect(column('2027-04-01')).toBe(3);
    expect(dayCells()).toHaveLength(30);
    // The content sits in a ScrollView.
    const scroll = screen.getByTestId('calendar-scroll');
    expect(within(scroll).getByText('Chọn ngày')).toBeTruthy();
    expect(within(scroll).getByTestId('calendar-grid')).toBeTruthy();
    expect(within(scroll).getByRole('button', { name: 'Hủy' })).toBeTruthy();
    expect(scroll.type).toBe('RCTScrollView');
  });

  it('names each day and disables the days after the latest one', async () => {
    const { onChoose } = await show('2027-05-19', '2027-05-21');
    expect(cell('2027-05-19').props.accessibilityState).toEqual({ disabled: false, selected: true });
    expect(cell('2027-05-21').props.accessibilityState.selected).toBe(false);
    expect(screen.getByRole('button', { name: 'Thứ Bảy, 22 tháng 5, 2027' })).toBe(cell('2027-05-22'));
    expect(cell('2027-05-22')).toBeDisabled();
    expect(cell('2027-05-22').props.accessibilityState.disabled).toBe(true);
    await fireEvent.press(cell('2027-05-22'));
    expect(onChoose).not.toHaveBeenCalled();
    expect(next()).toBeDisabled();
    // The dimmed look of a future day (L4); enabled days have no opacity below 1.
    expect(opacity('2027-05-22')).toBe(disabledOpacity);
    expect(opacity('2027-05-19')).toBe(1);
    expect(opacity('2027-05-21')).toBe(1);
    await act(async () => screen.unmount());
    await show('2027-05-19', '2027-05-21', 'en');
    expect(screen.getByRole('button', { name: 'Saturday, May 22, 2027' })).toBe(cell('2027-05-22'));
    expect(screen.getByRole('button', { name: 'Friday, May 21, 2027' })).toBe(cell('2027-05-21'));
  });

  it('chooses with one tap and closes without a choice', async () => {
    const first = await show('2027-05-19', '2027-05-21');
    await fireEvent.press(cell('2027-05-18'));
    expect(first.onChoose).toHaveBeenCalledTimes(1);
    expect(first.onChoose).toHaveBeenCalledWith('2027-05-18');
    expect(first.onClose).not.toHaveBeenCalled();
    await act(async () => screen.unmount());

    const second = await show('2027-05-19', '2027-05-21');
    await fireEvent.press(screen.getByRole('button', { name: 'Hủy' }));
    expect(second.onClose).toHaveBeenCalledTimes(1);
    expect(second.onChoose).not.toHaveBeenCalled();
    await act(async () => screen.unmount());

    const third = await show('2027-05-19', '2027-05-21');
    const modal = screen.getByTestId('calendar-dialog').parent!.parent!;
    expect(modal.type).toBe('Modal');
    await act(async () => modal.props.onRequestClose());
    expect(third.onClose).toHaveBeenCalledTimes(1);
    expect(third.onChoose).not.toHaveBeenCalled();
  });

  it('opens on the earlier of the value and the latest month', async () => {
    await show('2027-05-01', '2027-04-30');
    expect(month()).toHaveTextContent('Tháng 4, 2027');
    expect(next()).toBeDisabled();
    await act(async () => screen.unmount());

    const { onClose } = await show('2027-05-19', '2027-05-21');
    expect(month()).toHaveTextContent('Tháng 5, 2027');
    await fireEvent.press(previous());
    await fireEvent.press(previous());
    expect(month()).toHaveTextContent('Tháng 3, 2027');
    await fireEvent.press(screen.getByRole('button', { name: 'Hủy' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => screen.unmount());
    await show('2027-05-19', '2027-05-21');
    expect(month()).toHaveTextContent('Tháng 5, 2027');
  });

  it('uses no Date in the calendar kit', () => {
    for (const name of ['CalendarDialog.tsx', 'FieldButton.tsx', 'MonthStepper.tsx']) {
      expect({ name, usesDate: /\bDate\b/.test(readFileSync(join(__dirname, name), 'utf8')) }).toEqual({ name, usesDate: false });
    }
  });
});
