export const ENTRY_KINDS = ['expense', 'income'] as const;

export type EntryKind = (typeof ENTRY_KINDS)[number];

export const CATEGORY_CODES = ['food', 'shopping', 'transport', 'household', 'entertainment', 'other', 'income'] as const;

export type CategoryCode = (typeof CATEGORY_CODES)[number];

export const INCOME_CATEGORY: CategoryCode = 'income';

export const DESCRIPTION_MAX_CHARACTERS = 100;

export type EntryKindResult = { readonly ok: true; readonly value: EntryKind } | { readonly ok: false; readonly reason: 'unknown-kind' };

export type CategoryResult =
  | { readonly ok: true; readonly value: CategoryCode }
  | { readonly ok: false; readonly reason: 'unknown-category' | 'category-kind-mismatch' };

export type DescriptionResult =
  | { readonly ok: true; readonly text: string }
  | { readonly ok: false; readonly reason: 'too-long'; readonly text: string };

function isEntryKind(text: string): text is EntryKind {
  return (ENTRY_KINDS as readonly string[]).includes(text);
}

function isCategoryCode(text: string): text is CategoryCode {
  return (CATEGORY_CODES as readonly string[]).includes(text);
}

export function checkEntryKind(text: string): EntryKindResult {
  return isEntryKind(text) ? { ok: true, value: text } : { ok: false, reason: 'unknown-kind' };
}

export function checkCategoryForKind(kind: EntryKind, code: string): CategoryResult {
  if (!isCategoryCode(code)) {
    return { ok: false, reason: 'unknown-category' };
  }
  if ((kind === 'income') !== (code === INCOME_CATEGORY)) {
    return { ok: false, reason: 'category-kind-mismatch' };
  }
  return { ok: true, value: code };
}

export function countDescriptionCharacters(text: string): number {
  return [...text.normalize('NFC')].length;
}

export function checkDescription(text: string): DescriptionResult {
  if (countDescriptionCharacters(text) > DESCRIPTION_MAX_CHARACTERS) {
    return { ok: false, reason: 'too-long', text };
  }
  return { ok: true, text };
}
