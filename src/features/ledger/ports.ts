import type { CategoryCode, EntryKind } from '../../shared/rules/entry';
import type { LocalDate, LocalMonth } from '../../shared/rules/localDate';

// What the Ledger needs from storage, declared by the feature itself. The
// composition root assigns the real opener to this type, so the type checker
// proves that the opener fits it; the feature never imports src/data.

export type LedgerOpenerState =
  | { readonly status: 'opening' }
  | { readonly status: 'ready' }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'too-new'; readonly version: number }
  | { readonly status: 'closed' };

export type LedgerEntry = {
  readonly id: string;
  readonly seq: number;
  readonly kind: EntryKind;
  readonly amount: number;
  readonly categoryCode: CategoryCode;
  readonly localDate: LocalDate;
  readonly description: string;
};

/**
 * The reasons a read may give. Storage that adds a reason no longer fits the
 * port, so the type checker asks for its message; at run time an unknown reason
 * still shows the read error.
 */
export type LedgerReadReason = 'storage-error' | 'stored-value-problem' | 'overflow';

export type LedgerReadProblem = { readonly ok: false; readonly reason: LedgerReadReason; readonly ids?: readonly string[] };

export type LedgerMonthList = { readonly ok: true; readonly entries: readonly LedgerEntry[] } | LedgerReadProblem;

export type LedgerMonthTotals = { readonly ok: true; readonly expense: number; readonly income: number } | LedgerReadProblem;

export type LedgerPort = {
  getState(): LedgerOpenerState;
  subscribe(listener: (state: LedgerOpenerState) => void): () => void;
  retry(): Promise<void>;
  readonly repository: {
    listMonth(month: LocalMonth): Promise<LedgerMonthList>;
    monthTotals(month: LocalMonth): Promise<LedgerMonthTotals>;
  };
};
