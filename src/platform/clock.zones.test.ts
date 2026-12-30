import { localToday } from './clock';

const EXPECTED_OFFSETS: Readonly<Record<string, readonly [january: number, july: number]>> = {
  'Asia/Ho_Chi_Minh': [-420, -420],
  'America/Los_Angeles': [480, 420],
  'Pacific/Kiritimati': [-840, -840],
};

const expectedZone = process.env.EXPECTED_TZ ?? '';

const localTimes: readonly [label: string, at: Date, expected: string][] = [
  ['00:30 on 21 May 2027', new Date(2027, 4, 21, 0, 30), '2027-05-21'],
  ['23:30 on 21 May 2027', new Date(2027, 4, 21, 23, 30), '2027-05-21'],
  ['00:30 on 15 January 2027', new Date(2027, 0, 15, 0, 30), '2027-01-15'],
  ['23:30 on 15 January 2027', new Date(2027, 0, 15, 23, 30), '2027-01-15'],
];

describe(`localToday in ${expectedZone || 'an unnamed zone'}`, () => {
  it('runs in the zone it expects, by its January and July offsets', () => {
    expect(Object.keys(EXPECTED_OFFSETS)).toContain(expectedZone);
    const offsets = [new Date(2027, 0, 15).getTimezoneOffset(), new Date(2027, 6, 15).getTimezoneOffset()];
    expect(offsets).toEqual(EXPECTED_OFFSETS[expectedZone]);
  });

  it('reads the local date at 00:30 and 23:30 with the zone argument', () => {
    expect(localTimes.map(([label, at]) => [label, localToday(at, expectedZone)])).toEqual(
      localTimes.map(([label, , expected]) => [label, expected]),
    );
  });

  it('reads the local date at 00:30 and 23:30 without a zone argument', () => {
    expect(localTimes.map(([label, at]) => [label, localToday(at)])).toEqual(
      localTimes.map(([label, , expected]) => [label, expected]),
    );
  });

  it('falls back to the local date at 00:30 and 23:30 for an unknown zone', () => {
    expect(localTimes.map(([label, at]) => [label, localToday(at, 'Mars/Olympus_Mons')])).toEqual(
      localTimes.map(([label, , expected]) => [label, expected]),
    );
  });
});
