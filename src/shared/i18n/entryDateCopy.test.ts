import { adviceNamingMonth, entryDateCopy } from './entryDateCopy';
import { entryFormCopy, shellCopy } from './entryFormCopy';

describe('entryDateCopy', () => {
  it('holds the date copy in both languages', () => {
    const vi = entryDateCopy.vi;
    const en = entryDateCopy.en;
    expect(Object.keys(vi).sort()).toEqual(Object.keys(en).sort());
    for (const copy of [vi, en]) {
      for (const value of Object.values(copy)) {
        if (Array.isArray(value)) {
          expect(value).toHaveLength(7);
          for (const name of value) expect(name.length).toBeGreaterThan(0);
        } else {
          expect(String(value).length).toBeGreaterThan(0);
        }
      }
    }
    // The texts of the proposal's copy table.
    expect(vi.calendarTitle).toBe('Chọn ngày');
    expect(en.calendarTitle).toBe('Choose a date');
    expect(vi.calendarCancel).toBe('Hủy');
    expect(vi.calendarCancel).not.toBe('Huỷ');
    expect(en.calendarCancel).toBe('Cancel');
    expect(vi.weekdayShort.join(' ')).toBe('T2 T3 T4 T5 T6 T7 CN');
    expect(en.weekdayShort.join(' ')).toBe('Mon Tue Wed Thu Fri Sat Sun');
    expect(vi.weekdayLong).toEqual(['Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy', 'Chủ Nhật']);
    expect(en.weekdayLong[4]).toBe('Friday');
    expect(vi.dateFutureChosen).toBe('Ngày này chưa tới. Hãy chọn ngày khác.');
    expect(en.dateFutureChosen).toBe('This date has not come yet. Choose another day.');

    // The advice end for another month, in each of the three accepted advice texts.
    for (const text of [entryFormCopy.vi.stallAdvice, entryFormCopy.vi.unknownAgain, shellCopy.vi.bannerAdvice]) {
      const named = adviceNamingMonth(text, 'Tháng 4, 2027', 'vi');
      expect(named).toContain('…rồi mở lại và xem Tháng 4, 2027 trong Sổ trước khi nhập lại.'.slice(1));
      expect(named).not.toBe(text);
    }
    for (const text of [entryFormCopy.en.stallAdvice, entryFormCopy.en.unknownAgain, shellCopy.en.bannerAdvice]) {
      const named = adviceNamingMonth(text, 'April 2027', 'en');
      expect(named).toContain('open it again, and look at April 2027 in the Ledger before you enter it again.');
      expect(named).not.toBe(text);
    }
  });
});
