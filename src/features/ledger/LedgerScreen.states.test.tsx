import { act, fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ledgerCopy } from '../../shared/i18n/ledgerCopy';
import { strings } from '../../shared/i18n/strings';
import type { Language } from '../../shared/rules/language';
import { f1, fakePort, monthOf, renderLedger } from './testing/fakePort';

const LANGUAGES: readonly Language[] = ['vi', 'en'];

function styleOf(node: { props: Record<string, unknown> }): Record<string, unknown> {
  return (StyleSheet.flatten(node.props.style as Parameters<typeof StyleSheet.flatten>[0]) ?? {}) as Record<string, unknown>;
}

function expectNoAmountAndNoEmpty(language: Language): void {
  expect(screen.queryByText(/₫/)).toBeNull();
  expect(screen.queryByText(strings[language].emptyHistory)).toBeNull();
}

describe('LedgerScreen states', () => {
  it.each(LANGUAGES)('shows opening as loading, never as zero', async (language) => {
    const fake = fakePort({ state: { status: 'opening' } });
    await renderLedger({ port: fake.port, language });
    expect(screen.getByText(language === 'vi' ? 'Đang mở sổ…' : 'Opening your ledger…')).toBeOnTheScreen();
    expectNoAmountAndNoEmpty(language);
    expect(fake.calls).toEqual([]);
  });

  it.each(LANGUAGES)("shows failed with a retry that calls the opener's retry once", async (language) => {
    const copy = ledgerCopy[language];
    const fake = fakePort({ state: { status: 'failed', error: new Error('cannot open') }, data: () => monthOf(f1()) });
    await renderLedger({ port: fake.port, language });

    expect(screen.getByText(copy.failed)).toBeOnTheScreen();
    expectNoAmountAndNoEmpty(language);
    const retry = screen.getByRole('button', { name: copy.retry });
    expect(styleOf(retry).minHeight as number).toBeGreaterThanOrEqual(48);
    expect(fake.calls).toEqual([]);

    await fireEvent.press(retry);
    expect(fake.retry).toHaveBeenCalledTimes(1);
    await act(() => fake.setState({ status: 'opening' }));
    expect(screen.queryByRole('button', { name: copy.retry })).toBeNull();
    expect(fake.retry).toHaveBeenCalledTimes(1);

    await act(() => fake.setState({ status: 'ready' }));
    expect(await screen.findByText(language === 'vi' ? '170.000' : '170,000', { exact: false })).toBeOnTheScreen();
    expect(fake.calls).toEqual(['list 2027-05', 'totals 2027-05']);
  });

  it('presses the failed retry once while the opener has not answered', async () => {
    const fake = fakePort({ state: { status: 'failed', error: new Error('cannot open') } });
    await renderLedger({ port: fake.port });
    const retry = screen.getByRole('button', { name: 'Thử lại' });
    await fireEvent.press(retry);
    await fireEvent.press(retry);
    expect(fake.retry).toHaveBeenCalledTimes(1);

    // A retry that fails again can be retried.
    await act(() => fake.setState({ status: 'opening' }));
    await act(() => fake.setState({ status: 'failed', error: new Error('cannot open again') }));
    await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    expect(fake.retry).toHaveBeenCalledTimes(2);
  });

  it.each(LANGUAGES)('shows too-new and closed without a retry', async (language) => {
    const copy = ledgerCopy[language];
    const fake = fakePort({ state: { status: 'too-new', version: 2 } });
    await renderLedger({ port: fake.port, language });
    expect(screen.getByText(copy.tooNew)).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
    expectNoAmountAndNoEmpty(language);

    await act(() => fake.setState({ status: 'closed' }));
    expect(screen.getByText(copy.closed)).toBeOnTheScreen();
    expect(screen.queryByText(copy.tooNew)).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expectNoAmountAndNoEmpty(language);
    expect(fake.calls).toEqual([]);
  });
});
