import type { Language } from '../rules/language';

// The Ledger's state messages and labels. The Vietnamese copy is a draft for
// the design review; the owner approves it before release.

export type LedgerCopy = {
  readonly opening: string;
  readonly reading: string;
  readonly failed: string;
  readonly tooNew: string;
  readonly closed: string;
  readonly readError: string;
  readonly storedValueProblem: string;
  readonly overflow: string;
  readonly retry: string;
  readonly income: string;
  readonly kindGroup: string;
};

export const ledgerCopy: Readonly<Record<Language, LedgerCopy>> = {
  vi: {
    opening: 'Đang mở sổ…',
    reading: 'Đang đọc tháng…',
    failed: 'Không mở được sổ.',
    tooNew: 'Sổ này do một phiên bản mới hơn của ứng dụng tạo ra. Hãy cập nhật ứng dụng để mở sổ.',
    closed: 'Sổ đã đóng. Hãy mở lại ứng dụng.',
    readError: 'Không đọc được tháng này.',
    storedValueProblem: 'Có giao dịch có dữ liệu không đọc được, nên không hiện tổng. Mã giao dịch:',
    overflow: 'Tổng của tháng này quá lớn để hiển thị.',
    retry: 'Thử lại',
    income: 'Đã thu',
    kindGroup: 'Loại giao dịch',
  },
  en: {
    opening: 'Opening your ledger…',
    reading: 'Reading this month…',
    failed: 'Your ledger could not be opened.',
    tooNew: 'This ledger was made by a newer version of the app. Update the app to open it.',
    closed: 'Your ledger is closed. Open the app again.',
    readError: 'This month could not be read.',
    storedValueProblem: 'Some entries hold data that cannot be read, so no total is shown. Entry IDs:',
    overflow: "This month's total is too large to show.",
    retry: 'Try again',
    income: 'Income',
    kindGroup: 'Entry kind',
  },
};
