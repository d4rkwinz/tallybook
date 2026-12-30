import { getCalendars, type Calendar } from 'expo-localization';

import { deviceTimeZone } from './locale';

jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), useLocales: jest.fn() }));

function calendars(...timeZones: (string | null)[]): void {
  const list = timeZones.map((timeZone) => ({ timeZone }) as Calendar);
  jest.mocked(getCalendars).mockReturnValue(list as [Calendar, ...Calendar[]]);
}

describe('deviceTimeZone', () => {
  it('reads the zone of the first device calendar at each call', () => {
    calendars('Asia/Ho_Chi_Minh', 'Europe/Warsaw');
    expect(deviceTimeZone()).toBe('Asia/Ho_Chi_Minh');

    calendars('America/Los_Angeles');
    expect(deviceTimeZone()).toBe('America/Los_Angeles');
  });

  it('gives no zone when the device reports none', () => {
    calendars(null);
    expect(deviceTimeZone()).toBeUndefined();

    jest.mocked(getCalendars).mockReturnValue([] as unknown as [Calendar, ...Calendar[]]);
    expect(deviceTimeZone()).toBeUndefined();
  });
});
