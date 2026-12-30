import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import type { LocalDate } from '../shared/rules/localDate';
import { readToday } from './today';
import { useLocalToday } from './useLocalToday';

jest.mock('./today', () => ({ readToday: jest.fn() }));
jest.mock('./clock', () => ({
  localToday: jest.fn(() => {
    throw new Error('the hook called localToday directly');
  }),
}));
jest.mock('./locale', () => ({
  deviceTimeZone: jest.fn(() => {
    throw new Error('the hook called deviceTimeZone directly');
  }),
}));

let appStateListeners: ((state: AppStateStatus) => void)[];

function today(value: string): void {
  jest.mocked(readToday).mockReturnValue(value as LocalDate);
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(Date.UTC(2027, 4, 21, 5, 0, 10));
  appStateListeners = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') {
      appStateListeners.push(listener as (state: AppStateStatus) => void);
    }
    return { remove: jest.fn() };
  });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('useLocalToday source', () => {
  it('reads today only through readToday at mount, foreground and each minute tick', async () => {
    today('2031-03-04');
    const { result, unmount } = await renderHook(() => useLocalToday());
    expect(result.current).toBe('2031-03-04');

    today('2031-03-05');
    await act(() => {
      for (const listener of appStateListeners) {
        listener('active');
      }
    });
    expect(result.current).toBe('2031-03-05');

    today('2031-03-06');
    await act(() => {
      jest.advanceTimersByTime(60_000);
    });
    expect(result.current).toBe('2031-03-06');

    await unmount();
  });
});
