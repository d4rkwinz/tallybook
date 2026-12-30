import { localToday } from './clock';

type Reading = { date: string } | 'rejects-zone' | 'unusable';

const DEFAULT_ZONE = '(default zone of Intl)';

// 12:00 local time on 21 May 2027: the Date getters give 2027-05-21 in every machine zone.
const NOW = new Date(2027, 4, 21, 12, 0);

function parts(date: string): Intl.DateTimeFormatPart[] {
  const [year, month, day] = date.split('-');
  return [
    { type: 'year', value: year },
    { type: 'literal', value: '-' },
    { type: 'month', value: month },
    { type: 'literal', value: '-' },
    { type: 'day', value: day },
  ];
}

function readWith(readings: Record<string, Reading>, zone?: string): { today: string; tried: string[] } {
  const tried: string[] = [];
  const spy = jest.spyOn(Intl, 'DateTimeFormat');
  spy.mockImplementation((_locale, options) => {
    const key = options?.timeZone ?? DEFAULT_ZONE;
    tried.push(key);
    const reading = readings[key];
    if (reading === 'rejects-zone') {
      throw new RangeError(`Invalid time zone specified: ${key}`);
    }
    const formatted = reading === 'unusable' || reading === undefined ? [] : parts(reading.date);
    return { formatToParts: () => formatted } as unknown as Intl.DateTimeFormat;
  });
  try {
    return { today: localToday(NOW, zone), tried };
  } finally {
    spy.mockRestore();
  }
}

describe('localToday sources', () => {
  it('tries the given zone, then the default zone of Intl, then the Date getters', () => {
    expect(readWith({ 'Zone/Good': { date: '2027-05-20' }, [DEFAULT_ZONE]: { date: '2027-05-22' } }, 'Zone/Good')).toEqual({
      today: '2027-05-20',
      tried: ['Zone/Good'],
    });

    expect(readWith({ 'Zone/Bad': 'rejects-zone', [DEFAULT_ZONE]: { date: '2027-05-22' } }, 'Zone/Bad')).toEqual({
      today: '2027-05-22',
      tried: ['Zone/Bad', DEFAULT_ZONE],
    });

    expect(readWith({ 'Zone/Empty': 'unusable', [DEFAULT_ZONE]: { date: '2027-05-22' } }, 'Zone/Empty')).toEqual({
      today: '2027-05-22',
      tried: ['Zone/Empty', DEFAULT_ZONE],
    });

    expect(readWith({ 'Zone/Bad': 'rejects-zone', [DEFAULT_ZONE]: 'unusable' }, 'Zone/Bad')).toEqual({
      today: '2027-05-21',
      tried: ['Zone/Bad', DEFAULT_ZONE],
    });

    expect(readWith({ [DEFAULT_ZONE]: { date: '2027-05-22' } })).toEqual({
      today: '2027-05-22',
      tried: [DEFAULT_ZONE],
    });

    expect(readWith({ [DEFAULT_ZONE]: 'unusable' })).toEqual({
      today: '2027-05-21',
      tried: [DEFAULT_ZONE],
    });
  });
});
