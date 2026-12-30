import { currentLocalMonth } from './clock';

describe('currentLocalMonth', () => {
  it('reads the month from local time at both ends of a month', () => {
    expect(currentLocalMonth(new Date(2026, 11, 31, 23, 59))).toBe('2026-12');
    expect(currentLocalMonth(new Date(2027, 0, 1, 0, 1))).toBe('2027-01');
    expect(currentLocalMonth(new Date(2027, 4, 21, 12, 0))).toBe('2027-05');
  });
});
