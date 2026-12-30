import type { AmountValueError } from '../../shared/rules/amount';
import type { CategoryCode, EntryKind } from '../../shared/rules/entry';
import type { LocalDate, LocalDateError } from '../../shared/rules/localDate';

// What the Add form needs from storage, declared by the feature itself. The
// composition root assigns the real opener to this type, so the type checker
// proves that the opener fits it; the feature never imports src/data.

export type EntryOpenerState =
  | { readonly status: 'opening' }
  | { readonly status: 'ready' }
  | { readonly status: 'failed'; readonly error: unknown }
  | { readonly status: 'too-new'; readonly version: number }
  | { readonly status: 'closed' };

export type EntryOpenerStatus = EntryOpenerState['status'];

/** The command the store sends; it is kept and sent again unchanged by a retry. */
export type EntryCommand = {
  readonly operationId: string;
  readonly kind: EntryKind;
  readonly amount: number;
  readonly categoryCode: CategoryCode;
  readonly localDate: LocalDate;
  readonly description: string;
};

export type EntryRecord = {
  readonly id: string;
  readonly kind: EntryKind;
  readonly amount: number;
  readonly categoryCode: CategoryCode;
  readonly localDate: LocalDate;
  readonly description: string;
};

/**
 * Every refusal of createEntry. Storage that adds a reason no longer fits the
 * port, so the type checker asks for its message in draftPhases.ts.
 */
export type EntryRefusal =
  | 'operation-reused'
  | 'overflow'
  | 'stored-value-problem'
  | AmountValueError
  | LocalDateError
  | 'future'
  | 'unknown-kind'
  | 'unknown-category'
  | 'category-kind-mismatch'
  | 'too-long'
  | 'lone-surrogate';

export type EntryRetryableReason = 'storage-error' | 'device-error';

export type EntryOutcome =
  | { readonly entry: EntryRecord; readonly reason?: undefined }
  | { readonly entry: null; readonly reason: 'deleted' | 'stored-value-problem' };

export type EntrySaveResult =
  | ({ readonly status: 'committed'; readonly replayed: boolean } & EntryOutcome)
  | {
      readonly status: 'not-committed';
      readonly reason: EntryRefusal | EntryRetryableReason;
      readonly ids?: readonly string[];
    }
  | { readonly status: 'unknown' };

export type EntryResolveResult =
  | ({ readonly status: 'committed' } & EntryOutcome)
  | { readonly status: 'not-committed' }
  | { readonly status: 'unknown' };

export type EntryPort = {
  getState(): EntryOpenerState;
  subscribe(listener: (state: EntryOpenerState) => void): () => void;
  retry(): Promise<void>;
  readonly repository: {
    createEntry(command: EntryCommand): Promise<EntrySaveResult>;
    resolveOperation(operationId: string): Promise<EntryResolveResult>;
  };
};
