import { localToday } from './clock';
import { deviceTimeZone } from './locale';
import { readToday } from './today';

jest.mock('./locale', () => ({ deviceTimeZone: jest.fn() }));

beforeEach(() => {
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
  jest.mocked(deviceTimeZone).mockReset();
});

describe('readToday', () => {
  it('reads today again with the device zone at each call', () => {
    jest.setSystemTime(Date.UTC(2027, 4, 21, 13, 0, 0));
    jest.mocked(deviceTimeZone).mockReturnValueOnce('Asia/Ho_Chi_Minh').mockReturnValueOnce('Pacific/Kiritimati');

    expect(readToday()).toBe('2027-05-21');
    expect(readToday()).toBe('2027-05-22');
    expect(deviceTimeZone).toHaveBeenCalledTimes(2);
  });

  it('counts a failing zone reading as no zone', () => {
    jest.setSystemTime(Date.UTC(2027, 4, 21, 13, 0, 0));
    jest.mocked(deviceTimeZone).mockImplementation(() => {
      throw new Error('zone read failed');
    });

    let today: string | undefined;
    expect(() => {
      today = readToday();
    }).not.toThrow();
    expect(today).toBe(localToday(new Date()));
  });
});
