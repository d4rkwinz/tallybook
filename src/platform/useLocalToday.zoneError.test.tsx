import { act, renderHook } from '@testing-library/react-native';
import { AppState } from 'react-native';

import { deviceTimeZone } from './locale';
import { useLocalToday } from './useLocalToday';

jest.mock('./locale', () => ({ deviceTimeZone: jest.fn() }));

const DAY = 24 * 60 * 60 * 1000;

async function advanceOneMinute(): Promise<void> {
  await act(() => {
    jest.advanceTimersByTime(60_000);
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(deviceTimeZone).mockReturnValue('Asia/Ho_Chi_Minh');
  jest.spyOn(AppState, 'addEventListener').mockImplementation(() => ({ remove: jest.fn() }));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useLocalToday with a failing zone source', () => {
  it('a minute tick whose zone reading throws resolves and the next tick publishes the new date', async () => {
    // 12:00:10 in Ho Chi Minh City on 21 May 2027.
    jest.setSystemTime(Date.UTC(2027, 4, 21, 5, 0, 10));
    const { result, unmount } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2027-05-21');

    jest.mocked(deviceTimeZone).mockImplementationOnce(() => {
      throw new Error('zone read failed');
    });
    await expect(advanceOneMinute()).resolves.toBeUndefined();
    expect(jest.getTimerCount()).toBeGreaterThan(0);

    jest.setSystemTime(Date.now() + 2 * DAY);
    await advanceOneMinute();
    expect(result.current).toBe('2027-05-23');

    await unmount();
  });
});
