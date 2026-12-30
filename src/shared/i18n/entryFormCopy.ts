import type { Language } from '../rules/language';

// The texts of the Add form and of the shell around it, in both languages, as
// the record-entry-form proposal lists them. The Vietnamese copy is a draft for
// the owner. The second sentence of the earlier-version notice was added after
// the approval (design.md, answer a).

/** The keys of the form's messages; `draftPhases.ts` maps every reason to one of them. */
export type FormMessageKey =
  | 'amountEmpty'
  | 'amountSign'
  | 'amountExponent'
  | 'amountFraction'
  | 'amountMalformed'
  | 'amountZero'
  | 'amountTooLarge'
  | 'dateFuture'
  | 'noteTooLong'
  | 'noteLoneSurrogate'
  | 'overflow'
  | 'storedValueProblem'
  | 'cannotBeSaved'
  | 'earlierVersion'
  | 'notSaved';

export type EntryFormCopy = {
  readonly title: string;
  readonly back: string;
  readonly amountLabel: string;
  readonly datePrefix: string;
  readonly noteLabel: string;
  readonly notePlaceholder: string;
  readonly save: string;
  readonly tryAgain: string;
  readonly stillSaving: string;
  readonly stallAdvice: string;
  readonly idError: string;
  readonly notSavedAgain: string;
  readonly unknown: string;
  readonly unknownAgain: string;
  readonly messages: Readonly<Record<FormMessageKey, string>>;
};

export type ShellCopy = {
  readonly ledgerTab: string;
  readonly addTab: string;
  readonly addTabName: string;
  readonly saved: string;
  readonly earlierVersion: string;
  readonly backToCurrentMonth: string;
  readonly bannerSaving: string;
  readonly bannerUnknown: string;
  readonly bannerNotSaved: string;
  readonly bannerOpen: string;
  readonly bannerAdvice: string;
  readonly discardQuestion: string;
  readonly discardKeep: string;
  readonly discardConfirm: string;
};

const EARLIER_VI = 'Một bản trước của giao dịch này đã được lưu. Giao dịch bạn vừa nhập chưa được lưu. Hãy xem Sổ và nhập lại nếu cần.';
const EARLIER_EN =
  'An earlier version of this entry was saved. The entry you just typed was not saved. Look at the Ledger and enter it again if you need it.';

