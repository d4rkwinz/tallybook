import { localToday } from './clock';

describe('localToday', () => {
  it('reads the date of the machine zone at both ends of a day', () => {
    expect(localToday(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
    expect(localToday(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01');
    expect(localToday(new Date(2027, 4, 21, 12, 0))).toBe('2027-05-21');
  });

  it('reads the date in an explicit zone, never the UTC date', () => {
    const instant = new Date(Date.UTC(2027, 4, 21, 10, 30));

    expect(localToday(instant, 'Pacific/Kiritimati')).toBe('2027-05-22');
    expect(localToday(instant, 'America/Los_Angeles')).toBe('2027-05-21');
    expect(localToday(instant, 'Asia/Ho_Chi_Minh')).toBe('2027-05-21');
    expect(localToday(new Date(Date.UTC(2027, 4, 21, 17, 30)), 'Asia/Ho_Chi_Minh')).toBe('2027-05-22');
    expect(localToday(new Date(Date.UTC(2027, 4, 21, 3, 30)), 'America/Los_Angeles')).toBe('2027-05-20');
  });

  it('falls back to the local getters for an unknown zone', () => {
    expect(localToday(new Date(2027, 4, 21, 23, 30), 'Mars/Olympus_Mons')).toBe('2027-05-21');
    expect(localToday(new Date(2027, 4, 21, 0, 30), 'Mars/Olympus_Mons')).toBe('2027-05-21');
  });

  it('falls back to the local getters when Intl gives no usable date', () => {
    const readings: Intl.DateTimeFormatPart[][] = [
      [],
      [
        { type: 'month', value: '05' },
        { type: 'day', value: '21' },
      ],
      [
        { type: 'year', value: '2027' },
        { type: 'month', value: '13' },
        { type: 'day', value: '21' },
      ],
      [
        { type: 'year', value: '٢٠٢٧' },
        { type: 'month', value: '05' },
        { type: 'day', value: '21' },
      ],
    ];
    const spy = jest.spyOn(Intl, 'DateTimeFormat');
    try {
      for (const parts of readings) {
        spy.mockImplementation(() => ({ formatToParts: () => parts }) as unknown as Intl.DateTimeFormat);
        expect(localToday(new Date(2027, 4, 21, 23, 30), 'Asia/Ho_Chi_Minh')).toBe('2027-05-21');
        expect(localToday(new Date(2027, 4, 21, 0, 30))).toBe('2027-05-21');
      }
    } finally {
      spy.mockRestore();
    }
  });
});
