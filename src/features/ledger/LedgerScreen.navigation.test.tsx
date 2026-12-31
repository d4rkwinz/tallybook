import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { SectionList } from 'react-native';

import type { EntryKind } from '../../shared/rules/entry';
import type { Language } from '../../shared/rules/language';
import type { LocalMonth } from '../../shared/rules/localDate';
import { LedgerScreen, type LedgerScreenProps } from './LedgerScreen';
import type { LedgerPort } from './ports';
import { day, fakePort, monthKey, monthOf } from './testing/fakePort';

// The literal words of the proposal's Copy table.
const NAMES: Record<Language, { previous: string; next: string }> = {
  vi: { previous: 'Tháng trước', next: 'Tháng sau' },
  en: { previous: 'Previous month', next: 'Next month' },
};
const MAY_TITLE: Record<Language, string> = { vi: 'Tháng 5, 2027', en: 'May 2027' };
const LANGUAGES: readonly Language[] = ['vi', 'en'];

type HostNode = { readonly props: Record<string, unknown> };

function Screen({
  port,
  month = monthKey('2027-05'),
  language = 'vi',
  navigation,
}: {
  port: LedgerPort;
  month?: LocalMonth;
  language?: Language;
  navigation?: LedgerScreenProps['navigation'];
}) {
  const [kind, setKind] = useState<EntryKind>('expense');
  return (
    <LedgerScreen
      port={port}
      month={month}
      today={day('2027-05-21')}
      language={language}
      kind={kind}
      onKindChange={setKind}
      {...(navigation ? { navigation } : {})}
    />
  );
}

function navigationProp(nextDisabled = false) {
  return { onPrevious: jest.fn(), onNext: jest.fn(), previousDisabled: false, nextDisabled };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('LedgerScreen month navigation', () => {
  it('passes the navigation prop to the buttons', async () => {
    for (const language of LANGUAGES) {
      const fake = fakePort({ data: () => monthOf([]) });
      const navigation = navigationProp(true);
      const view = await render(<Screen port={fake.port} language={language} navigation={navigation} />);
      const previous = screen.getByRole('button', { name: NAMES[language].previous });
      const next = screen.getByRole('button', { name: NAMES[language].next });
      await fireEvent.press(previous);
      await fireEvent.press(next);
      expect(navigation.onPrevious).toHaveBeenCalledTimes(1);
      expect(navigation.onNext).not.toHaveBeenCalled();
      expect((next as unknown as HostNode).props.accessibilityState).toMatchObject({ disabled: true });

      // Previous, the title, then next, in tree order.
      const tree = JSON.stringify(screen.toJSON(), (key, value) => (key === 'ListHeaderComponent' || key === 'ListEmptyComponent' ? undefined : value));
      const previousAt = tree.indexOf(`"accessibilityLabel":${JSON.stringify(NAMES[language].previous)}`);
      const titleAt = tree.indexOf(JSON.stringify(MAY_TITLE[language]));
      const nextAt = tree.indexOf(`"accessibilityLabel":${JSON.stringify(NAMES[language].next)}`);
      expect(previousAt).toBeGreaterThanOrEqual(0);
      expect(titleAt).toBeGreaterThan(previousAt);
      expect(nextAt).toBeGreaterThan(titleAt);
      await view.unmount();
    }
  });

  it('keeps the month title live and wrapping', async () => {
    const fake = fakePort({ data: () => monthOf([]) });
    await render(<Screen port={fake.port} navigation={navigationProp()} />);
    const title = screen.getByText(MAY_TITLE.vi) as unknown as HostNode;
    expect(title.props.accessibilityLiveRegion).toBe('polite');
    expect(title.props.numberOfLines).toBeUndefined();
  });

  it('scrolls to the top when the month changes', async () => {
    const scrollTo = jest.fn();
    jest.spyOn(SectionList.prototype, 'getScrollResponder').mockReturnValue({ scrollTo } as never);
    const fake = fakePort({ data: () => monthOf([]) });
    const navigation = navigationProp();
    const view = await render(<Screen port={fake.port} navigation={navigation} />);
    await act(async () => {});
    expect(scrollTo).not.toHaveBeenCalled();
    await view.rerender(<Screen port={fake.port} month={monthKey('2027-04')} navigation={navigation} />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
    await view.rerender(<Screen port={fake.port} month={monthKey('2027-04')} navigation={navigation} />);
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('shows an empty month with the buttons', async () => {
    const fake = fakePort({ data: () => monthOf([]) });
    await render(<Screen port={fake.port} month={monthKey('2027-03')} navigation={navigationProp()} />);
    expect(screen.getByText('Tháng 3, 2027')).toBeOnTheScreen();
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    expect(screen.getByText('Không có giao dịch.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Tháng trước' })).toBeOnTheScreen();
  });

  it('renders no month button without the prop', async () => {
    const fake = fakePort({ data: () => monthOf([]) });
    await render(<Screen port={fake.port} />);
    expect(await screen.findByText('0 ₫')).toBeOnTheScreen();
    for (const name of ['Tháng trước', 'Tháng sau', 'Previous month', 'Next month']) {
      expect(screen.queryByLabelText(name)).toBeNull();
      expect(screen.queryByRole('button', { name })).toBeNull();
      expect(screen.queryByText(name)).toBeNull();
    }
  });
});
