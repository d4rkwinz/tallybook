import { render, screen } from '@testing-library/react-native';
import { getCalendars, useLocales, type Locale } from 'expo-localization';

import App from './App';

jest.mock('expo-localization', () => ({ getCalendars: jest.fn(), useLocales: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useLocales).mockReturnValue([{ languageCode: 'vi' } as Locale]);
  jest.mocked(getCalendars).mockImplementation(() => {
    throw new Error('calendar read failed');
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe('App with a failing zone source', () => {
  it('opens the Ledger when the zone reading fails on the first render', async () => {
    // Mid-month at noon UTC, so every zone gives December 2026.
    jest.setSystemTime(Date.UTC(2026, 11, 15, 12, 0, 0));

    const view = await render(<App />);

    expect(getCalendars).toHaveBeenCalled();
    expect(screen.getByText('Tháng 12, 2026')).toBeOnTheScreen();
    await view.unmount();
  });
});
