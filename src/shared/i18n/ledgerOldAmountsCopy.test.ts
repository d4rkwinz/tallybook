import { ledgerOldAmountsCopy, ledgerStalledCopy } from './ledgerCopy';

describe('ledgerOldAmountsCopy', () => {
  it('holds the old-amount sentence in both languages', () => {
    expect(ledgerOldAmountsCopy).toEqual({ vi: 'Số đang hiện có thể là số cũ.', en: 'The amounts shown may be old.' });
    expect(ledgerOldAmountsCopy.vi).not.toBe(ledgerOldAmountsCopy.en);
    expect(ledgerStalledCopy).toEqual({
      vi: 'Việc đọc vẫn chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại.',
      en: 'Reading has not finished. Swipe Tallybook away from recent apps, then open it again.',
    });
  });
});
