import { LANGUAGES } from '../rules/language';
import { entryFormCopy, shellCopy } from './entryFormCopy';

function keysOf(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([key, inner]) => keysOf(inner, prefix === '' ? key : `${prefix}.${key}`));
}

function textsOf(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value !== 'object' || value === null) return [];
  return Object.values(value).flatMap(textsOf);
}

describe('entryFormCopy', () => {
  it('holds the same keys with a non-empty text in both languages', () => {
    for (const copy of [entryFormCopy, shellCopy]) {
      expect(keysOf(copy.en).sort()).toEqual(keysOf(copy.vi).sort());
      for (const language of LANGUAGES) {
        for (const text of textsOf(copy[language])) {
          expect(text.trim()).not.toBe('');
          expect(text).toBe(text.normalize('NFC'));
        }
      }
    }
  });

  it('gives the earlier-version notice its second sentence in the form and the shell', () => {
    expect(entryFormCopy.vi.messages.earlierVersion).toBe(
      'Một bản trước của giao dịch này đã được lưu. Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần.',
    );
    expect(entryFormCopy.en.messages.earlierVersion).toBe(
      'An earlier version of this entry was saved. The entry you just typed was not saved. Look at the Ledger and enter it again if you need it.',
    );
    for (const language of LANGUAGES) {
      expect(shellCopy[language].earlierVersion).toBe(entryFormCopy[language].messages.earlierVersion);
    }
  });

  it('holds the texts of the proposal for the form and the shell', () => {
    expect(entryFormCopy.vi).toMatchObject({ title: 'Ghi nhanh', back: 'Quay lại', amountLabel: 'Số tiền (₫)', save: 'Lưu', tryAgain: 'Thử lại' });
    expect(entryFormCopy.en).toMatchObject({ title: 'Quick entry', back: 'Back', amountLabel: 'Amount (₫)', save: 'Save', tryAgain: 'Try again' });
    expect(shellCopy.vi).toMatchObject({ ledgerTab: 'Sổ', addTab: 'Ghi', addTabName: 'Ghi giao dịch', saved: 'Đã lưu.' });
    expect(shellCopy.en).toMatchObject({ addTabName: 'Record an entry', saved: 'Saved.' });
  });
});
