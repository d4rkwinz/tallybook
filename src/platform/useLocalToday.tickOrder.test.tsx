import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import type { LocalDate } from '../shared/rules/localDate';
import { readToday } from './today';
import { useLocalToday } from './useLocalToday';

jest.mock('./today', () => ({ readToday: jest.fn() }));

const MINUTE = 60_000;

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(Date.UTC(2027, 4, 21, 3, 0, 0));
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('schedules the next minute before it reads today, so a tick whose reading throws does not stop the timer', async () => {
  jest.mocked(readToday).mockReturnValue('2027-05-21' as LocalDate);
  const { result, unmount } = await renderHook(() => useLocalToday());
  expect(result.current).toBe('2027-05-21');

  jest.mocked(readToday).mockImplementationOnce(() => {
    throw new Error('reading failed');
  });
  let tickError: unknown;
  await act(() => {
    try {
      jest.advanceTimersByTime(MINUTE);
    } catch (error) {
      tickError = error;
    }
  });
  expect(String(tickError)).toMatch(/reading failed/);
  expect(result.current).toBe('2027-05-21');

  jest.mocked(readToday).mockReturnValue('2027-05-22' as LocalDate);
  await act(() => {
    jest.advanceTimersByTime(MINUTE);
  });
  expect(result.current).toBe('2027-05-22');
  await unmount();
});
