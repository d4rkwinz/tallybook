import { currentLocalMonth } from './clock';

describe('currentLocalMonth', () => {
  it('reads the month from local time at both ends of a month', () => {
    expect(currentLocalMonth(new Date(2026, 11, 31, 23, 59))).toEqual({ year: 2026, month: 12 });
    expect(currentLocalMonth(new Date(2027, 0, 1, 0, 1))).toEqual({ year: 2027, month: 1 });
    expect(currentLocalMonth(new Date(2027, 4, 21, 12, 0))).toEqual({ year: 2027, month: 5 });
  });
});
