import { createDraftStore, type DraftStore } from '../features/entry/draftStore';
import { newOperationId } from '../platform/operationId';
import { readToday } from '../platform/today';
import { ledgerStorage } from './ledgerStorage';

// The one draft store of this JavaScript context, with the device sources. It
// lives on globalThis so that a remount of the whole App finds the same draft,
// its call in flight and its outcome slot. Nothing else lives here.

declare global {
  var __tallybookEntryDraft: DraftStore | undefined;
}

export function entryDraft(): DraftStore {
  globalThis.__tallybookEntryDraft ??= createDraftStore({ port: ledgerStorage(), newOperationId, readToday });
  return globalThis.__tallybookEntryDraft;
}
