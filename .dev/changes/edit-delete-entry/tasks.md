# Tasks: edit-delete-entry

## Progress: [0/16]

## 1. PR 1 · edit-delete-commands

- [ ] 1.1 `src/data/commandDigest.ts`: `updateEntryDigestText`, `deleteEntryDigestText` · Test: `src/data/commandDigest.edit.test.ts`
- [ ] 1.2 `src/data/entryRepository.ts`: `updateEntry` (receipt, gone, stale, validation with the future check on a changed date only, month total without itself, revision bound, guarded `UPDATE`, receipt) · Test: storage suite cases in `src/data/testing/storageSuite.ts`
- [ ] 1.3 `deleteEntry` (receipt, gone, stale, guarded `DELETE`, receipt) · Test: storage suite
- [ ] 1.4 Resolve against a command: `resolveCommand(command)`, `resolveOperation(operationId, command?)`, `sameCommand` · Test: storage suite `resolve-digest`
- [ ] 1.5 Faults at `BEGIN`, `UPDATE`/`DELETE`, the receipt insert and `COMMIT` (before, after) for both commands, through `faultDriver` · Test: new `src/data/entryRepository.editFaults.test.ts`
- [ ] 1.6 Kill before and after `COMMIT` for both commands · Test: new `src/data/kill.edit.node.test.ts` with `killChild.fixture.ts` modes
- [ ] 1.7 Device suite case names for the new cases (`deviceSuite.ts`) · Check: `scripts/device-storage-suite.sh` in the device session

## 2. PR 2 · edit-delete-screens

- [ ] 2.1 `src/features/entry/ports.ts`, `draftPhases.ts`: the items of design.md section 3 · Test: new `src/features/entry/draftPhases.edit.test.ts` (completeness over `EDIT_EVENTS` × 11 phases)
- [ ] 2.2 `draftStore.ts`: `openEntry`, `remove`, `editRepository`, resolve with the command · Test: new `src/features/entry/draftStore.edit.test.ts`
- [ ] 2.3 `src/shared/i18n/entryEditCopy.ts` · Test: `entryEditCopy.test.ts` (parity, Hủy)
- [ ] 2.4 `EntryForm.tsx` edit mode, new `DeleteConfirm.tsx` · Test: new `src/features/entry/EntryForm.edit.test.tsx`
- [ ] 2.5 `LedgerScreen.tsx` `onRowPress`, `revision` on `LedgerEntry`, `fakePort.tsx` · Test: new `src/features/ledger/LedgerScreen.rowPress.test.tsx`
- [ ] 2.6 `src/app`: `entryEditDraft.ts`, `AppShell.tsx` (edit pane, banners for both stores, notices `deleted`/`gone`, focus, read on unknown, held operation), `navigation.ts`, `ledgerStorage.ts` · Test: new `src/app/App.edit.test.tsx`, `App.delete.test.tsx`, `App.editResults.test.tsx`, `App.editZone.test.tsx`
- [ ] 2.7 Money mutants in a scratch copy (judged)
- [ ] 2.8 Docs: `docs/context.md` (the owner's answers once given, then the lead defaults D1 to D8), `DATA_MODEL.md` (update and delete receipts, delete for good), `docs/setup.md` (device steps), `README.md`, `.dev/project.md` · Check: `docs-digest`
- [ ] 2.9 One build and one emulator session · Check: `device-edit-delete`
