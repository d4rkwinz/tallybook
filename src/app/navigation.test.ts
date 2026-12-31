import type { LocalDate, LocalMonth } from '../shared/rules/localDate';
import {
  INITIAL_NAVIGATION,
  followCurrentMonth,
  pastOrNull,
  showNextMonth,
  showOutcome,
  showPreviousMonth,
  shownMonth,
  type Navigation,
} from './navigation';

const m = (text: string) => text as LocalMonth;
const at = (ledgerMonth: string | null, notice: Navigation['notice'] = null): Navigation => ({
  ...INITIAL_NAVIGATION,
  ledgerMonth: ledgerMonth === null ? null : m(ledgerMonth),
  notice,
});

describe('navigation', () => {
  it('keeps a month only when it is before the current one', () => {
    expect(pastOrNull(m('2027-04'), m('2027-05'))).toBe('2027-04');
    expect(pastOrNull(m('2026-12'), m('2027-01'))).toBe('2026-12');
    expect(pastOrNull(m('2027-01'), m('2026-12'))).toBeNull();
    expect(pastOrNull(m('2027-05'), m('2027-05'))).toBeNull();
    expect(pastOrNull(m('2027-06'), m('2027-05'))).toBeNull();
    expect(pastOrNull(null, m('2027-05'))).toBeNull();
    expect(pastOrNull(m('0001-01'), m('0001-02'))).toBe('0001-01');
  });

  it('shows the held month only while it is past', () => {
    expect(shownMonth(at(null), m('2027-05'))).toBe('2027-05');
    expect(shownMonth(at('2027-04'), m('2027-05'))).toBe('2027-04');
    expect(shownMonth(at('2027-05'), m('2027-05'))).toBe('2027-05');
    expect(shownMonth(at('2027-06'), m('2027-05'))).toBe('2027-05');
  });

  it('steps back by one month and clears the notice', () => {
    expect(showPreviousMonth(at(null, 'saved'), m('2027-01'))).toEqual(at('2026-12'));
    expect(showPreviousMonth(at('2027-04'), m('2027-05'))).toEqual(at('2027-03'));
  });

  it('keeps the first month on two steps back from 0001-02, without throwing', () => {
    const current = m('0001-02');
    const once = showPreviousMonth(at(null), current);
    expect(once.ledgerMonth).toBe('0001-01');
    // A second press in the same act, before ‹ is rendered disabled.
    let twice: Navigation | undefined;
    expect(() => {
      twice = showPreviousMonth(once, current);
    }).not.toThrow();
    expect(twice).toBe(once);
  });

  it('steps forward to the current month and stops there', () => {
    expect(showNextMonth(at('2026-12', 'saved'), m('2027-02'))).toEqual(at('2027-01'));
    expect(showNextMonth(at('2027-01'), m('2027-02'))).toEqual(at(null));
    const current = at(null, 'saved');
    expect(showNextMonth(current, m('2027-02'))).toBe(current);
    const held = at('2027-02', 'saved');
    expect(showNextMonth(held, m('2027-02'))).toBe(held);
  });

  it('lets go of a held month only when it is after the current one', () => {
    expect(followCurrentMonth(at('2027-04'), m('2027-03'))).toEqual(at(null));
    const same = at('2027-04');
    expect(followCurrentMonth(same, m('2027-04'))).toBe(same);
    const past = at('2027-04');
    expect(followCurrentMonth(past, m('2027-05'))).toBe(past);
    const none = at(null);
    expect(followCurrentMonth(none, m('2027-05'))).toBe(none);
  });

  it('clears the notice when it lets go of a held month, and only then', () => {
    expect(followCurrentMonth(at('2027-05', 'saved'), m('2027-04'))).toEqual(at(null));
    const same = at('2027-05', 'saved');
    expect(followCurrentMonth(same, m('2027-05'))).toBe(same);
    const past = at('2027-03', 'saved');
    expect(followCurrentMonth(past, m('2027-04'))).toBe(past);
    const none = at(null, 'saved');
    expect(followCurrentMonth(none, m('2027-04'))).toBe(none);
  });

  it('holds the month of an outcome only when it is before the month of today', () => {
    const outcome = (month: string) => ({ month: m(month), kind: 'expense' as const, notice: 'saved' as const, operationId: 'op' });
    const today = '2027-05-21' as LocalDate;
    expect(showOutcome(at('2027-03'), outcome('2027-05'), today).ledgerMonth).toBeNull();
    expect(showOutcome(at(null), outcome('2027-04'), today).ledgerMonth).toBe('2027-04');
    expect(showOutcome(at(null), outcome('2027-04'), today).notice).toBe('saved');
  });
});