export const entryFormCopy: Readonly<Record<Language, EntryFormCopy>> = {
  vi: {
    title: 'Ghi nhanh',
    back: 'Quay lại',
    amountLabel: 'Số tiền (₫)',
    datePrefix: 'Ngày',
    noteLabel: 'Ghi chú',
    notePlaceholder: 'Không bắt buộc',
    save: 'Lưu',
    tryAgain: 'Thử lại',
    stillSaving: 'Vẫn đang lưu…',
    stallAdvice:
      'Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại. Bản nháp này sẽ mất.',
    idError: 'Không tạo được giao dịch mới.',
    notSavedAgain:
      'Vẫn chưa lưu được. Nếu vẫn lỗi, hãy ghi lại giao dịch này, rồi vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây và mở lại.',
    unknown: 'Chưa chắc đã lưu.',
    unknownAgain:
      'Vẫn chưa biết đã lưu chưa. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại.',
    messages: {
      amountEmpty: 'Hãy nhập số tiền.',
      amountSign: 'Không nhập dấu trước số tiền.',
      amountExponent: 'Không dùng dạng số mũ như 1e5.',
      amountFraction: 'Số tiền không có phần lẻ dưới một đồng.',
      amountMalformed: 'Chỉ nhập số tiền bằng đồng.',
      amountZero: 'Số tiền phải lớn hơn 0.',
      amountTooLarge: 'Tối đa 9.999.999.999 ₫. Hãy kiểm tra lại số tiền.',
      dateFuture: 'Ngày này chưa tới. Hãy lưu lại để dùng ngày hôm nay.',
      noteTooLong: 'Ghi chú tối đa 100 ký tự.',
      noteLoneSurrogate: 'Ghi chú có ký tự không lưu được. Hãy xoá ký tự đó rồi lưu lại.',
      overflow: 'Tổng của tháng này sẽ quá lớn, nên không lưu được giao dịch này.',
      storedValueProblem: 'Sổ có giao dịch có dữ liệu không đọc được, nên không lưu được. Mã giao dịch:',
      cannotBeSaved: 'Giao dịch này có dữ liệu không lưu được.',
      earlierVersion: EARLIER_VI,
      notSaved: 'Chưa lưu được. Bản nháp vẫn còn.',
    },
  },
  en: {
    title: 'Quick entry',
    back: 'Back',
    amountLabel: 'Amount (₫)',
    datePrefix: 'Date',
    noteLabel: 'Note',
    notePlaceholder: 'Optional',
    save: 'Save',
    tryAgain: 'Try again',
    stillSaving: 'Still saving…',
    stallAdvice:
      'This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again. This draft will be lost.',
    idError: 'Could not start a new entry.',
    notSavedAgain:
      'Still not saved. If this continues, note this entry, then swipe Tallybook away from recent apps and open it again.',
    unknown: 'Not sure it was saved.',
    unknownAgain:
      'Still not sure it was saved. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again.',
    messages: {
      amountEmpty: 'Enter an amount.',
      amountSign: 'Do not type a sign before the amount.',
      amountExponent: 'Do not use a power form such as 1e5.',
      amountFraction: 'The amount cannot have a part below one đồng.',
      amountMalformed: 'Enter the amount in đồng, with digits only.',
      amountZero: 'The amount must be more than 0.',
      amountTooLarge: 'At most 9,999,999,999 ₫. Check the amount.',
      dateFuture: 'This date has not come yet. Save again to use today.',
      noteTooLong: 'A note holds at most 100 characters.',
      noteLoneSurrogate: 'The note has a character that cannot be saved. Delete it and save again.',
      overflow: "This month's total would be too large, so this entry cannot be saved.",
      storedValueProblem: 'The ledger holds entries whose data cannot be read, so this entry cannot be saved. Entry IDs:',
      cannotBeSaved: 'This entry has data that cannot be saved.',
      earlierVersion: EARLIER_EN,
      notSaved: 'Not saved. Your entry is still here.',
    },
  },
};

export const shellCopy: Readonly<Record<Language, ShellCopy>> = {
  vi: {
    ledgerTab: 'Sổ',
    addTab: 'Ghi',
    addTabName: 'Ghi giao dịch',
    saved: 'Đã lưu.',
    earlierVersion: EARLIER_VI,
    backToCurrentMonth: 'Về tháng hiện tại',
    bannerSaving: 'Đang lưu một giao dịch…',
    bannerUnknown: 'Chưa chắc giao dịch đã được lưu.',
    bannerNotSaved: 'Giao dịch chưa được lưu.',
    bannerOpen: 'Mở lại',
    bannerAdvice:
      'Việc lưu chưa xong. Hãy vuốt Sổ Kỳ khỏi danh sách ứng dụng gần đây, rồi mở lại và xem Sổ trước khi nhập lại.',
    discardQuestion: 'Bỏ giao dịch đang nhập?',
    discardKeep: 'Tiếp tục nhập',
    discardConfirm: 'Bỏ',
  },
  en: {
    ledgerTab: 'Ledger',
    addTab: 'Add',
    addTabName: 'Record an entry',
    saved: 'Saved.',
    earlierVersion: EARLIER_EN,
    backToCurrentMonth: 'Back to the current month',
    bannerSaving: 'Still saving an entry…',
    bannerUnknown: 'Not sure an entry was saved.',
    bannerNotSaved: 'An entry was not saved.',
    bannerOpen: 'Open it',
    bannerAdvice:
      'This save has not finished. Swipe Tallybook away from recent apps, open it again, and look at the Ledger before you enter it again.',
    discardQuestion: 'Discard this entry?',
    discardKeep: 'Keep editing',
    discardConfirm: 'Discard',
  },
};
